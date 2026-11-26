import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/musicStatus.ts: Want to learn / Working on / Learned, one per piece, and the one-time move from the old stars.
const store=new Map();
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
let now=1_000_000;
const realNow=Date.now;Date.now=()=>now;
// The hooks run as plain functions here: the effect runs at once, the store hook reads its snapshot.
const status=await import(tsModule('app/flute-studio/lib/musicStatus.ts',{stubs:{
  react:'export const useEffect=fn=>fn();export const useSyncExternalStore=(subscribe,get)=>get();',
}}));
const saved=()=>JSON.parse(store.get('cookie:music-status:v1'));

test('one status per piece; changing it replaces the old one', ()=>{
  store.clear();store.set('cookie:music-status:from-favorites','1');
  status.setStatus('syrinx','want');now+=1;
  status.setStatus('syrinx','working');
  assert.deepEqual(status.useStatuses(),{syrinx:'working'});
});

test('removing a status keeps a dated empty entry, so an older transfer code cannot bring it back', ()=>{
  now+=1;status.setStatus('syrinx',null);
  assert.deepEqual(saved().syrinx,{status:null,at:now});
  assert.deepEqual(status.useStatusEntries(),[]);
});

test('entries come most recently changed first, and junk values are skipped', ()=>{
  store.clear();store.set('cookie:music-status:from-favorites','1');
  store.set('cookie:music-status:v1',JSON.stringify({a:{status:'learned',at:10},b:{status:'want',at:30},c:{status:'starred',at:40},d:{status:'working',at:20}}));
  assert.deepEqual(status.useStatusEntries().map(e=>e.id),['b','d','a']);
});

test('old stars become Want to learn once, without overwriting a status already set', ()=>{
  store.clear();
  store.set('cookie:music-favorites',JSON.stringify(['badinerie','syrinx']));
  store.set('cookie:music-status:v1',JSON.stringify({syrinx:{status:'learned',at:5}}));
  const statuses=status.useStatuses();
  assert.equal(statuses.badinerie,'want');
  assert.equal(statuses.syrinx,'learned');
  assert.equal(store.get('cookie:music-status:from-favorites'),'1');
  assert.ok(store.has('cookie:music-favorites'),'the old key is left for older transfer codes');
  status.setStatus('badinerie',null);
  assert.equal(status.useStatuses().badinerie,undefined,'the move does not run twice');
});

test('labels and tints exist for every status', ()=>{
  for(const s of status.STATUSES){assert.ok(status.STATUS_LABELS[s].en&&status.STATUS_LABELS[s].zh);assert.ok(status.STATUS_TONES[s])}
});

test.after(()=>{Date.now=realNow});

test('damaged entries are dropped, removals kept, and unreadable lists are never written over', ()=>{
  assert.deepEqual(status.parseStatuses(JSON.stringify({a:{status:'want',at:3},b:{status:null,at:4},c:{status:'loved',at:5},d:7,e:{status:'learned',at:'x'}})),
    {a:{status:'want',at:3},b:{status:null,at:4},e:{status:'learned',at:0}});
  assert.equal(status.parseStatuses('not json'),null);
  assert.equal(status.parseStatuses('[1,2]'),null);
  store.clear();store.set('cookie:music-status:from-favorites','1');
  store.set('cookie:music-status:v1','{broken');
  status.setStatus('syrinx','want');
  assert.equal(store.get('cookie:music-status:v1'),'{broken');
  assert.deepEqual(status.useStatusEntries(),[]);
});
