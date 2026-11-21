import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// The public library's content: every piece and book carries a note, every composer card is complete, copy follows
// the studio's no-dash rule, and every score file the catalog points at exists. Added Nov 20, when the last piece
// without a note (Time Machine) got one; this keeps new uploads from quietly reopening the gap.
const read=file=>JSON.parse(fs.readFileSync(new URL(`../content/${file}`,import.meta.url),'utf8'));
const catalog=read('music-catalog.json'),composers=read('composers.json'),books=read('music-books.json');
const DASH=/[—–]/;

test('every piece and every book has a note, with no em or en dashes', ()=>{
  const missing=[...catalog,...books].filter(item=>!item.about?.trim()).map(item=>item.id);
  assert.deepEqual(missing,[],'pieces or books without an about');
  const dashed=[...catalog,...books].filter(item=>DASH.test(item.about)).map(item=>item.id);
  assert.deepEqual(dashed,[]);
});

test('every composer card has a birth year, a bio, and no dashes in it', ()=>{
  for(const [name,card] of Object.entries(composers)){
    assert.equal(Number.isInteger(card.born),true,`${name}: born`);
    if(card.died!==undefined)assert.ok(card.died>card.born,`${name}: died after born`);
    assert.ok(card.bio?.trim(),`${name}: bio`);
    assert.equal(DASH.test(card.bio),false,`${name}: dash in bio`);
  }
});

test('every score the catalog points at is on disk', ()=>{
  const missing=catalog.flatMap(item=>[item.scorePath,item.fullScorePath].filter(Boolean))
    .filter(path=>!fs.existsSync(new URL(`../public${path}`,import.meta.url)));
  assert.deepEqual(missing,[]);
});

test('every book number points at a book that exists', ()=>{
  const ids=new Set(books.map(book=>book.id));
  assert.deepEqual(catalog.filter(item=>item.book&&!ids.has(item.book.id)).map(item=>item.id),[]);
});
