import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// Small pure helpers that had no test of their own (Nov 20): tag tints, routine step names, book progress.

const {tagTone,BEGINNER_TONE}=await import(tsModule('app/flute-studio/lib/tagTone.ts',{stubs:{
  '../../../content/music-library':'export const tagKey=tag=>tag.trim().toLowerCase();',
}}));

test('tagTone: known tags keep their agreed tint, whatever the case or spacing', ()=>{
  assert.equal(tagTone('Classical'),'lilac');
  assert.equal(tagTone('  classical '),'lilac');
  assert.equal(tagTone('Exercise'),'blue');
  assert.equal(tagTone('Folk'),'sage');
  assert.equal(tagTone('K-pop'),'pink');
  assert.equal(tagTone('Pop'),'pink');
});

test('tagTone: a new tag always gets the same tint from its name, never the beginner butter by rule', ()=>{
  const tones=new Set(['lilac','pink','sage','blue','peach','teal','butter','periwinkle']);
  for(const tag of ['Baroque duet','Video game','Sight reading','Wedding']){
    const tone=tagTone(tag);
    assert.ok(tones.has(tone),`${tag} -> ${tone}`);
    assert.equal(tagTone(tag.toUpperCase()),tone,'case does not change the tint');
  }
  assert.equal(BEGINNER_TONE,'butter');
});

const {routineText}=await import(tsModule('app/flute-studio/routine-text.ts',{stubs:{
  '../../content/exercise-catalog':'export const exerciseCatalog=[{id:"scale-studio",title:"Scale Studio",zhTitle:"音阶工作室"}];',
  './practice-data':'export {};',
}}));

test('routineText: a step picked from the exercise list follows the current language', ()=>{
  const step={id:'1',text:'Scale Studio',ref:'scale-studio'};
  assert.equal(routineText(step,true),'音阶工作室');
  assert.equal(routineText(step,false),'Scale Studio');
  assert.equal(routineText({id:'2',text:'音阶工作室',ref:'scale-studio'},false),'Scale Studio','added in Chinese, read in English');
});

test('routineText: typed steps, pieces and saved sets keep their own words', ()=>{
  assert.equal(routineText({id:'3',text:'Long tones on low C'},true),'Long tones on low C');
  assert.equal(routineText({id:'4',text:'Syrinx',ref:'claude-debussy-syrinx'},true),'Syrinx');
  assert.equal(routineText({id:'5',text:'Morning set',ref:'scale-set:abc'},true),'Morning set');
});

// bookProgress writes to localStorage and tells the page; a tiny stand-in for both is enough.
const store=new Map(),events=[];
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={dispatchEvent:event=>events.push(event.type),addEventListener(){},removeEventListener(){}};
const book=await import(tsModule('app/flute-studio/lib/bookProgress.ts',{stubs:{react:'export const useSyncExternalStore=()=>null;'}}));
const saved=()=>JSON.parse(store.get('cookie:book-progress:v1'));

test('bookProgress: opening a number remembers it once and makes it the one to continue', ()=>{
  book.recordOpened('kohler-op33',3);
  book.recordOpened('kohler-op33',5);
  book.recordOpened('kohler-op33',3);
  assert.deepEqual(saved()['kohler-op33'],{last:3,opened:[3,5],done:[]});
  assert.ok(events.includes('cookie:book-progress'));
});

test('bookProgress: done toggles on and off, and books never share progress', ()=>{
  book.toggleDone('kohler-op33',5);
  assert.deepEqual(saved()['kohler-op33'].done,[5]);
  book.toggleDone('kohler-op33',5);
  assert.deepEqual(saved()['kohler-op33'].done,[]);
  book.toggleDone('reichert-op5',1);
  assert.deepEqual(saved()['reichert-op5'],{opened:[],done:[1]});
  assert.deepEqual(saved()['kohler-op33'].opened,[3,5]);
});

test('bookProgress: a broken saved value starts the book over instead of failing', ()=>{
  store.set('cookie:book-progress:v1','not json');
  book.recordOpened('kohler-op33',1);
  assert.deepEqual(saved(),{'kohler-op33':{last:1,opened:[1],done:[]}});
});

// Drone pitch for any spelling (decision 31): E♯, B♯, C♭, F♭ and double accidentals used to give NaN.
const audio=await import(tsModule('app/flute-studio/PracticeAudio.tsx',{stubs:{
  react:'export const createContext=()=>({});export const useContext=()=>null;export const useEffect=()=>{};export const useLayoutEffect=()=>{};export const useRef=v=>({current:v});export const useState=v=>[v,()=>{}];',
  'react/jsx-runtime':'export const jsx=()=>null;export const jsxs=()=>null;export const Fragment=null;',
  './lib/scoreTempo':'export const SCORE_TEMPO_KEY="";export const readTempoRatios=()=>({});export const clampTempo=v=>v;',
  './lib/audioSession':'export const MIC_CLOSED="";export const preferPlayback=()=>{};',
  './lib/pencilMode':'export const hasTouchScreen=()=>false;',
  './components/sampledDrone':'export const droneSamplesIfReady=()=>{};export const droneVoice=()=>null;export const loadDroneSamples=()=>{};',
  './lib/toolSounds':'export const getToolSounds=()=>({});export const referenceA=()=>440;export const subscribeToolSounds=()=>()=>{};',
  './components/clickSounds':'export const bookSound=()=>{};export const prepareClickSounds=()=>{};',
  './lib/toolMetronomeScheduler':'export const createToolMetronomeScheduler=()=>({});',
  './lib/metronomeSetup':'export const DEFAULT_SETUP={};export const SETUP_KEY="";export const readSetup=()=>({});',
}}));
const close=(a,b)=>Math.abs(a-b)<1e-6;

test('pitchFrequency: A4 is the reference and enharmonic spellings sound the same', ()=>{
  assert.ok(close(audio.pitchFrequency('A',4),440));
  assert.ok(close(audio.pitchFrequency('E♯',4),audio.pitchFrequency('F',4)));
  assert.ok(close(audio.pitchFrequency('F♭',4),audio.pitchFrequency('E',4)));
  assert.ok(close(audio.pitchFrequency('G𝄪',4),audio.pitchFrequency('A',4)));
  assert.ok(close(audio.pitchFrequency('B𝄫',4),audio.pitchFrequency('A',4)));
});

test('pitchFrequency: B♯ and C♭ keep the written octave (B♯3 is middle C, C♭5 is B4)', ()=>{
  assert.ok(close(audio.pitchFrequency('B♯',3),audio.pitchFrequency('C',4)));
  assert.ok(close(audio.pitchFrequency('C♭',5),audio.pitchFrequency('B',4)));
  for(const note of ['E♯','B♯','C♭','F♭','C𝄪','D𝄫','Eb','F#'])assert.ok(Number.isFinite(audio.pitchFrequency(note,4)),note);
});

// fullTitle (Nov 20): a book's numbered piece is never shown as "No. 10" alone.
const library=await import(tsModule('content/music-library.ts',{stubs:{
  './book-pieces.js':'export const orderedBookPieces=()=>[];',
  './music-catalog.json':'export default [];',
  './composers.json':'export default {};',
  './music-books.json':'export default [{id:"kohler",title:"Op. 33, Book 1",composer:"Ernesto Köhler",tags:[]}];',
  './exercise-catalog':'export const exerciseCatalog=[];',
}}));

test('fullTitle: a book number carries its book, and the surname when asked', ()=>{
  const piece={title:'No. 10',composer:'Ernesto Köhler',book:{id:'kohler',number:10}};
  assert.equal(library.fullTitle(piece,false),'Op. 33, Book 1 No. 10');
  assert.equal(library.fullTitle(piece,false,true),'Köhler Op. 33, Book 1 No. 10');
});

test('fullTitle: other pieces read as pieceTitle, Chinese name in brackets', ()=>{
  assert.equal(library.fullTitle({title:'Syrinx',composer:'Claude Debussy'},true,true),'Syrinx');
  assert.equal(library.fullTitle({title:'Greensleeves',zhTitle:'绿袖子',composer:'Traditional'},true),'Greensleeves (绿袖子)');
  assert.equal(library.fullTitle({title:'No. 3',composer:'x',book:{id:'missing',number:3}},false),'No. 3','an unknown book falls back');
});

// composerFacts (Nov 20): one facts line for the timeline's composer card and the reader's story card.
const {composerFacts}=await import(tsModule('app/flute-studio/lib/composerFacts.ts'));
test('composerFacts: dates, nationality and period, Chinese words mapped', ()=>{
  const bach={born:1685,died:1750,nationality:'German',era:'Baroque',bio:''};
  assert.equal(composerFacts(bach,false),'1685 to 1750 · German · Baroque');
  assert.equal(composerFacts(bach,true),'1685 至 1750 · 德国 · 巴洛克');
  assert.equal(composerFacts({born:1990,nationality:'Martian',bio:''},true),'生于 1990 · Martian','an unknown word shows as written');
  assert.equal(composerFacts(undefined,false),'');
});

test('bookProgress: a damaged entry keeps only whole piece numbers, so the reader and book page cannot crash', ()=>{
  assert.deepEqual(book.cleanBookEntry({last:'2',opened:'3',done:[1,1,0,2.5,4]}),{opened:[],done:[1,4]});
  assert.deepEqual(book.cleanBookEntry(null),{opened:[],done:[]});
  store.set('cookie:book-progress:v1',JSON.stringify({'kohler-op33':{opened:{},done:null},other:{last:2,opened:[2],done:[]}}));
  book.recordOpened('kohler-op33',4);
  assert.deepEqual(saved(),{'kohler-op33':{last:4,opened:[4],done:[]},other:{last:2,opened:[2],done:[]}});
});
