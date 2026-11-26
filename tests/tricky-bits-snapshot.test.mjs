import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/trickyBits.ts: the live hook reads three saved texts through one snapshot string (Nov 26).
const store=new Map();
globalThis.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
const bits=await import(tsModule('app/flute-studio/lib/trickyBits.ts',{stubs:{
  react:'export const useSyncExternalStore=(subscribe,get)=>get(),useEffect=()=>{};',
  './tallyLog':'export const bumpTally=(c,d)=>Math.max(0,Math.floor(c)+d);',
}}));

test('a "|" inside a saved bit no longer splits the snapshot and hides every bit',()=>{
  const bit={id:'a|b',pieceId:'mine|1',from:1,to:4,label:'1|4',addedAt:1,tempos:[60]};
  store.set(bits.BITS_KEY,JSON.stringify([bit,{id:'no-piece'}]));
  store.set(bits.REPS_KEY,JSON.stringify({'a|b':{'60':3}}));
  const live=bits.useTrickyBits();
  assert.deepEqual(live.bits,[bit]);
  assert.deepEqual(live.reps,{'a|b':{'60':3}});
  assert.deepEqual(live.tallies,{});
  assert.deepEqual(bits.readBits(),[bit]);
});

test('damaged saved texts read as empty, never throw',()=>{
  store.set(bits.BITS_KEY,'nope{');store.set(bits.REPS_KEY,'[1]');store.set(bits.TALLIES_KEY,'7');
  assert.deepEqual(bits.useTrickyBits(),{bits:[],tallies:{},reps:{}});
});
