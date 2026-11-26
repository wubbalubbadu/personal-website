import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/practiceClock.ts: the one practice clock (top bar and My Studio) and the Save or Discard queue it fills.
const store=new Map();
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
let now=Date.UTC(2026,10,20,9,0,0);
const realNow=Date.now;
Date.now=()=>now;
const clock=await import(tsModule('app/flute-studio/lib/practiceClock.ts',{stubs:{
  react:'export const useSyncExternalStore=()=>null;',
}}));
const live=()=>JSON.parse(store.get('cookie:practice-live')??'null');
const pending=()=>JSON.parse(store.get('cookie:practice-pending')??'[]');
const sessions=()=>JSON.parse(store.get('cookie:practice-sessions:v1')??'[]');
const later=seconds=>{now+=seconds*1000};
const reset=()=>{store.clear()};

test('formatClock: minutes and seconds, hours only when there are some', ()=>{
  assert.equal(clock.formatClock(0),'0:00');
  assert.equal(clock.formatClock(65_000),'1:05');
  assert.equal(clock.formatClock(754_000),'12:34');
  assert.equal(clock.formatClock(3_723_000),'1:02:03');
});

test('clockTimes: a paused clock does not grow, a running one adds the current stretch', ()=>{
  assert.deepEqual(clock.clockTimes(null,now),{target:0,total:0});
  const paused={running:false,since:now-50_000,banked:20_000,total:30_000,target:{title:'x'}};
  assert.deepEqual(clock.clockTimes(paused,now),{target:20_000,total:30_000});
  const running={...paused,running:true};
  assert.deepEqual(clock.clockTimes(running,now),{target:70_000,total:80_000});
});

test('start, pause, resume, stop: only the playing time is logged, and it waits for Save', ()=>{
  reset();
  clock.startClock({title:'Syrinx',ref:'claude-debussy-syrinx',itemType:'repertoire'},'Practice');
  later(60);clock.pauseClock();
  later(300);clock.resumeClock();
  later(30);clock.stopClock('Practice');
  assert.equal(live(),null,'the clock is put away');
  const [session]=pending();
  assert.equal(session.durationSeconds,90);
  assert.equal(session.itemId,'claude-debussy-syrinx');
  assert.equal(session.itemType,'repertoire');
  assert.equal(sessions().length,0,'nothing in the log until Save');
});

test('a stretch under ten seconds is never logged', ()=>{
  reset();
  clock.startClock({title:'Oops'},'Practice');
  later(9);clock.stopClock('Practice');
  assert.deepEqual(pending(),[]);
});

test('starting something else logs the first target and carries the sitting total over', ()=>{
  reset();
  clock.startClock({title:'Long tones'},'Practice');
  later(120);
  clock.startClock({title:'Scales',ref:'scale-studio',itemType:'exercise'},'Practice');
  assert.equal(pending().length,1);
  assert.equal(pending()[0].title,'Long tones');
  assert.equal(pending()[0].itemId,'practice','no ref: logged as plain practice');
  const state=live();
  assert.equal(state.target.ref,'scale-studio');
  assert.equal(state.banked,0);
  assert.equal(state.total,120_000);
  assert.equal(state.running,true);
});

test('starting the same target again does not log a session, and resumes a paused clock', ()=>{
  reset();
  clock.startClock({title:'Syrinx',ref:'syrinx'},'Practice');
  later(40);clock.pauseClock();
  clock.startClock({title:'Syrinx (排箫)',ref:'syrinx'},'Practice');
  assert.deepEqual(pending(),[],'same ref, other wording: same target');
  assert.equal(live().running,true);
  assert.equal(live().banked,40_000);
});

test('a blank title falls back to the given word', ()=>{
  reset();
  clock.startClock({title:'   '},'Practice');
  later(15);clock.stopClock('Practice');
  assert.equal(pending()[0].title,'Practice');
});

test('Save adds the session to the log with the note trimmed; Discard drops it', ()=>{
  reset();
  clock.startClock({title:'A'},'Practice');later(20);clock.switchClock({title:'B'},'Practice');later(20);clock.stopClock('Practice');
  const [a,b]=pending();
  clock.savePending(a.id,'  slow middle section  ');
  clock.discardPending(b.id);
  assert.deepEqual(pending(),[]);
  assert.equal(sessions().length,1);
  assert.equal(sessions()[0].title,'A');
  assert.equal(sessions()[0].reflection,'slow middle section');
});

test('delete and Undo put a session back in date order', ()=>{
  reset();
  const make=(id,day)=>({id,itemId:'practice',itemType:'focus',title:id,startedAt:`2026-11-${day}T09:00:00.000Z`,endedAt:`2026-11-${day}T09:10:00.000Z`,durationSeconds:600,reflection:''});
  store.set('cookie:practice-sessions:v1',JSON.stringify([make('c','19'),make('b','18'),make('a','17')]));
  const middle=sessions()[1];
  clock.deleteSession('b');
  assert.deepEqual(sessions().filter(s=>!s.deleted).map(s=>s.id),['c','a']);
  clock.restoreSession(middle);
  assert.deepEqual(sessions().map(s=>s.id),['c','b','a']);
});

test('a deleted session leaves a marker the log skips; Undo and note edits are timed (Nov 26)', ()=>{
  reset();
  const make=(id,day)=>({id,itemId:'practice',itemType:'focus',title:id,startedAt:`2026-11-${day}T09:00:00.000Z`,endedAt:`2026-11-${day}T09:10:00.000Z`,durationSeconds:600,reflection:''});
  store.set('cookie:practice-sessions:v1',JSON.stringify([make('b','18'),make('a','17')]));
  const b=sessions()[0];
  clock.deleteSession('b');
  assert.deepEqual(sessions().map(s=>[s.id,!!s.deleted]),[['a',false],['b',true]]);
  clock.setSessionNote('a','steady');
  assert.equal(sessions().find(s=>s.id==='a').editedAt,now);
  assert.ok(sessions().find(s=>s.id==='b').deleted,'the marker survives other writes');
  later(5);clock.restoreSession(b);
  assert.deepEqual(sessions().map(s=>s.id),['b','a']);
  assert.equal(sessions()[0].editedAt,now);
});

test.after(()=>{Date.now=realNow});

test('parseClock: a damaged saved clock reads as no clock, never NaN on the top bar (Nov 26)', ()=>{
  const good={running:true,since:1000,banked:0,total:5000,target:{title:'Practice'}};
  assert.deepEqual(clock.parseClock(JSON.stringify(good)),good);
  assert.equal(clock.parseClock(null),null);
  assert.equal(clock.parseClock('nope{'),null);
  assert.equal(clock.parseClock(JSON.stringify({...good,banked:'5'})),null);
  assert.equal(clock.parseClock(JSON.stringify({...good,total:-1})),null);
  assert.equal(clock.parseClock(JSON.stringify({...good,target:{}})),null);
  assert.equal(clock.parseClock(JSON.stringify({...good,running:'yes'})).running,false);
});

test('unreadable history: Save keeps the session waiting, and delete or a note change writes nothing (Nov 26)', ()=>{
  reset();
  clock.startClock({title:'A'},'Practice');later(20);clock.stopClock('Practice');
  store.set('cookie:practice-sessions:v1','{broken');
  const [a]=pending();
  clock.savePending(a.id,'note');
  clock.deleteSession('x');clock.setSessionNote('x','y');
  assert.equal(store.get('cookie:practice-sessions:v1'),'{broken');
  assert.equal(pending().length,1);
});
