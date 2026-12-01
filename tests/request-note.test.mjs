import test from "node:test";
import assert from "node:assert/strict";
import {REQUEST_EMAIL,REQUEST_MAX,requestMailto} from "../app/flute-studio/lib/requestNote.js";

test("a request note survives the trip through a mailto link",()=>{
  const note="Poulenc's Sonata & Fauré?\nAlso: 低音练习 100% + more #1";
  const url=new URL(requestMailto("Music request",`  ${note}\n`));
  assert.equal(url.protocol,"mailto:");
  assert.equal(url.pathname,REQUEST_EMAIL);
  const query=Object.fromEntries(url.search.slice(1).split("&").map(part=>part.split("=").map(decodeURIComponent)));
  assert.deepEqual(query,{subject:"Music request",body:note.replace("\n","\r\n")});
});

test("spaces are %20, never +, which email apps show as a plus sign",()=>{
  const url=requestMailto("Music request","two words");
  assert.ok(!url.includes("+"));
  assert.ok(url.includes("two%20words"));
});

test("line breaks of any kind become one CRLF",()=>{
  assert.ok(requestMailto("s","a\r\nb\rc\nd").endsWith("a%0D%0Ab%0D%0Ac%0D%0Ad"));
});

test("the length limit leaves room for a real note",()=>assert.ok(REQUEST_MAX>=500));
