import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
// Device transfer's month pruning reaches the practice logs (a circular import); the merge itself doesn't need it.
const stubs={react:'export const useEffect=()=>{},useSyncExternalStore=()=>"";','./historyMonths':'export const pruneCleared=()=>{};'};
const {annotationSaveText}=await import(tsModule('app/flute-studio/lib/annotationSave.ts',{stubs}));

const KEY='cookie:piece:annotations:v2';
const mark=(id,x=10)=>({id,kind:'pen',color:'red',width:2,points:[{x,y:5,p:.5}]});
const doc=(marks,sync)=>({version:2,marks,...(sync?{sync}:{})});
const save=(stored,shown,base)=>JSON.parse(annotationSaveText(stored===null?null:JSON.stringify(stored),shown,base,KEY));

test('a first save stamps every new mark',()=>{
  const saved=save(null,doc([mark('a')]),doc([]));
  assert.deepEqual(saved.marks.map(m=>m.id),['a']);
  assert.equal(typeof saved.sync.a.at,'number');
});

test('a mark another tab drew is kept, not counted as erased here',()=>{
  const base=doc([mark('a')],{a:{at:1}});
  const stored=doc([mark('a'),mark('b')],{a:{at:1},b:{at:2}});
  const saved=save(stored,doc([mark('a'),mark('c')],{a:{at:1}}),base);
  assert.deepEqual(saved.marks.map(m=>m.id).sort(),['a','b','c']);
  assert.ok(!Object.values(saved.sync).some(s=>s.deleted));
});

test('a mark erased here is saved as erased, so a transfer cannot bring it back',()=>{
  const base=doc([mark('a'),mark('b')],{a:{at:1},b:{at:1}});
  const saved=save(base,doc([mark('a')],{a:{at:1},b:{at:1}}),base);
  assert.deepEqual(saved.marks.map(m=>m.id),['a']);
  assert.equal(saved.sync.b.deleted,true);
});

test('an erase in another tab is respected when this tab did not touch the mark',()=>{
  const base=doc([mark('a'),mark('b')],{a:{at:1},b:{at:1}});
  const stored=doc([mark('a')],{a:{at:1},b:{at:5,deleted:true}});
  const saved=save(stored,doc([mark('a'),mark('b'),mark('c')],{a:{at:1},b:{at:1}}),base);
  assert.deepEqual(saved.marks.map(m=>m.id).sort(),['a','c']);
});

test('an edit here wins over the older stored copy of the same mark',()=>{
  const base=doc([mark('a',10)],{a:{at:1}});
  const saved=save(base,doc([mark('a',90)],{a:{at:1}}),base);
  assert.equal(saved.marks[0].points[0].x,90);
});

test('stored text that is not marks is left alone',()=>{
  assert.equal(annotationSaveText('{"version":3}',doc([mark('a')]),doc([]),KEY),null);
  assert.equal(annotationSaveText('not json',doc([mark('a')]),doc([]),KEY),null);
  assert.equal(annotationSaveText('[]',doc([mark('a')]),doc([]),KEY),null);
});
