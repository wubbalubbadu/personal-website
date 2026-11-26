import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

const {parseSessions}=await import(tsModule('app/flute-studio/practice-data.ts'));

test('a damaged session log reads as the good entries only, never throws (Nov 26)',()=>{
  const good={id:'a',itemId:'x',startedAt:'2026-11-26T10:00:00Z',durationSeconds:60};
  assert.deepEqual(parseSessions(null),[]);
  assert.deepEqual(parseSessions('not json{'),[]);
  assert.deepEqual(parseSessions('42'),[]);
  assert.deepEqual(parseSessions('{"a":1}'),[]);
  assert.deepEqual(parseSessions('[1,2]'),[]);
  assert.deepEqual(parseSessions(JSON.stringify([good,1,null,{id:3},'x'])),[good]);
});

test('a session with a negative or broken length, or no real start time, is dropped (Nov 26)',()=>{
  const good={id:'a',itemId:'x',startedAt:'2026-11-26T10:00:00Z',durationSeconds:0};
  const bad=[{...good,id:'b',durationSeconds:-40},{...good,id:'c',startedAt:'soon'},{...good,id:'d',durationSeconds:'60'}];
  assert.deepEqual(parseSessions(JSON.stringify([good,...bad])),[good]);
});
