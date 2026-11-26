import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const {savedSpan}=await import(tsModule('app/flute-studio/lib/noteSpan.ts'));

test('savedSpan: both ends rounded and kept inside the range, order left alone, null when not two numbers',()=>{
  assert.deepEqual(savedSpan({low:60,high:96}),{low:60,high:96});
  assert.deepEqual(savedSpan({low:-5,high:1e9}),{low:59,high:98});
  assert.deepEqual(savedSpan({low:90,high:70}),{low:90,high:70});
  assert.deepEqual(savedSpan({low:50,high:120},60,84),{low:60,high:84});
  assert.equal(savedSpan({low:60}),null);
  assert.equal(savedSpan({low:Infinity,high:70}),null);
  assert.equal(savedSpan(null),null);
});
