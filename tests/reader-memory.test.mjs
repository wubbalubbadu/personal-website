import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// Where you left off (lib/readerActivity.ts), the studio-wide drone mode (lib/droneMode.ts) and excerpt XML loading
// (lib/excerptXml.ts).
const store=new Map(),listeners=new Map(),fired=[];
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
globalThis.window={
  dispatchEvent(event){fired.push(event.type);for(const fn of listeners.get(event.type)??[])fn(event)},
  addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn)},
  removeEventListener(type,fn){listeners.get(type)?.delete(fn)},
};
globalThis.CustomEvent??=class extends Event{constructor(type,init){super(type);this.detail=init?.detail}};
let now=100_000;const realNow=Date.now;Date.now=()=>now;

const activity=await import(tsModule('app/flute-studio/lib/readerActivity.ts'));

test('left off: newest first, one record per score', ()=>{
  store.clear();
  activity.rememberLeftOff({id:'syrinx',bar:12});now+=70_000;
  activity.rememberLeftOff({id:'badinerie',bar:3});now+=70_000;
  activity.rememberLeftOff({id:'syrinx',bar:20});
  assert.deepEqual(activity.readLeftOff().map(r=>[r.id,r.bar]),[['syrinx',20],['badinerie',3]]);
});

test('left off: the same spot within a minute is not written again, a new bar is', ()=>{
  const before=store.get(activity.LEFT_OFF_KEY);
  now+=30_000;activity.rememberLeftOff({id:'syrinx',bar:20});
  assert.equal(store.get(activity.LEFT_OFF_KEY),before);
  activity.rememberLeftOff({id:'syrinx',bar:21});
  assert.equal(activity.readLeftOff()[0].bar,21);
});

test('left off: keeps the twelve most recent and skips broken records', ()=>{
  store.clear();
  for(let i=0;i<14;i++){now+=1000;activity.rememberLeftOff({id:`piece-${i}`,page:1})}
  const list=activity.readLeftOff();
  assert.equal(list.length,12);
  assert.equal(list[0].id,'piece-13');
  store.set(activity.LEFT_OFF_KEY,JSON.stringify([{id:'a',at:1},{id:2,at:1},{id:'b'},null]));
  assert.deepEqual(activity.readLeftOff().map(r=>r.id),['a']);
  activity.announcePractising();
  assert.equal(fired.at(-1),activity.PRACTISING_EVENT);
});

const drone=await import(tsModule('app/flute-studio/lib/droneMode.ts',{stubs:{react:'export const useEffect=()=>{};export const useState=v=>[v,()=>{}];'}}));

test('drone mode: one setting, unknown values read as unset, every change is announced', ()=>{
  store.clear();
  assert.equal(drone.readDroneMode(),null);
  const heard=[];
  const stop=drone.onDroneMode(mode=>heard.push(mode));
  drone.saveDroneMode('auto');
  assert.equal(drone.readDroneMode(),'auto');
  store.set(drone.DRONE_MODE_KEY,'loud');
  assert.equal(drone.readDroneMode(),null);
  // Another tab changing it arrives as a storage event; other keys and junk values are ignored.
  window.dispatchEvent(Object.assign(new Event('storage'),{key:drone.DRONE_MODE_KEY,newValue:'tap'}));
  window.dispatchEvent(Object.assign(new Event('storage'),{key:'other',newValue:'auto'}));
  window.dispatchEvent(Object.assign(new Event('storage'),{key:drone.DRONE_MODE_KEY,newValue:'loud'}));
  stop();
  drone.saveDroneMode('tap');
  assert.deepEqual(heard,['auto','tap']);
});

test('excerpt XML: a score is fetched once for every passage cut from it; a failed fetch is tried again next time', async ()=>{
  let fetches=0,fail=true;
  globalThis.fetch=async url=>{fetches++;if(url.includes('broken')&&fail)return {ok:false};return {ok:true,text:async()=>`<score src="${url}"/>`}};
  const xml=await import(tsModule('app/flute-studio/lib/excerptXml.ts',{stubs:{
    '../components/practiceExcerpt':'export const extractMeasures=(text,from,to)=>`${text}[${from}-${to}]`;',
  }}));
  assert.equal(await xml.loadExcerptXml('/music/a.musicxml',1,4),'<score src="/music/a.musicxml"/>[1-4]');
  assert.equal(await xml.loadExcerptXml('/music/a.musicxml',9,12),'<score src="/music/a.musicxml"/>[9-12]');
  assert.equal(fetches,1);
  await assert.rejects(xml.loadExcerptXml('/music/broken.xml',1,2),/could not be loaded/);
  fail=false;
  assert.equal(await xml.loadExcerptXml('/music/broken.xml',1,2),'<score src="/music/broken.xml"/>[1-2]');
  assert.equal(fetches,3);
});

test.after(()=>{Date.now=realNow});
