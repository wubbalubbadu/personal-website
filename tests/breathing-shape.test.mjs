import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

// shape.ts imports timing.ts; load both as data modules, timing first, and point the import at it.
const load=file=>ts.transpile(fs.readFileSync(new URL(`../app/flute-studio/breathing/${file}`,import.meta.url),'utf8'),{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022});
const timingUrl='data:text/javascript;base64,'+Buffer.from(load('timing.ts')).toString('base64');
const shapeSource=load('shape.ts').replace(/from ['"]\.\/timing['"]/,`from '${timingUrl}'`);
const {shapeAt,roundSegments,segmentStarts,levels,lengthInBeats,fullnessAt}=await import('data:text/javascript;base64,'+Buffer.from(shapeSource).toString('base64'));
const {breathAt}=await import(timingUrl);

test('older patterns keep their timing',()=>{
  for(const pattern of ['even','refill','sustain','ratio','expand'])for(const beat of [0,3.5,8,12.25,40,77]){
    const s={pattern,inhale:8,exhale:8,hold:1};
    const a=shapeAt(beat,s),b=breathAt(beat,s);
    assert.equal(a.phase,b.phase,`${pattern} @${beat}`);assert.equal(a.round,b.round,`${pattern} round @${beat}`);
  }
});

test('three sips fill the lungs in thirds, then one breath out',()=>{
  const s={pattern:'sips',inhale:3,exhale:8,hold:0};
  assert.deepEqual(roundSegments(s,0).map(x=>x.piece),['sip','sip','sip','out']);
  const second=shapeAt(1.9,s);assert.equal(second.part,2);assert.equal(second.parts,3);assert.ok(Math.abs(second.fullness-2/3)<1e-6);
  assert.equal(shapeAt(2.5,s).beat,3);assert.equal(shapeAt(2.5,s).phaseBeats,3);
  assert.deepEqual(levels(s),[.333,.667]);
  assert.equal(shapeAt(11,s).round,1);assert.equal(lengthInBeats(s),Infinity);
});

test('pulses let the air out in four steps',()=>{
  const s={pattern:'pulses',inhale:4,exhale:8,hold:0};
  const starts=segmentStarts(0,12,s).map(x=>x.segment.piece);
  assert.deepEqual(starts,['in','puff','puff','puff','puff']);
  assert.ok(Math.abs(fullnessAt(5.99,s)-.75)<1e-6);
});

test('box holds empty as well as full, using the inhale length when hold is 0',()=>{
  const s={pattern:'box',inhale:4,exhale:4,hold:0};
  assert.deepEqual(roundSegments(s,0).map(x=>[x.piece,x.beats]),[['in',4],['hold',4],['out',4],['hold',4]]);
  assert.equal(shapeAt(13,s).fullness,0);assert.equal(shapeAt(13,s).phase,'Hold');
});

test('changing patterns end after eight rounds',()=>{
  const s={pattern:'refill',inhale:8,exhale:8,hold:0};
  assert.equal(lengthInBeats(s),Array.from({length:8},(_,i)=>Math.max(.5,8-i)+8).reduce((a,b)=>a+b,0));
});
