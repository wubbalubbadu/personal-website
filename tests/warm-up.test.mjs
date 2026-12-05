import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const {makeWarmUp,WARM_UP_RECIPES}=await import(tsModule('app/flute-studio/lib/warmUp.ts'));

test('a made warm-up follows its recipe, in order, and is the same for the same seed',()=>{
  for(const focus of Object.keys(WARM_UP_RECIPES)){
    const steps=makeWarmUp(focus,20500);
    const expected=WARM_UP_RECIPES[focus].flatMap(([kind,n])=>Array(n).fill(kind));
    assert.deepEqual(steps.map(s=>s.kind),expected,focus);
    assert.deepEqual(makeWarmUp(focus,20500),steps);
    assert.ok(steps.every(s=>s.href.startsWith('/flute-studio/')));
  }
  assert.notDeepEqual(makeWarmUp('balanced',1),makeWarmUp('balanced',2));
});

test('scales never repeat a key and minor keys use players’ names',()=>{
  for(let seed=0;seed<200;seed++){
    const keyed=makeWarmUp('technique',seed).filter(s=>s.kind==='scale'||s.kind==='arpeggio');
    const keys=keyed.map(s=>new URLSearchParams(s.href.split('?')[1]).get('key'));
    assert.equal(new Set(keys).size,keys.length);
    for(const s of keyed)if(/minor/.test(s.title))assert.doesNotMatch(s.title,/^(D♭|G♭|A♭) /,s.title);
  }
});

test('sections join into one score: renumbered bars, a title and new line per section, double bars between',async()=>{
  const {mergeSections}=await import(tsModule('app/flute-studio/lib/warmUpScore.ts'));
  const bar=n=>`<measure number="${n}"><attributes><divisions>1</divisions></attributes><note/></measure>`;
  const file=bars=>`<score-partwise><part id="P1">${bars.map(bar).join('')}</part></score-partwise>`;
  const xml=mergeSections([{label:'Long tones',xml:file([1,2,3,4,5]),bars:2},{label:'Melody',xml:file([1,2])}]);
  assert.deepEqual([...xml.matchAll(/<measure number="(\d+)"/g)].map(m=>+m[1]),[1,2,3,4]);
  assert.equal((xml.match(/new-system/g)??[]).length,1);
  assert.match(xml,/Long tones[\s\S]*Melody/);
  assert.deepEqual([...xml.matchAll(/<bar-style>([^<]+)/g)].map(m=>m[1]),['light-light','light-heavy']);
  assert.equal((xml.match(/<clef>/g)??[]).length,2);
});
