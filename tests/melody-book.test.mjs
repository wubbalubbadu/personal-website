import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tsModule} from './helpers/ts-module.mjs';
import {rowStarts,installRowBalance,setRowBalance} from '../app/flute-studio/lib/rowBalance.js';

const {phraseXml}=await import(tsModule('app/flute-studio/lib/melodyBook.ts'));

test('rows: as few as fit, shared evenly, so no bar is left alone', ()=>{
  assert.deepEqual(rowStarts(Array(8).fill(10),75),[4],'seven and one becomes four and four');
  assert.equal(rowStarts(Array(8).fill(10),35).length,2,'three rows, no more');
  assert.deepEqual(rowStarts(Array(4).fill(10),40),[],'one row stays one row');
  assert.deepEqual(rowStarts([50,10,10],30),[1],'a bar wider than the row still gets one');
});

test('rows: planned from every bar, never across a key, and cleared before the next layout', ()=>{
  class Builder{buildMusicSystems(){return this.graphicalMusicSheet.MeasureList.flatMap(([bar],index)=>bar.parentSourceMeasure.printNewSystemXml?[index]:[])}}
  installRowBalance(Builder);
  const bars=Array.from({length:16},(_,index)=>[{minimumStaffEntriesWidth:10,parentSourceMeasure:{printNewSystemXml:index===8,getKeyInstruction:()=>index%8?undefined:{Key:0}}}]);
  const builder=new Builder();let page=100;
  Object.assign(builder,{measureList:bars.slice(0,10),graphicalMusicSheet:{MeasureList:bars},getFullPageSystemWidth:()=>page,
    rules:{ClefLeftMargin:.5,ClefRightMargin:.75,KeyRightMargin:.75,MeasureLeftMargin:.7}});
  assert.deepEqual(builder.buildMusicSystems(),[8],'off: left alone');
  setRowBalance(true);
  assert.deepEqual(builder.buildMusicSystems(),[8],'both keys fit on a row');
  page=85;
  assert.deepEqual(builder.buildMusicSystems(),[4,8,12]);
  page=100;
  assert.deepEqual(builder.buildMusicSystems(),[8],'wider again');
  setRowBalance(false);
});

test('Dvořák: every key plays the whole solo (Dec 2); phraseXml can still cut a phrase from bar 5', ()=>{
  const entry=JSON.parse(fs.readFileSync('content/melodies.json','utf8')).find(m=>m.id==='dvorak-cello-concerto');
  const written=fs.readFileSync(`public${entry.scorePath}`,'utf8'),phrase=phraseXml(written,5);
  assert.equal(entry.phraseFrom,undefined,'no phrase start: each key gets the whole melody');
  assert.equal(written.match(/<measure\b/g).length,11);
  assert.deepEqual([...phrase.matchAll(/<measure\b[^>]*number="(\d+)"/g)].map(m=>Number(m[1])),[5,6,7,8,9,10,11]);
  assert.match(phrase,/<measure[^>]*number="5"[^>]*><attributes>[\s\S]*?<fifths>5<\/fifths>[\s\S]*?<mode>minor<\/mode>/);
  assert.equal(phrase.match(/<attributes>/g).length,1);
  assert.equal(phraseXml(written),written,'no phrase start: the whole melody');
});

test('transposing: the written key keeps its double sharps, other keys still get the plainer note', async ()=>{
  const {movePitch,planFor}=await import(tsModule('app/flute-studio/lib/transpose.ts'));
  const written={fifths:5,mode:'minor'},leading={step:'F',alter:2,octave:4};
  assert.deepEqual(movePitch(leading,planFor(written,{semitones:0,octave:0}),5),leading);
  assert.deepEqual(movePitch(leading,planFor(written,{semitones:0,octave:1}),5),{...leading,octave:5});
  assert.deepEqual(movePitch(leading,planFor(written,{semitones:1,octave:0}),0),{step:'G',alter:1,octave:4});
});
