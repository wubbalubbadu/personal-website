import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';

// The NY trip page's logic (Nov 20, eight days before the trip): the shared plan link, "up next", walk or subway.
const trip=await import(tsModule('app/lab/ny-trip/trip.ts'));
const at=(day,hh,mm=0)=>new Date(2026,10,day,hh,mm);

test('a shared plan link brings back the same plan, emoji and Chinese included', ()=>{
  const plan={v:2,stops:[...trip.SEED.stops,{id:'x1',day:2,time:'15:10',title:'小笼包 🥟 with Mia',note:'Pell St, 2nd floor'}]};
  const hash=trip.tripToHash(plan);
  assert.match(hash,/^#plan=[\w-]+$/,'URL safe: no +, / or =');
  assert.deepEqual(trip.tripFromHash(hash),plan);
  assert.deepEqual(trip.tripFromHash('https://example.test/lab/ny-trip'+hash),plan,'found inside a full link too');
});

test('a broken or foreign plan link is ignored, not half loaded', ()=>{
  assert.equal(trip.tripFromHash('#plan=not-base64!!'),null);
  assert.equal(trip.tripFromHash('#plan='+Buffer.from('{"v":1,"stops":[]}').toString('base64url')),null,'old version');
  assert.equal(trip.tripFromHash('#plan='+Buffer.from('{"v":2}').toString('base64url')),null,'no stops');
  assert.equal(trip.tripFromHash('#somewhere-else'),null);
});

test('a plan link with one bad stop keeps the good ones', ()=>{
  const plan={v:2,stops:[{id:'a',day:1,time:'09:00',title:'Bagels'},{id:'b',day:3,time:'10:00',title:'No such day'},{id:'c',day:2,title:'No time'},null]};
  assert.deepEqual(trip.tripFromHash(trip.tripToHash(plan)),{v:2,stops:[{id:'a',day:1,time:'09:00',title:'Bagels'}]});
});

test('trip days are Saturday Nov 28 and Sunday Nov 29, 2026', ()=>{
  assert.equal(trip.DAYS[0].date.getDay(),6);
  assert.equal(trip.DAYS[1].date.getDay(),0);
  assert.equal(trip.tripDay(at(28,23,59)),1);
  assert.equal(trip.tripDay(at(29,0,1)),2);
  assert.equal(trip.tripDay(at(27,12)),null);
  assert.equal(trip.tripDay(at(30,12)),null);
});

test('up next: the first stop before the trip, the next unfinished one during it, nothing after', ()=>{
  const stops=trip.SEED.stops;
  assert.equal(trip.upNext(stops,at(20,12)).id,'s1');
  assert.equal(trip.upNext(stops,at(28,13,0)).id,'s3','13:00 on day 1: drop bags at 13:15');
  assert.equal(trip.upNext(stops,at(28,13,15)).id,'s3','a stop at this very minute still counts');
  const done=stops.map(s=>s.id==='s3'?{...s,done:true}:s);
  assert.equal(trip.upNext(done,at(28,13,0)).id,'s4','a ticked stop is skipped');
  assert.equal(trip.upNext(stops,at(28,23,0)).id,'s8','late on day 1: tomorrow breakfast');
  assert.equal(trip.upNext(stops,at(29,17,0)),undefined,'after heading home');
  assert.equal(trip.upNext(stops,at(30,9,0)),undefined,'after the trip');
});

test('walk or subway from the hotel', ()=>{
  const from=trip.SPOT.hotel;
  const go=id=>trip.howToGo(trip.metres(from,trip.SPOT[id]));
  assert.equal(go('times').mode,'walk');
  assert.ok(go('times').minutes<=12,'Times Square is about ten minutes');
  assert.equal(go('soho').mode,'subway');
  assert.equal(go('chinatown').mode,'subway');
  assert.equal(go('moma').mode,'walk');
});

test('times read like a phone clock', ()=>{
  assert.equal(trip.niceTime('00:30'),'12:30 am');
  assert.equal(trip.niceTime('08:05'),'8:05 am');
  assert.equal(trip.niceTime('12:00'),'12:00 pm');
  assert.equal(trip.niceTime('21:30'),'9:30 pm');
});

test('the toy map puts Columbus Circle at its origin and keeps avenues upright', ()=>{
  const cc=trip.toMap(40.7681,-73.9819);
  assert.ok(Math.abs(cc.x+1.1)<1e-9&&Math.abs(cc.z+6)<1e-9);
  // 7th Ave at 34th St and at 57th St: the same avenue, so about the same x.
  const south=trip.toMap(40.7505,-73.9910),north=trip.toMap(40.7648,-73.9808);
  assert.ok(Math.abs(south.x-north.x)<0.35,'an avenue runs straight up the map');
  assert.ok(north.z<south.z,'north is up (smaller z)');
});
