import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// Note names follow the printed spelling, not playback's (Dec 6: Greensleeves' G♯ read A♭).
const {writtenPitch}=await import(tsModule('app/flute-studio/components/writtenPitch.ts'));
// OSMD: halfTone counts from C0 = 0 (middle C is 48); FundamentalNote is C=0 D=2 E=4 F=5 G=7 A=9 B=11.

test('a printed sharp stays a sharp and a printed flat a flat', ()=>{
  assert.equal(writtenPitch(56,7,1),'G♯4');
  assert.equal(writtenPitch(56,9,-1),'A♭4');
  assert.equal(writtenPitch(48,0,0),'C4');
});

test('the octave is the letter\'s, across the C line', ()=>{
  assert.equal(writtenPitch(48,11,1),'B♯3');
  assert.equal(writtenPitch(59,0,-1),'C♭5');
  assert.equal(writtenPitch(57,7,2),'G𝄪4');
});

test('anything unreadable gives null so the caller falls back', ()=>{
  assert.equal(writtenPitch(56,1,0),null);
  assert.equal(writtenPitch(56,7,3),null);
});
