import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const {cleanSetConfig,describeSet}=await import(tsModule('app/flute-studio/exercises/scales/saved-sets.ts',{stubs:{
  react:'export const useMemo=f=>f(),useSyncExternalStore=()=>"";',
}}));

test('cleanSetConfig keeps lists of names and drops lists that are not lists (Nov 26)',()=>{
  const config={range:'one',types:'major',forms:['scale',3],keys:{c:1},rhythms:'x',articulationRotation:[],newLines:false};
  assert.deepEqual(cleanSetConfig(config),{range:'one',forms:['scale'],articulationRotation:[],newLines:false});
});

test('describeSet does not throw on a damaged set and still names what it can',()=>{
  const line=describeSet({types:7,forms:['scale'],keys:'C'},false);
  assert.equal(typeof line,'string');
  assert.match(line,/0 keys/);
});

test('cleanSetConfig keeps a saved custom range inside the flute (Nov 26)',()=>{
  assert.deepEqual(cleanSetConfig({customSpan:{low:0,high:100000}}).customSpan,{low:59,high:98});
  assert.deepEqual(cleanSetConfig({customSpan:{low:62.4,high:84}}).customSpan,{low:62,high:84});
  assert.equal('customSpan' in cleanSetConfig({customSpan:{low:'C4',high:84}}),false);
});
