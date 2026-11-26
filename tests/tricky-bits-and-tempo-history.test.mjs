import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/trickyBits.ts (saved passages, their tempos and reps) and lib/tempoHistory.ts (fastest tempo per day). Both
// keep everything in localStorage, so a Map stands in for it. Added Nov 20; neither had a test.
const store=new Map();
globalThis.CustomEvent ??= class extends Event{constructor(type,init){super(type);this.detail=init?.detail}};
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
const react='export const useSyncExternalStore=()=>"";export const useEffect=()=>{};';
const bits=await import(tsModule('app/flute-studio/lib/trickyBits.ts',{stubs:{react}}));
// repLog imports tempoHistory back, so it is stubbed with its one helper used here.
const history=await import(tsModule('app/flute-studio/lib/tempoHistory.ts',{stubs:{react,'./repLog':'export const repDay=()=>"2026-11-20";'}}));
const json=key=>JSON.parse(store.get(key)??'null');

test('addBit: saving the same bars again keeps the first save and its tempos', ()=>{
  store.clear();
  const first=bits.addBit({pieceId:'syrinx',from:4,to:6,label:'5–7',tempo:66.4});
  assert.deepEqual(first.tempos,[66]);
  const again=bits.addBit({pieceId:'syrinx',from:4,to:6,label:'other',tempo:80});
  assert.equal(again.label,'5–7');
  assert.equal(bits.readBits().length,1);
});

test('addTempo: no duplicates, nothing under 20 or over 300', ()=>{
  store.clear();
  const bit=bits.addBit({pieceId:'p',from:1,to:2,label:'1–2'});
  for(const tempo of [72,72,10,400,80])bits.addTempo(bit.id,tempo);
  assert.deepEqual(bits.findBit('p',1,2).tempos,[72,80]);
});

test('moveBit onto bars already saved: one bit, tempos joined, reps added per tempo', ()=>{
  store.clear();
  const a=bits.addBit({pieceId:'p',from:1,to:4,label:'1–4',tempo:60});
  const b=bits.addBit({pieceId:'p',from:2,to:4,label:'2–4',tempo:72});
  bits.bumpRep(a.id,60,3);bits.bumpRep(a.id,72,1);bits.bumpRep(b.id,72,2);
  bits.moveBit(a.id,{from:2,to:4,label:'2–4'});
  const all=bits.readBits();
  assert.equal(all.length,1);
  assert.deepEqual(all[0].tempos,[60,72]);
  assert.deepEqual(bits.readReps()[b.id],{60:3,72:3});
  assert.equal(bits.readReps()[a.id],undefined,'the old id is gone');
});

test('moveBit to the same bars only renames the label', ()=>{
  store.clear();
  const a=bits.addBit({pieceId:'p',from:1,to:4,label:'1–4'});
  bits.moveBit(a.id,{from:1,to:4,label:'bars 1 to 4'});
  assert.equal(bits.readBits()[0].label,'bars 1 to 4');
});

test('migrateTallies: an old tally becomes reps at the fastest tempo, once', ()=>{
  store.clear();
  const a=bits.addBit({pieceId:'p',from:1,to:2,label:'1–2',tempo:60});
  bits.addTempo(a.id,84);
  store.set(bits.TALLIES_KEY,JSON.stringify({[a.id]:7}));
  bits.migrateTallies();
  assert.deepEqual(bits.readReps()[a.id],{84:7});
  store.set(bits.TALLIES_KEY,JSON.stringify({[a.id]:9}));
  bits.migrateTallies();
  assert.deepEqual(bits.readReps()[a.id],{84:7},'already moved, left alone');
});

test('removeBit takes its tally and reps with it; done bits leave the active list', ()=>{
  store.clear();
  const a=bits.addBit({pieceId:'p',from:1,to:2,label:'1–2'}),b=bits.addBit({pieceId:'p',from:3,to:4,label:'3–4'});
  bits.bumpRep(a.id,60,2);bits.bumpBitTally(a.id,1);
  bits.setBitDone(b.id,true);
  assert.deepEqual(bits.activeBits(bits.readBits()).map(bit=>bit.id),[a.id]);
  bits.removeBit(a.id);
  assert.equal(bits.readReps()[a.id],undefined);
  assert.equal(bits.readTallies()[a.id],undefined);
  bits.setBitDone(b.id,false);
  assert.equal(bits.readBits()[0].done,undefined);
});

test('bitHref: close-up by default, a change link skips it', ()=>{
  const bit={id:'syrinx:4-6',pieceId:'syrinx',from:4,to:6};
  assert.equal(bits.bitHref(bit),'/flute-studio/music/syrinx?bars=4-6&from=tricky-bits&open=syrinx%3A4-6&closeup=1');
  assert.equal(bits.bitHref(bit,{back:'studio',change:true}),'/flute-studio/music/syrinx?bars=4-6&from=studio&open=syrinx%3A4-6&change=syrinx%3A4-6');
});

test('recordTempo: one entry a day, the fastest wins; bad tempos are ignored', ()=>{
  store.clear();
  const item={key:'piece:syrinx',title:'Syrinx',kind:'piece'};
  history.recordTempo(item,60,'2026-11-01');
  history.recordTempo(item,72.4,'2026-11-01');
  history.recordTempo(item,66,'2026-11-01');
  history.recordTempo(item,0,'2026-11-02');
  history.recordTempo(item,Number.NaN,'2026-11-02');
  assert.deepEqual(json(history.TEMPO_HISTORY_KEY)['piece:syrinx'].days,{'2026-11-01':72});
});

test('gettingFaster: a week or more and faster at the end; slower latest days are left out', ()=>{
  const lines={
    up:{title:'Up',days:{'2026-11-01':60,'2026-11-09':72}},
    upMore:{title:'Up more',days:{'2026-11-01':50,'2026-11-05':55,'2026-11-10':75}},
    tooSoon:{title:'Too soon',days:{'2026-11-01':60,'2026-11-05':80}},
    down:{title:'Down',days:{'2026-11-01':80,'2026-11-12':70}},
    one:{title:'One day',days:{'2026-11-01':80}},
  };
  const rows=history.gettingFaster(lines);
  assert.deepEqual(rows.map(row=>row.key),['upMore','up'],'biggest share first');
  assert.equal(rows[0].from,50);assert.equal(rows[0].to,75);assert.equal(rows[0].since,'2026-11-01');
  assert.equal(history.daysBetween('2026-10-31','2026-11-07'),7);
  assert.equal(history.hasTrend(history.tempoPoints(lines.one)),false);
});

// lib/storage.ts useRecents: the stored list is not cut to the recording caller's limit (Nov 20 bug: readers
// recorded with 6, so Home and My Studio, which show 8 and 10, never saw more than 6).
const storage=await import(tsModule('app/flute-studio/lib/storage.ts',{stubs:{react:'export const useState=v=>[v,()=>{}];export const useEffect=()=>{};export const useCallback=f=>f;'}}));
test('useRecents.record keeps more than its own limit, newest first, no repeats', ()=>{
  store.clear();
  const reader=storage.useRecents('music');
  for(let i=1;i<=12;i++)reader.record(`piece-${i}`);
  reader.record('piece-3');
  const saved=json('cookie:music-recents');
  assert.equal(saved.length,12);
  assert.deepEqual(saved.slice(0,3),['piece-3','piece-12','piece-11']);
  for(let i=13;i<=40;i++)reader.record(`piece-${i}`);
  assert.equal(json('cookie:music-recents').length,24,'capped at 24');
});

test('barSpan: a saved "12–15" reads as words on screen, the stored label keeps its dash', ()=>{
  assert.equal(bits.barSpan('12–15',false),'12 to 15');
  assert.equal(bits.barSpan('12–15',true),'12 至 15');
  assert.equal(bits.barSpan('7',false),'7');
  store.clear();
  bits.addBit({pieceId:'syrinx',from:1,to:3,label:'1–3'});
  assert.equal(json(bits.BITS_KEY)[0].label,'1–3');
});

test('damaged tempo history lines are dropped and whole ones kept',()=>{
  const good={title:'Scale',days:{'2026-11-01':80,'2026-11-10':92}};
  const parsed=history.parseTempoHistory(JSON.stringify({a:good,b:null,c:1,d:'x',e:{},f:{days:{'2026-11-01':60}}}));
  assert.deepEqual(Object.keys(parsed),['a','f']);assert.equal(parsed.f.title,'');
  assert.equal(history.gettingFaster(parsed).length,1);
  assert.deepEqual(history.parseTempoHistory('{broken'),{});assert.deepEqual(history.parseTempoHistory('[1]'),{});
});
