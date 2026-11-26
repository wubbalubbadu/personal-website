import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const {parseRecipeNotes}=await import(tsModule('app/flute-studio/lib/recipeNotes.ts',{stubs:{react:'export const useEffect=()=>{},useState=()=>[null,()=>{}];'}}));

test('damaged recipe notes keep only entries with text',()=>{
  const stored=JSON.stringify({soft:{text:'air first',at:5},inbox:'loose',low:{text:7},high:null,tone:{text:'ring',at:'later'}});
  assert.deepEqual(parseRecipeNotes(stored),{soft:{text:'air first',at:5},tone:{text:'ring',at:0}});
});

test('unreadable or wrong-shaped notes read as none',()=>{
  for(const raw of [null,'','{bad','[]','"text"','42'])assert.deepEqual(parseRecipeNotes(raw),{});
});
