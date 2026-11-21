import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/mockAuditions.ts: what a deadline can ask for, the random draw, saved runs and their tombstones.
const store=new Map();
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
let now=5_000;
const realNow=Date.now;Date.now=()=>now;
const mock=await import(tsModule('app/flute-studio/lib/mockAuditions.ts',{stubs:{
  react:'export const useSyncExternalStore=(subscribe,get)=>get();',
}}));
const saved=()=>JSON.parse(store.get(mock.MOCK_RUNS_KEY));

const library=[
  {id:'daphnis',excerpt:{passages:[{id:'daybreak'},{id:'pantomime'}]},scorePath:null},
  {id:'leonore',excerpt:{},scorePath:null},
  {id:'syrinx',scorePath:'/music/syrinx.musicxml'},
  {id:'no-score'},
];

test('mockPool: each excerpt passage counts on its own, scored pieces once, nothing to read is left out', ()=>{
  assert.deepEqual(mock.mockPool(['daphnis','leonore','syrinx','no-score','missing'],library),[
    {piece:'daphnis',passage:'daybreak'},{piece:'daphnis',passage:'pantomime'},{piece:'leonore'},{piece:'syrinx'},
  ]);
});

test('drawExcerpts: the asked number, none twice, at least one, never more than the pool', ()=>{
  const pool=mock.mockPool(['daphnis','leonore','syrinx'],library);
  let seed=7;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const three=mock.drawExcerpts(pool,3,random);
  assert.equal(three.length,3);
  assert.equal(new Set(three.map(e=>e.piece+(e.passage??''))).size,3);
  assert.equal(mock.drawExcerpts(pool,0,random).length,1);
  assert.equal(mock.drawExcerpts(pool,10,random).length,pool.length);
  assert.deepEqual(mock.drawExcerpts([],3,random),[]);
  assert.ok(mock.drawExcerpts([{piece:'syrinx'}],1,random).every(e=>!('passage' in e)),'no empty passage field');
});

test('runClock: seconds under a minute, minutes and seconds after', ()=>{
  assert.equal(mock.runClock(12.4,false),'12 s');
  assert.equal(mock.runClock(12,true),'12 秒');
  assert.equal(mock.runClock(65,false),'1:05');
  assert.equal(mock.runClock(-3,false),'0 s');
});

test('saving a run again always makes it strictly newer, even within the same millisecond', ()=>{
  store.clear();
  const run={id:'r1',deadlineId:'d',deadlineName:'NEC',startedAt:1,pause:10,items:[{piece:'syrinx'}]};
  const first=mock.saveMockRun(run);
  const second=mock.saveMockRun({...run,items:[{piece:'syrinx',seconds:80}]});
  assert.equal(first.at,5_000);
  assert.equal(second.at,5_001);
  assert.equal(saved().length,1);
  assert.equal(saved()[0].items[0].seconds,80);
});

test('deleting leaves an empty, newer tombstone and hides the run', ()=>{
  mock.deleteMockRun('r1');
  assert.deepEqual({deleted:saved()[0].deleted,items:saved()[0].items,at:saved()[0].at},{deleted:true,items:[],at:5_002});
  assert.deepEqual(mock.useMockRuns(),[]);
});

test('live runs come newest first and broken records are skipped', ()=>{
  store.set(mock.MOCK_RUNS_KEY,JSON.stringify([{id:'a',at:1,startedAt:10,items:[]},{id:'b',at:1,startedAt:30,items:[]},{id:'c',startedAt:50},null]));
  assert.deepEqual(mock.useMockRuns().map(r=>r.id),['b','a']);
});

test.after(()=>{Date.now=realNow});
