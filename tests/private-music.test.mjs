import test from 'node:test';
import assert from 'node:assert/strict';
import {tsModule} from './helpers/ts-module.mjs';
const stubs={react:'export const useEffect=fn=>fn();export const useSyncExternalStore=(_subscribe,snapshot)=>snapshot();','./offlineMusic':'export const removePrivateOffline=()=>{};'};
const load=()=>import(tsModule('app/flute-studio/lib/privateMusic.ts',{stubs,fresh:true}));
const storage=()=>{const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
test('unlock survives a fresh module and lock forgets it',async()=>{
 globalThis.localStorage=storage();globalThis.sessionStorage=storage();
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const material=await crypto.subtle.importKey('raw',new TextEncoder().encode('test-only'),'PBKDF2',false,['deriveKey']);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt']);
 const data=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify([{item:{id:'test-private',title:'Test'},files:{}}])));
 const b64=value=>Buffer.from(value).toString('base64');
 globalThis.fetch=async()=>({ok:true,json:async()=>({version:1,iterations:210000,salt:b64(salt),iv:b64(iv),data:b64(data)})});
 const first=await load();assert.equal(await first.unlockPrivateMusic('test-only'),true);
 assert.equal(localStorage.getItem('cookie:private-music-code'),'test-only');
 const second=await load();second.usePrivateMusic();
 for(let n=0;n<100&&second.usePrivateMusic().loading;n++)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(second.usePrivateMusic().unlocked,true);
 // Cookie's own scale routine joins the private items once unlocked (Dec 3).
 assert.deepEqual(second.usePrivateMusic().items.map(item=>item.id),['cookie-scales','test-private']);
 second.lockPrivateMusic();assert.equal(localStorage.getItem('cookie:private-music-code'),null);
 assert.equal(second.usePrivateMusic().unlocked,false);
 assert.equal(await second.unlockPrivateMusic('wrong'),false);
 assert.equal(localStorage.getItem('cookie:private-music-code'),null);
});
