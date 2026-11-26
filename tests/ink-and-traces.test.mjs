import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// Pencil marks that follow the music (lib/inkStrokes.ts) and long-tone traces kept for comparing (lib/pitchTraces.ts).
const ink=await import(tsModule('app/flute-studio/lib/inkStrokes.ts'));
const spots=[{event:0,x:100,y:50},{event:1,x:200,y:50},{event:2,x:300,y:60}];
const systems=[40,240];

test('anchorFor: a note within reach, else the nearest staff line, else the paper', ()=>{
  assert.deepEqual(ink.anchorFor({x:110,y:40},spots,systems),{kind:'note',event:0,dx:10,dy:-10});
  assert.deepEqual(ink.anchorFor({x:500,y:230},spots,systems),{kind:'system',system:1,dx:500,dy:-10});
  assert.deepEqual(ink.anchorFor({x:500,y:230},[],[]),{kind:'paper',dx:500,dy:230});
  assert.equal(ink.nearestSpot(spots,{x:100,y:50+ink.ANCHOR_RADIUS+1}),null,'just out of reach');
});

test('resolveAnchor: follows the note or line when the layout moves, null when it is gone', ()=>{
  const moved=[{event:0,x:120,y:80}];
  assert.deepEqual(ink.resolveAnchor({kind:'note',event:0,dx:10,dy:-10},moved,systems),{x:130,y:70});
  assert.equal(ink.resolveAnchor({kind:'note',event:9,dx:0,dy:0},moved,systems),null);
  assert.deepEqual(ink.resolveAnchor({kind:'system',system:1,dx:5,dy:-10},[],[40,300]),{x:5,y:290});
  assert.equal(ink.resolveAnchor({kind:'system',system:3,dx:5,dy:0},[],systems),null);
});

test('placeStroke: one anchor moves rigidly, two anchors stretch along x only', ()=>{
  const circle={color:'#000',width:2,anchor:{kind:'note',event:0,dx:0,dy:0},points:[{x:0,y:0},{x:10,y:10}]};
  assert.deepEqual(ink.placeStroke(circle,[{event:0,x:150,y:50}],systems),[{x:150,y:50},{x:160,y:60}]);
  const slur={color:'#000',width:2,anchor:{kind:'note',event:0,dx:0,dy:0},endAnchor:{kind:'note',event:1,dx:0,dy:0},points:[{x:0,y:0},{x:50,y:-8},{x:100,y:0}]};
  const wider=[{event:0,x:100,y:50},{event:1,x:300,y:50}];
  assert.deepEqual(ink.placeStroke(slur,wider,systems),[{x:100,y:50},{x:200,y:42},{x:300,y:50}]);
  const tick={...slur,points:[{x:0,y:0},{x:0.5,y:10}]};
  assert.deepEqual(ink.placeStroke(tick,wider,systems),[{x:100,y:50},{x:100.5,y:60}],'no horizontal reach: no stretch');
  assert.equal(ink.placeStroke({...circle,anchor:{kind:'note',event:7,dx:0,dy:0}},spots,systems),null);
});

const store=new Map();
globalThis.localStorage={getItem:key=>store.has(key)?store.get(key):null,setItem:(key,value)=>store.set(key,String(value)),removeItem:key=>store.delete(key)};
const traces=await import(tsModule('app/flute-studio/lib/pitchTraces.ts'));
const trace=(id,at,wobble)=>({id,at,ms:4000,step:100,c:[0],wobble,center:0});

test('trimTraces: five per note, the steadiest always kept, the rest the newest, oldest first', ()=>{
  const list=[trace('a',1,3),trace('b',2,9),trace('c',3,9),trace('d',4,9),trace('e',5,9),trace('f',6,9),trace('g',7,9)];
  assert.deepEqual(traces.trimTraces(list).map(t=>t.id),['a','d','e','f','g']);
  assert.deepEqual(traces.trimTraces([trace('y',9,1),trace('x',1,1)]).map(t=>t.id),['x','y']);
});

test('pickTrace: last or steadiest, never the note just played', ()=>{
  const list=[trace('a',1,3),trace('b',5,7),trace('now',9,1)];
  assert.equal(traces.pickTrace(list,'last','now').id,'b');
  assert.equal(traces.pickTrace(list,'best','now').id,'a');
  assert.equal(traces.pickTrace(list,'off','now'),undefined);
  assert.equal(traces.pickTrace([trace('now',9,1)],'last','now'),undefined);
});

test('compareLine: about the same within 2 cents; best mode celebrates a new steadiest', ()=>{
  assert.equal(traces.compareLine(6,trace('a',1,5),'last'),'About as steady as last time: wobble 6 cents');
  assert.equal(traces.compareLine(2,trace('a',1,8),'last'),'Steadier than last time: wobble 2 cents, was 8');
  assert.equal(traces.compareLine(12,trace('a',1,4),'last'),'Less steady than last time: wobble 12 cents, was 4');
  assert.equal(traces.compareLine(1,trace('a',1,3),'best'),'Your steadiest yet: wobble 1 cent, best before was 3');
  assert.equal(traces.compareLine(5,trace('a',1,3),'best',true),'最稳的那次摆动 3 音分，这次 5');
});

test('saveTrace and removeTraces: replaced by id, trimmed, empty notes dropped', ()=>{
  store.clear();
  traces.saveTrace(72,trace('a',1,4));
  traces.saveTrace(72,{...trace('a',1,4),wobble:2});
  assert.equal(traces.readTraces(72).length,1);
  assert.equal(traces.readTraces(72)[0].wobble,2);
  traces.saveTrace(74,trace('b',2,4));
  traces.removeTraces(['a']);
  assert.deepEqual(Object.keys(traces.readAllTraces()),['74']);
  store.set(traces.PITCH_TRACES_KEY,'[]');
  assert.deepEqual(traces.readAllTraces(),{});
});

test('parseTraces: damaged notes and traces are dropped, so saving a take or Clear never throws', ()=>{
  const good=trace('a',1,3);
  assert.deepEqual(traces.parseTraces(JSON.stringify({72:[good,null,{id:'b'}],74:'oops',76:[{...good,c:['x']}]})),{72:[good]});
  assert.deepEqual(traces.parseTraces('not json'),{});
  assert.deepEqual(traces.parseTraces('[1]'),{});
});
