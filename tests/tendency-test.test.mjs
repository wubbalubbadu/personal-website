import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/tendencyTest.ts: the pitch tendency test without its UI (note order, retries, results against your own tuning).
const store=new Map();
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
const t=await import(tsModule('app/flute-studio/lib/tendencyTest.ts',{stubs:{'./toolSounds':'export const referenceA=()=>440;'}}));

test('spell: sharps going up, flats coming down, with the written octave', ()=>{
  assert.equal(t.spell(60),'C4');
  assert.equal(t.spell(61,true),'C♯4');
  assert.equal(t.spell(61,false),'D♭4');
  assert.equal(t.spell(59),'B3');
  assert.equal(t.spell(98),'D7');
});

test('passSequence: low to high once by default', ()=>{
  const pass=t.passSequence(60,63);
  assert.deepEqual(pass.map(n=>n.midi),[60,61,62,63]);
  assert.ok(pass.every(n=>n.rising));
});

test('passSequence thorough: up and back down, every note twice except the top', ()=>{
  const pass=t.passSequence(60,63,true);
  assert.deepEqual(pass.map(n=>n.midi),[60,61,62,63,62,61,60]);
  assert.deepEqual(pass.map(n=>n.rising),[true,true,true,true,false,false,false]);
});

test('centsFrom and median', ()=>{
  assert.ok(Math.abs(t.centsFrom(440,69))<1e-9);
  assert.ok(Math.abs(t.centsFrom(440*2**(10/1200),69)-10)<1e-9);
  assert.equal(t.median([]),0);
  assert.equal(t.median([5,-3,9]),5);
  assert.equal(t.median([1,2,3,10]),2.5);
});

test('needsAnotherGo: a missing or single reading, or two that disagree past 15 cents; a third settles it', ()=>{
  const readings={60:[2,4],61:[0,20],62:[3],64:[0,20,5]};
  assert.deepEqual(t.needsAnotherGo(readings,60,64,true),[61,62,63]);
});

test('needsAnotherGo quick: only the notes with no reading at all', ()=>{
  assert.deepEqual(t.needsAnotherGo({60:[2],61:[0,20],63:[4]},60,64),[62,64]);
});

test('buildResult: each note is its median, your tuning is the median of all notes', ()=>{
  const r=t.buildResult({60:[10,12,14],61:[2,4],62:[-6,-6]},60,63);
  assert.deepEqual(r.raw,{60:12,61:3,62:-6});
  assert.equal(r.offset,3);
  assert.equal(r.a4,440);
});

test('summary: overall tuning first, then up to four notes that stand out from it, named like the map', ()=>{
  const sharpFlute={raw:{60:20,61:12,62:12,63:30,64:10},offset:12};
  const en=t.summary(sharpFlute,false);
  assert.match(en[0],/12¢ sharp\. Pull the headjoint out/);
  assert.equal(en[1],'Relative to your tuning, sharp: E♭4 +18, C4 +8.');
  assert.equal(en[2],undefined,'nothing flat by 8 or more');
  const zh=t.summary(sharpFlute,true);
  assert.match(zh[0],/整体偏高 12 音分/);
  const close=t.summary({raw:{60:2,61:-1},offset:1},false);
  assert.deepEqual(close,['Your overall tuning is right on.','Every note sits close to your tuning.']);
});

test('saved tests: newest first, at most twenty', ()=>{
  store.clear();
  for(let i=0;i<22;i++)t.saveTest({id:String(i),date:'',low:60,high:61,raw:{},offset:0});
  const saved=t.readTests();
  assert.equal(saved.length,20);
  assert.equal(saved[0].id,'21');
  store.set('cookie:tendency-tests:v1','{}');
  assert.deepEqual(t.readTests(),[]);
});

test('parseTests: damaged tests are dropped and stray notes trimmed, so the map and summary cannot break', ()=>{
  const good={id:'1',date:'2026-11-20T10:00:00.000Z',low:60,high:62,raw:{60:3,61:'x',62:-4},offset:0,a4:442};
  const parsed=t.parseTests(JSON.stringify([good,null,{id:'2',date:'2026-11-20',low:60,high:62,offset:0},{...good,id:'3',a4:'442'}]));
  assert.deepEqual(parsed.map(r=>r.id),['1','3']);
  assert.deepEqual(parsed[0].raw,{60:3,62:-4});
  assert.equal(parsed[1].a4,undefined);
  assert.deepEqual(t.parseTests('{'),[]);
  assert.ok(t.summary(parsed[0],false).length);
});
