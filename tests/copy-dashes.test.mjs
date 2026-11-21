import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// The site's copy rule: no em or en dashes in words people read (English or Chinese). Nov 20 cleared the Learning
// Log's notes and the studio's translation strings; this keeps new text from bringing them back. Code comments are
// skipped (lines starting with *, // or /*). A dash that stands for something else (an empty value "—", a drawn line
// in a chart legend) lives in the widgets, which this test does not scan.
const root=fileURLToPath(new URL('..',import.meta.url));
const DASH=/[–—]/;

function files(dir){
  return fs.readdirSync(path.join(root,dir),{withFileTypes:true}).flatMap(entry=>{
    const rel=path.join(dir,entry.name);
    return entry.isDirectory()?files(rel):/\.(ts|tsx)$/.test(entry.name)?[rel]:[];
  });
}

function dashedLines(file){
  return fs.readFileSync(path.join(root,file),'utf8').split('\n')
    .map((line,i)=>({line:line.trim(),at:`${file}:${i+1}`}))
    .filter(({line})=>DASH.test(line)&&!/^(\*|\/\/|\/\*|\{\/\*)/.test(line))
    .map(({line,at})=>`${at}  ${line.slice(0,90)}`);
}

test('Learning Log notes and chapters have no em or en dashes', ()=>{
  const found=files('app/learning-log/content').flatMap(dashedLines);
  assert.deepEqual(found,[],'rewrite with a comma, colon, semicolon, brackets or a full stop');
});

test('studio translation strings have no em or en dashes', ()=>{
  assert.deepEqual(dashedLines('app/flute-studio/i18n/translations.ts'),[]);
});

test('catalog, books, composers and terms have no em or en dashes', ()=>{
  const found=['content/music-catalog.json','content/music-books.json','content/composers.json','content/music-terms.json'].flatMap(dashedLines);
  assert.deepEqual(found,[]);
});

// Nov 20: the studio in Chinese showed English piece notes and composer bios. Every note now has its Chinese twin.
test('every piece note, book note and composer bio has a Chinese version', ()=>{
  const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
  const missing=[
    ...read('content/music-catalog.json').filter(item=>item.about&&!item.zhAbout).map(item=>item.id),
    ...read('content/music-books.json').filter(book=>book.about&&!book.zhAbout).map(book=>book.id),
    ...Object.entries(read('content/composers.json')).filter(([,info])=>info.bio&&!info.zhBio).map(([name])=>name),
  ];
  assert.deepEqual(missing,[],'add zhAbout / zhBio beside the English');
});

test('portfolio projects and timeline copy have no em or en dashes', ()=>{
  assert.deepEqual(['app/lib/projects.ts','app/lib/timeline.ts'].flatMap(dashedLines),[]);
});
