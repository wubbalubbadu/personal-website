import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// Reading aids per piece, the one practice tempo switch, and melodies through the keys (Nov 20).
const store=new Map();
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent(){},addEventListener(){},removeEventListener(){}};

const aids=await import(tsModule('app/flute-studio/lib/readingAids.ts'));
const names={noteDisplay:'letters',accidentals:true,fingering:false,rhythmMode:'bars',namePlace:'above',nameScope:'all'};

test('reading aids: setting a piece also sets the default, so the next new piece opens the same way', ()=>{
  store.clear();
  aids.saveAids('syrinx','piece',names);
  assert.deepEqual(aids.readAids('syrinx','piece'),names);
  assert.deepEqual(aids.readAids('badinerie','piece'),names,'unset piece: the default');
  assert.equal(aids.readAids('kohler-1','exercise'),null,'exercise books keep their own default');
});

test('reading aids: a piece you set keeps its own after the default moves on', ()=>{
  const plain={...names,noteDisplay:'off',accidentals:false};
  aids.saveAids('badinerie','piece',plain);
  assert.equal(aids.readAids('syrinx','piece').noteDisplay,'letters');
  assert.equal(aids.readAids('le-cygne','piece').noteDisplay,'off');
});

test('reading aids: the older reader key fills in until a default exists, and old values are cleaned', ()=>{
  store.clear();
  store.set('cookie:reader-view:exercise:v1',JSON.stringify({noteDisplay:'solfege',rhythmMode:'counts',junk:1}));
  assert.deepEqual(aids.readAids('kohler-1','exercise'),{noteDisplay:'solfege',accidentals:false,fingering:false,rhythmMode:'bars',namePlace:'below',nameScope:'all'},'older saves had no placement: under the staff');
  store.set('cookie:reader-view:exercise:v1','{"color":"red"}');
  assert.equal(aids.readAids('kohler-1','exercise'),null,'nothing usable');
  store.set(aids.READING_AIDS_KEY,'[1,2]');
  assert.equal(aids.readAids('x','piece'),null,'a broken store reads as empty');
});

test('reading aids: names move under the staff once per device, and Above chosen afterwards sticks (Dec 6)', ()=>{
  store.clear();
  store.set(aids.READING_AIDS_KEY,JSON.stringify({defaults:{exercise:names},pieces:{syrinx:names,cygne:{...names,namePlace:'below'}}}));
  assert.equal(aids.readAids('syrinx','piece').namePlace,'below','a saved Above was not a choice: moved once');
  assert.equal(aids.readAids('new-book','exercise').namePlace,'below','the default moved too');
  assert.equal(aids.readAids('cygne','piece').namePlace,'below');
  aids.saveAids('syrinx','piece',names);
  assert.equal(aids.readAids('syrinx','piece').namePlace,'above','chosen after the move: kept');
});

test('reading aids: beat sticks on every eighth survive a reload (Nov 20)', ()=>{
  store.clear();
  aids.saveAids('badinerie','piece',{...names,rhythmMode:'eighths'});
  assert.equal(aids.readAids('badinerie','piece').rhythmMode,'eighths');
  aids.saveAids('badinerie','piece',{...names,rhythmMode:'sixteenths'});
  assert.equal(aids.readAids('badinerie','piece').rhythmMode,'bars','an unknown value falls back to beats');
});

test('practice tempo switch: one value for the whole studio, the old excerpt choice carries over until used', async ()=>{
  const marks=await import(tsModule('app/flute-studio/lib/practiceTempoMarks.ts',{stubs:{react:'export const useSyncExternalStore=(s,get)=>get();'}}));
  store.clear();
  assert.equal(marks.usePracticeTempoMarks()[0],true,'shown by default');
  store.set('cookie:excerpt-tempo-mark','0');
  assert.equal(marks.usePracticeTempoMarks()[0],false,'old excerpt choice');
  marks.setPracticeTempoMarks(true);
  assert.equal(marks.usePracticeTempoMarks()[0],true,'the new switch wins');
  assert.equal(store.get('cookie:excerpt-tempo-mark'),'0','old value left in place');
});

test('melody keys: up by half steps to the top of the range, then down from the written key to its bottom', async ()=>{
  const keys=await import(tsModule('app/flute-studio/lib/melodyKeys.ts'));
  const {FLUTE_LOW,FLUTE_HIGH}=await import(tsModule('app/flute-studio/lib/transpose.ts'));
  assert.equal(keys.fitToFlute(FLUTE_LOW,FLUTE_HIGH),0);
  assert.equal(keys.fitToFlute(FLUTE_LOW+14,FLUTE_HIGH+2),-1);
  assert.equal(keys.fitToFlute(FLUTE_LOW-2,FLUTE_LOW+10),1);
  assert.equal(keys.fitToFlute(FLUTE_LOW-1,FLUTE_HIGH+1),null,'wider than the flute');
  // The Copland (D5 to E6) in low C to high C: up eight to C7 on top, then down fourteen to C4 at the bottom.
  const copland=keys.melodyKeys(74,88,{low:60,high:96});
  assert.deepEqual(copland.map(k=>k.semitones),[0,1,2,3,4,5,6,7,8,-1,-2,-3,-4,-5,-6,-7,-8,-9,-10,-11,-12,-13,-14]);
  assert.ok(copland.every(k=>k.fits&&k.octave===0),'no octave jumps');
  assert.deepEqual([...copland].reverse().sort(keys.keyOrder).map(k=>k.semitones),copland.map(k=>k.semitones),'keyOrder gives the same order');
  // A narrow custom range still keeps the written key and turns sooner.
  assert.deepEqual(keys.melodyKeys(74,88,{low:72,high:89}).map(k=>k.semitones),[0,1,-1,-2]);
  // Written too high for the range: the whole walk moves an octave down.
  const low=keys.melodyKeys(86,93,{low:60,high:84});
  assert.ok(low.length>1&&low.every(k=>k.octave===-1));
  assert.equal(keys.melodyKeys(FLUTE_LOW,FLUTE_HIGH,{low:60,high:84})[0].fits,false,'nothing fits');
});

test('reading aids: unreadable text is never saved over, and a damaged part is dropped instead of spread into junk', ()=>{
  const names={noteDisplay:'letters',accidentals:true,fingering:false,rhythmMode:'off',namePlace:'above',nameScope:'all'};
  store.set('cookie:reading-aids:v1','{broken');
  aids.saveAids('syrinx','piece',names);
  assert.equal(store.get('cookie:reading-aids:v1'),'{broken');
  assert.equal(aids.parseAidsStore('[1]'),null);
  store.set('cookie:reading-aids:v1',JSON.stringify({defaults:'oops',pieces:{syrinx:names}}));
  aids.saveAids('badinerie','piece',names);
  const saved=JSON.parse(store.get('cookie:reading-aids:v1'));
  assert.deepEqual(Object.keys(saved.pieces).sort(),['badinerie','syrinx']);
  assert.deepEqual(Object.keys(saved.defaults),['piece']);
});
