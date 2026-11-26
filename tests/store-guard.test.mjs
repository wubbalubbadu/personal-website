import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// lib/storeGuard.ts: a store is written only when what is saved can be read back (Nov 26).
const store=new Map();
globalThis.localStorage={getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};
const {storedReadable}=await import(tsModule('app/flute-studio/lib/storeGuard.ts'));
const notes=await import(tsModule('app/flute-studio/lib/recipeNotes.ts',{stubs:{react:'export const useEffect=()=>{},useState=v=>[v,()=>{}];'}}));

test('storedReadable: nothing saved or the right shape is writable; broken text or the wrong shape is not',()=>{
  store.clear();
  assert.equal(storedReadable('k','list'),true);
  store.set('k','[1]');assert.equal(storedReadable('k','list'),true);assert.equal(storedReadable('k','map'),false);
  store.set('k','{"a":1}');assert.equal(storedReadable('k','map'),true);assert.equal(storedReadable('k','list'),false);
  store.set('k','{broken');assert.equal(storedReadable('k','map'),false);
  store.set('k','null');assert.equal(storedReadable('k','map'),false);
});

test('a recipe note is not saved over unreadable notes, and the save says so',()=>{
  store.clear();store.set('cookie:recipe-notes:v1','{broken');
  assert.equal(notes.saveRecipeNote('low-notes','Relax the jaw'),false);
  assert.equal(store.get('cookie:recipe-notes:v1'),'{broken');
  store.delete('cookie:recipe-notes:v1');
  assert.equal(notes.saveRecipeNote('low-notes','Relax the jaw'),true);
  assert.equal(JSON.parse(store.get('cookie:recipe-notes:v1'))['low-notes'].text,'Relax the jaw');

  // Emptied, it stays as a timed blank so Device transfer cannot bring the old words back (Nov 26).
  assert.equal(notes.saveRecipeNote('low-notes','  '),true);
  const blank=JSON.parse(store.get('cookie:recipe-notes:v1'))['low-notes'];
  assert.equal(blank.text,'');assert.equal(typeof blank.at,'number');
});
