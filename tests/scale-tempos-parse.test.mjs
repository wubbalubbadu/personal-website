import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const {parseScaleTempos}=await import(tsModule('app/flute-studio/exercises/scales/scale-tracking.ts'));

test('parseScaleTempos keeps real scale tempos, re-points old ids, and says null when unreadable (Nov 26)',()=>{
  assert.deepEqual(parseScaleTempos(JSON.stringify({
    'scale-book:major:scale:C:full':99,'scale-book:major:D:two':70,'scale-book:minor:scale:A:full':300,
    'scale-book:major:scale:E:full':'80','other:thing':90,
  })),{'scale-book:major:scale:C:full':99,'scale-book:major:scale:D:two':70});
  assert.deepEqual(parseScaleTempos(null),{});
  assert.equal(parseScaleTempos('{broken'),null);
  assert.equal(parseScaleTempos('[1,2]'),null);
});
