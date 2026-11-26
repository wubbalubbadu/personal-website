import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// theory/useCourseProgress.ts: which theory lessons are finished, read safely.
const course=await import(tsModule('app/flute-studio/theory/useCourseProgress.ts',{stubs:{react:'export const useEffect=()=>{};export const useState=v=>[typeof v==="function"?v():v,()=>{}];'}}));

test('parseCompletion: only a saved true finishes a lesson; junk and unknown keys are ignored', ()=>{
  const done=course.parseCompletion(JSON.stringify({staff:true,rhythm:'true',keys:1,extra:true}));
  assert.equal(done.staff,true);
  assert.equal(done.rhythm,false);
  assert.equal(done.keys,false);
  assert.equal('extra' in done,false);
  assert.equal(Object.keys(done).length,9);
  assert.equal(course.parseCompletion('not json').staff,false);
  assert.equal(course.parseCompletion('[true]').staff,false);
  assert.equal(course.parseCompletion('null').staff,false);
});
