import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const {parseLeftOff}=await import(tsModule('app/flute-studio/lib/readerActivity.ts'));

test('parseLeftOff keeps good spots and drops bars, pages and passages that are not real (Nov 26)',()=>{
  const good={id:'a',at:5,bar:12,page:2,passage:'opening'};
  assert.deepEqual(parseLeftOff(JSON.stringify([good,{id:'b',at:6,bar:2.5,page:'3',passage:4},{id:'c',at:'x'},{at:1},null])),[good,{id:'b',at:6}]);
  assert.deepEqual(parseLeftOff('nope{'),[]);
  assert.deepEqual(parseLeftOff('{"a":1}'),[]);
});
