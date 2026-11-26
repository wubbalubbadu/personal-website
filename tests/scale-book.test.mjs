import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const transpile=source=>ts.transpile(source,{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022});
const patternsSource=fs.readFileSync(new URL('../app/flute-studio/components/notePatterns.ts',import.meta.url),'utf8');
const patternsUrl=`data:text/javascript;base64,${Buffer.from(transpile(patternsSource)).toString('base64')}`;
const source=fs.readFileSync(new URL('../app/flute-studio/exercises/scales/scale-score.ts',import.meta.url),'utf8');
const compiled=transpile(source).replace('../../components/notePatterns',patternsUrl);
const {majorKeys,ranges,scaleTypes,keyForType,scaleNotes,scaleMusicXML,scaleBookMusicXML}=await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('other scale types use their own intervals and modal signatures',()=>{
  const c=majorKeys.find(key=>key.id==='C');
  const db=majorKeys.find(key=>key.id==='Db');
  const notes=type=>scaleNotes(c,'one',type).slice(0,scaleTypes.find(entry=>entry.id===type).intervals.length).map(note=>note.midi-60);
  assert.deepEqual(notes('dorian'),[0,2,3,5,7,9,10]);
  assert.deepEqual(notes('lydian'),[0,2,4,6,7,9,11]);
  assert.deepEqual(notes('mixolydian'),[0,2,4,5,7,9,10]);
  assert.deepEqual(notes('majorPentatonic'),[0,2,4,7,9]);
  assert.deepEqual(notes('minorPentatonic'),[0,3,5,7,10]);
  assert.equal(keyForType(c,scaleTypes.find(type=>type.id==='dorian')).fifths,-2);
  assert.equal(keyForType(c,scaleTypes.find(type=>type.id==='lydian')).fifths,1);
  assert.equal(keyForType(db,scaleTypes.find(type=>type.id==='dorian')).fifths,-7);
  for(const type of scaleTypes.slice(8))for(const key of majorKeys){
    const signature=keyForType(key,type).fifths;
    assert.ok(signature>=-7&&signature<=7,`${key.id} ${type.id} signature`);
    const pitches=scaleNotes(key,'one',type.id).map(note=>note.midi);
    assert.ok(pitches.every(pitch=>pitch>=60+key.pc&&pitch<=72+key.pc),`${key.id} ${type.id} range`);
  }
  assert.deepEqual(scaleNotes(c,'one','majorPentatonic','arpeggio').slice(0,3).map(note=>note.midi-60),[0,4,7]);
  assert.deepEqual(scaleNotes(c,'one','minorPentatonic','arpeggio').slice(0,3).map(note=>note.midi-60),[0,3,7]);
});

test('line layout changes breaks without changing the notes or repeating clefs',()=>{
  const blocks=majorKeys.map(key=>({key,type:'major',form:'scale',label:key.label}));
  const continuous=scaleBookMusicXML(blocks,'full');
  const separate=scaleBookMusicXML(blocks,'full',true);
  assert.equal((continuous.match(/new-system/g)||[]).length,0);
  assert.equal((separate.match(/new-system/g)||[]).length,12);
  assert.equal((separate.match(/<clef>/g)||[]).length,1);
  assert.deepEqual([...continuous.matchAll(/<note>[\s\S]*?<\/note>/g)].map(m=>m[0]),[...separate.matchAll(/<note>[\s\S]*?<\/note>/g)].map(m=>m[0]));
  assert.equal((separate.match(/<repeat direction="backward"/g)||[]).length,12);
});

test('all 48 scales stay in range and loop by step without doubling the tonic',()=>{
  for(const key of majorKeys)for(const range of ranges.filter(range=>range.id!=='custom')){
    const notes=scaleNotes(key,range.id),pitches=notes.map(n=>n.midi);
    const bottom=range.id==='full'?59:range.id==='standard'?60:60+key.pc;
    const top=range.id==='full'?98:range.id==='standard'?96:60+key.pc+(range.id==='one'?12:24);
    assert.equal(pitches[0],60+key.pc);
    assert.ok(pitches.every(n=>n>=bottom&&n<=top),`${key.id} ${range.id}`);
    const steps=pitches.map((n,i)=>Math.abs(n-pitches[(i+1)%pitches.length]));
    assert.ok(steps.every(n=>n===1||n===2),'repeat joins without a jump or repeated note');
    assert.ok(pitches.includes(top)||pitches.includes(top-1),'reaches highest scale note');
    assert.ok(pitches.includes(bottom)||pitches.includes(bottom+1),'reaches lowest scale note');
    if(range.id==='one')assert.equal(notes.length,14);
    if(range.id==='two')assert.equal(notes.length,28);
  }
});

test('flat and sharp keys use diatonic spelling, including C-flat',()=>{
  const gb=scaleNotes(majorKeys.find(k=>k.id==='Gb'),'one');
  assert.deepEqual(gb.slice(0,7).map(n=>`${n.step}:${n.alter}`),['G:-1','A:-1','B:-1','C:-1','D:-1','E:-1','F:0']);
  const b=scaleNotes(majorKeys.find(k=>k.id==='B'),'one');
  assert.deepEqual(b.slice(0,7).map(n=>`${n.step}:${n.alter}`),['B:0','C:1','D:1','E:0','F:1','G:1','A:1']);
});

test('a custom range overrides tonic start and contains the held ending',()=>{
  const c=majorKeys.find(key=>key.id==='C');
  for(const span of [{low:72,high:79},{low:62,high:69},{low:69,high:62}]){
    const pitches=scaleNotes(c,'custom','major','scale','hold','tonic',span).map(note=>note.midi);
    const low=Math.min(span.low,span.high),high=Math.max(span.low,span.high);
    assert.equal(pitches[0],low);
    assert.equal(pitches.at(-1),low);
    assert.ok(pitches.every(pitch=>pitch>=low&&pitch<=high));
  }
});

test('notation is sixteenths with balanced beams, hidden internal bars and one ending repeat',()=>{
  for(const key of majorKeys)for(const range of ranges){
    const xml=scaleMusicXML(key,range.id);
    assert.equal((xml.match(/<note>/g)||[]).length,scaleNotes(key,range.id).length);
    assert.equal((xml.match(/<repeat direction="backward"/g)||[]).length,1);
    assert.equal((xml.match(/>begin<\/beam>/g)||[]).length,(xml.match(/>end<\/beam>/g)||[]).length);
    assert.ok(xml.includes('<time print-object="no">'));
    assert.ok(!xml.includes('<slur'));
    assert.ok(!xml.includes('<rest'));
    const barStyles=[...xml.matchAll(/<bar-style>(.*?)<\/bar-style>/g)].map(m=>m[1]);
    assert.ok(barStyles.slice(0,-1).every(s=>s==='none'));
    assert.equal(barStyles.at(-1),'light-heavy');
  }
});

test('routine and studio share scale tracking identities and range fallback',async()=>{
  const scoreUrl='data:text/javascript;base64,'+Buffer.from(compiled).toString('base64');
  const tracking=transpile(fs.readFileSync('app/flute-studio/exercises/scales/scale-tracking.ts','utf8')).replace('./scale-score',scoreUrl);
  const {scaleTrackingId,scaleTrackedTempo}=await import('data:text/javascript;base64,'+Buffer.from(tracking).toString('base64'));
  const block={type:'major',form:'scale',key:majorKeys[0]};
  const span={low:59,high:98};
  const id=scaleTrackingId(block,'full',span,1);
  assert.equal(id,'scale-book:major:scale:C:full');
  assert.equal(scaleTrackedTempo(block,'one',span,1,{[id]:88}),88);
  assert.equal(scaleTrackedTempo(block,'full',span,1,{'scale-book:major:scale:C:one':120}),60);
  assert.notEqual(scaleTrackingId(block,'full',span,3),id);
  assert.notEqual(scaleTrackingId({...block,type:'natural'},'full',span,1),id);
  assert.notEqual(scaleTrackingId({...block,form:'thirds'},'full',span,1),id);
});

const name=n=>`${n.step}${n.alter===1?'#':n.alter===-1?'b':n.alter===2?'x':n.alter===-2?'bb':''}${n.octave}`;
const keyOf=id=>majorKeys.find(key=>key.id===id);

test('turns: 1 2 3 2 and 1 2 1 3 step through the scale and mirror on the way down',()=>{
  const turn=scaleNotes(keyOf('C'),'one','major','scale','none','tonic',undefined,'turn').map(name);
  assert.deepEqual(turn.slice(0,8),['C4','D4','E4','D4','D4','E4','F4','E4']);
  assert.deepEqual(turn.slice(20,28),['A4','B4','C5','B4','C5','B4','A4','B4']);
  const neighbor=scaleNotes(keyOf('C'),'one','major','scale','none','tonic',undefined,'neighbor').map(name);
  assert.deepEqual(neighbor.slice(0,8),['C4','D4','C4','E4','D4','E4','D4','F4']);
});

test('on an arpeggio, the 1 2 3 2 turn is the piano exam broken chord',()=>{
  const broken=scaleNotes(keyOf('C'),'one','major','arpeggio','hold','tonic',undefined,'turn').map(name);
  assert.deepEqual(broken.slice(0,12),['C4','E4','G4','E4','E4','G4','C5','G4','G4','C5','E5','C5']);
  assert.equal(broken.at(-1),'C4');
});

test('dominant and diminished sevenths of the key, spelled in thirds',()=>{
  const dom=scaleNotes(keyOf('C'),'one','major','dominantSeventh','hold').map(name);
  assert.deepEqual(dom,['G4','B4','D5','F5','G5','F5','D5','B4','G4']);
  const dim=scaleNotes(keyOf('C'),'one','harmonic','diminishedSeventh','none').map(name);
  assert.deepEqual(dim,['B4','D5','F5','Ab5','B5','Ab5','F5','D5']);
  // F♯ major's dominant is C♯7 with E♯; B♭ minor's leading-tone seventh is A C E♭ G♭.
  assert.deepEqual(scaleNotes(keyOf('Gb'),'one','major','dominantSeventh').slice(0,4).map(name),['Db5','F5','Ab5','Cb6']);
  assert.deepEqual(scaleNotes(keyOf('Bb'),'one','natural','diminishedSeventh').slice(0,4).map(name),['A5','C6','Eb6','Gb6']);
  // Two octaves never pass the flute's top.
  for(const key of majorKeys)for(const form of ['dominantSeventh','diminishedSeventh'])
    assert.ok(scaleNotes(key,'two','major',form).every(n=>n.midi<=98),`${key.id} ${form}`);
});

test('rhythms rotate across the book like articulations',()=>{
  const blocks=['C','G','D'].map(id=>({key:keyOf(id),type:'major',form:'scale',label:id}));
  const xml=scaleBookMusicXML(blocks,'one',false,undefined,['even','triplet']);
  const parts=xml.split('<words font-weight="bold">').slice(1);
  assert.equal(parts.length,3);
  assert.ok(!parts[0].includes('<actual-notes>3</actual-notes>'));
  assert.ok(parts[1].includes('<actual-notes>3</actual-notes>'));
  assert.ok(!parts[2].includes('<actual-notes>3</actual-notes>'));
});

test('melodic minor never goes below low B in the full range (decision 32)',()=>{
  for(const id of ['C','D']){
    const key=majorKeys.find(entry=>entry.id===id);
    const notes=scaleNotes(key,'full','melodic');
    assert.ok(notes.length>0);
    assert.ok(Math.min(...notes.map(note=>note.midi))>=59,`${id} melodic minor reached ${Math.min(...notes.map(note=>note.midi))}`);
    assert.ok(Math.max(...notes.map(note=>note.midi))<=98);
  }
});

test('a narrow custom range that leaves out the tonic keeps every note inside it (decision 33)',()=>{
  const out=[];
  for(const [a,b] of [[59,64],[62,63],[70,77],[86,95]])for(const key of majorKeys)for(const type of scaleTypes){
    if(type.id==='melodic')continue;
    // A span with no note of the scale in it at all (D♭ augmented over D4 to E♭4) gives an empty run, so nothing to check.
    for(const ending of ['none','hold'])for(const n of scaleNotes(key,'custom',type.id,'scale',ending,'tonic',{low:a,high:b}))if(n.midi<a||n.midi>b)out.push(`${key.id} ${type.id} ${a}-${b} ${ending}: ${name(n)}`);
  }
  assert.deepEqual(out,[]);
  // G♭ major over B3 to E4: opens on the top note it can reach (E♭4), comes down, and climbs back without F4.
  const gb=majorKeys.find(k=>k.id==='Gb');
  assert.deepEqual(scaleNotes(gb,'custom','major','scale','none','tonic',{low:59,high:64}).map(n=>n.midi),[63,61,59,61]);
});

test('a custom range holding no note of the scale gives no notes, in every form (decision 33)',()=>{
  const c=majorKeys[0],span={low:61,high:61};
  for(const form of ['scale','arpeggio','thirds','dominantSeventh'])for(const ending of ['none','hold'])for(const start of ['tonic','lowest'])
    assert.deepEqual(scaleNotes(c,'custom','major',form,ending,start,span),[],`${form} ${ending} ${start}`);
  const db=majorKeys.find(k=>k.id==='Db');
  assert.deepEqual(scaleNotes(db,'custom','major','scale','hold','tonic',span).map(n=>n.midi),[61,61],'D♭ major still has its one note');
});

test('one and two octaves never reach above the flute\'s top D, whatever the key, type or interval form',()=>{
  const forms=['thirds','fourths','fifths','sixths','sevenths','octaves','arpeggio'];
  for(const key of majorKeys)for(const type of scaleTypes)for(const form of forms)for(const range of ['one','two']){
    const groups=form==='arpeggio'?[1,3,4]:[1];
    for(const g of groups){
      const top=Math.max(...scaleNotes(key,range,type.id,form,'none','tonic',undefined,g).map(n=>n.midi));
      assert.ok(top<=98,`${key.label} ${type.id} ${form} ${range} groups ${g} reaches ${top}`);
    }
  }
  // Still reaches past the span where the flute allows: thirds in C, two octaves, go above C6.
  assert.ok(Math.max(...scaleNotes(majorKeys[0],'two','major','thirds').map(n=>n.midi))>84);
});
