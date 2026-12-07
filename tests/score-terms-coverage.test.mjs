import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {tsModule} from './helpers/ts-module.mjs';

/**
 * Every word marking in a Library or melody score gets a tap-to-explain line (Dec 5: "L’istesso tempo" in Gluck
 * said nothing). When a new score adds a word the glossary lacks, add it to content/music-terms.json with zh.
 */
const {performanceTermText}=await import(tsModule('app/flute-studio/components/scoreTheory.ts'));
const root=fileURLToPath(new URL('..',import.meta.url));
const terms=JSON.parse(fs.readFileSync(path.join(root,'content/music-terms.json'),'utf8'));
const glossaryWords=new Set(Object.keys(terms).flatMap(key=>key.split(' ')));

/** Section labels that name a key (Reichert prints "F major" over each exercise): not performance words. */
const KEY_LABEL=/^[a-g](?:♭|♯|b|#)?\s+(?:major|minor)$/i;

function scoreFiles(dir){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const full=path.join(dir,entry.name);
    if(entry.isDirectory())return scoreFiles(full);
    // source.musicxml is the uncut import a book is split from; the Library never shows it.
    return /\.(musicxml|xml)$/.test(entry.name)&&entry.name!=='source.musicxml'?[full]:[];
  });
}
function markings(){
  const found=new Map();
  for(const file of [...scoreFiles(path.join(root,'public/music')),...scoreFiles(path.join(root,'public/melodies'))]){
    const xml=fs.readFileSync(file,'utf8');
    for(const [direction] of xml.matchAll(/<direction\b[\s\S]*?<\/direction>/g)){
      const text=[...direction.matchAll(/<words[^>]*>([^<]*)<\/words>/g)].map(match=>match[1].trim()).filter(Boolean).join(' ')
        .replace(/&apos;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,'&');
      if(text&&!KEY_LABEL.test(text))found.set(text,path.relative(root,file));
    }
  }
  return found;
}

test('every word marking in the Library scores has an explanation',()=>{
  const missing=[...markings()].filter(([text])=>!performanceTermText(text)).map(([text,file])=>`${text} (${file})`);
  assert.deepEqual(missing,[]);
});

test('no marking leans on a word the glossary does not know',()=>{
  const unknown=[];
  for(const [text,file] of markings()){
    const words=text.toLowerCase().replace(/[’‘]/g,"'").replace(/[(),;:!]/g,' ').split(/\s+/).filter(word=>/\p{L}/u.test(word));
    for(const word of words)if(!glossaryWords.has(word)&&!glossaryWords.has(word.replace(/\.+$/,'')))unknown.push(`${word} in "${text}" (${file})`);
  }
  assert.deepEqual(unknown,[]);
});

test('a key label is not read as a dynamic, and curly apostrophes match',()=>{
  assert.equal(performanceTermText('F major'),null);
  assert.equal(performanceTermText('f minor'),null);
  assert.match(performanceTermText('L’istesso tempo').text,/same beat speed/);
  assert.match(performanceTermText('riten.',undefined,true).text,/放慢/);
});
