/** Practice techniques for the close-up. Each one turns the selected notes into groups of notes on a plain
 *  grid (sixteenth = 1 unit) and writes them as MusicXML. The pitch logic is pure, so it is unit-tested
 *  without a DOM; only runsFromXml needs DOMParser. */
export type PracticeNote={step:string;alter:number;octave:number;midi:number;tupletSize?:number;beatIndex:number;/** Number of the written bar the note sits in. */measure?:number};
/** Consecutive pitched attacks. A rest ends a run, and no exercise crosses one. */
export type Run=PracticeNote[];
/** A note on the grid. `rest` writes a rest of that length instead (it keeps `n` only to know which bar it falls in). */
export type Placed={n:PracticeNote;units:number;rest?:boolean};
export type Group=Placed[];

const STEP_PC:Record<string,number>={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const glyph=(alter:number)=>alter===1?'♯':alter===-1?'♭':alter===2?'𝄪':alter===-2?'𝄫':'';
export const noteName=(n:PracticeNote,octave=true)=>`${n.step}${glyph(n.alter)}${octave?n.octave:''}`;

/** Selection XML → runs. Ties continue the previous note, grace notes are skipped, spelling and octave are kept. */
export function runsFromXml(xml:string):Run[]{
  const doc=new DOMParser().parseFromString(xml,'application/xml'),runs:Run[]=[];let run:Run=[],beatIndex=0;
  const end=()=>{if(run.length)runs.push(run);run=[]};
  doc.querySelectorAll('part > measure > note').forEach(note=>{
    if(note.querySelector('grace'))return;
    if(note.querySelector('rest')){end();return}
    const measure=Number(note.parentElement?.getAttribute('number'))||undefined;
    const p=note.querySelector('pitch');if(!p)return;
    if(note.querySelector('tie[type="stop"]'))return;
    const step=p.querySelector('step')!.textContent!,alter=Number(p.querySelector('alter')?.textContent??0),octave=Number(p.querySelector('octave')!.textContent);
    const tupletSize=Number(note.querySelector('time-modification > actual-notes')?.textContent)||undefined;
    run.push({step,alter,octave,midi:(octave+1)*12+STEP_PC[step]+alter,tupletSize,beatIndex:beatIndex++,measure});
  });
  end();return runs;
}

const place=(run:Run,units:number):Group=>run.map(n=>({n,units}));

/** Consecutive pairs in each run, divided 3:1 (longShort) or 1:3 (shortLong). A lone last note becomes a quarter. */
export function dottedGroups(runs:Run[],mode:'longShort'|'shortLong'):Group[]{
  const [a,b]=mode==='longShort'?[3,1]:[1,3];
  return runs.flatMap(run=>{const out:Group[]=[];
    for(let i=0;i<run.length;i+=2)out.push(i+1<run.length?[{n:run[i],units:a},{n:run[i+1],units:b}]:[{n:run[i],units:4}]);
    return out;});
}

/** Each adjacent pair twice (A B A B C D C D). shifted starts one note later (B C B C D E D E). A leftover note pairs with its neighbour. */
export function repeatedPairsGroups(runs:Run[],shifted:boolean):Group[]{
  return runs.flatMap(r=>{const run=shifted?r.slice(1):r,out:Group[]=[];if(run.length<2)return out;
    for(let i=0;i<run.length;i+=2){const pair=i+1<run.length?[run[i],run[i+1]]:[run[i-1],run[i]];out.push(place(pair,1),place(pair,1))}
    return out;});
}

/** Overlapping windows moving one note at a time: A B C · B C D · C D E. Runs shorter than the window are skipped. */
export function slidingGroupsGroups(runs:Run[],size:3|4):Group[]{
  return runs.flatMap(run=>Array.from({length:Math.max(0,run.length-size+1)},(_,i)=>place(run.slice(i,i+size),1)));
}

/**
 * Each run cut into groups of `size` with a short stop (one grid unit of rest) between groups: A B C · D E F · G.
 * The last group of a run may be shorter, and no stop is added after it (the run ends there anyway).
 */
export function pausedGroupsGroups(runs:Run[],size:3|4):Group[]{
  return runs.flatMap(run=>{const out:Group[]=[];
    for(let i=0;i<run.length;i+=size){const chunk=run.slice(i,i+size),group=place(chunk,1);
      if(i+size<run.length)group.push({n:chunk[chunk.length-1],units:1,rest:true});
      out.push(group)}
    return out;});
}

/**
 * Whether the selection is one even stream of notes, which is what the rhythm drills (dotted, pairs, groups) rewrite.
 * Tied notes or notes of different lengths would make a drill change what is written, so those get a reason instead.
 * Rests are allowed: they only split the notes into runs, and no drill crosses one. `perQuarter` is how many of the
 * written notes fit in a quarter, so a drill written in sixteenths can be played at the same note speed.
 */
export type PassageShape={kind:'uniform';perQuarter:number}|{kind:'tied'}|{kind:'uneven'}|{kind:'empty'};
export function passageShape(xml:string):PassageShape{
  const doc=new DOMParser().parseFromString(xml,'application/xml');let divisions=1,length:number|null=null,uneven=false;
  for(const measure of Array.from(doc.querySelectorAll('part > measure'))){
    for(const child of Array.from(measure.children)){
      if(child.tagName==='attributes'){const d=Number(child.querySelector('divisions')?.textContent);if(d>0)divisions=d;continue}
      if(child.tagName!=='note'||child.querySelector('grace')||child.querySelector('chord')||child.querySelector('rest'))continue;
      if(child.querySelector('tie, tied'))return {kind:'tied'};
      const quarters=Number(child.querySelector('duration')?.textContent)/divisions;
      if(!(quarters>0))continue;
      if(length===null)length=quarters;else if(Math.abs(quarters-length)>length*.02)uneven=true;
    }
  }
  return length===null?{kind:'empty'}:uneven?{kind:'uneven'}:{kind:'uniform',perQuarter:1/length};
}

/**
 * Dec 7 (her Gluck bar 36): a selection that is not one even stream (a held, tied note, then a run of 32nds) used to
 * get no rhythm drills at all. This finds its longest stretch of four or more untied notes of one length, so the
 * drills can work on the run inside it. Ties, rests and a change of length end a stretch; the shorter notes win a tie.
 */
export function evenStretch(xml:string):{runs:Run[];perQuarter:number}|null{
  const doc=new DOMParser().parseFromString(xml,'application/xml');let divisions=1,beatIndex=0;
  let best:{run:Run;length:number}|null=null,run:Run=[],length=0;
  const end=()=>{if(run.length>=4&&(!best||run.length>best.run.length||(run.length===best.run.length&&length<best.length)))best={run,length};run=[];length=0};
  for(const measure of Array.from(doc.querySelectorAll('part > measure'))){
    for(const child of Array.from(measure.children)){
      if(child.tagName==='attributes'){const d=Number(child.querySelector('divisions')?.textContent);if(d>0)divisions=d;continue}
      if(child.tagName!=='note'||child.querySelector('grace')||child.querySelector('chord'))continue;
      const p=child.querySelector('pitch');
      if(child.querySelector('rest')||!p||child.querySelector('tie, tied')){end();continue}
      const quarters=Number(child.querySelector('duration')?.textContent)/divisions;
      if(!(quarters>0)){end();continue}
      if(run.length&&Math.abs(quarters-length)>length*.02)end();
      const step=p.querySelector('step')!.textContent!,alter=Number(p.querySelector('alter')?.textContent??0),octave=Number(p.querySelector('octave')!.textContent);
      run.push({step,alter,octave,midi:(octave+1)*12+STEP_PC[step]+alter,beatIndex:beatIndex++,measure:Number(measure.getAttribute('number'))||undefined});length=quarters;
    }
  }
  end();
  const found=best as {run:Run;length:number}|null;
  return found?{runs:[found.run],perQuarter:1/found.length}:null;
}

/** Which of `count` attacks get a fermata: about one in seven, at least one, never two in a row, different for every seed. */
export function fermataPicks(count:number,seed:number):number[]{
  if(count<1)return [];
  let t=(seed*2654435761+1)>>>0;const rand=()=>{t=(t+0x6D2B79F5)>>>0;let x=t;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296};
  // About one note in seven: enough to stop on a few, not so many that the line keeps stalling.
  const order=Array.from({length:count},(_,i)=>i).sort(()=>rand()-.5),want=Math.max(1,Math.round(count/7)),picked:number[]=[];
  for(const i of order){if(picked.length>=want)break;if(!picked.some(j=>Math.abs(j-i)<2))picked.push(i)}
  return picked.sort((x,y)=>x-y);
}

/** Exercises show only the notes: no tempo words, expression text, metronome marks or chord symbols. */
export function stripMarks(xml:string){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  doc.querySelectorAll('direction,harmony').forEach(n=>n.remove());
  return new XMLSerializer().serializeToString(doc);
}


/** Pitch sequence of groups, for tests. */
export const pitchSequence=(groups:Group[])=>groups.flatMap(g=>g.filter(p=>!p.rest).map(p=>`${noteName(p.n)}`));

const TYPES:Record<number,[string,boolean]>={1:['16th',false],2:['eighth',false],3:['eighth',true],4:['quarter',false],6:['quarter',true],8:['half',false],12:['half',true],16:['whole',false]};
const noteXml=(p:Placed,beam='')=>{const [type,dot]=TYPES[p.units]??TYPES[4];
  if(p.rest)return `<note><rest/><duration>${p.units}</duration><type>${type}</type>${dot?'<dot/>':''}</note>`;
  return `<note><pitch><step>${p.n.step}</step>${p.n.alter?`<alter>${p.n.alter}</alter>`:''}<octave>${p.n.octave}</octave></pitch><duration>${p.units}</duration><type>${type}</type>${dot?'<dot/>':''}${beam}</note>`};
/** One beam over each group's sixteenths, so a group reads as one gesture even where it crosses a beat (auto-beaming splits it at the beat). */
function groupXml(g:Group,beamed:boolean){
  const notes=g.filter(p=>!p.rest&&p.units===1);if(!beamed||notes.length<2)return g.map(p=>noteXml(p)).join('');
  return g.map(p=>{const i=notes.indexOf(p);if(i<0)return noteXml(p);const edge=i===0?'begin':i===notes.length-1?'end':'continue';
    return noteXml(p,`<beam number="1">${edge}</beam><beam number="2">${edge}</beam>`)}).join('');
}


/** Write groups as MusicXML, one bar per written bar of the source (a group belongs to the bar its first note came from). Each bar's meter just
 *  adds up its notes and is meant to be hidden when drawn, so a practice grid never claims to be the piece's time signature. */
export function notesToMusicXML(groups:Group[],key='<key><fifths>0</fifths></key>',clef='<clef><sign>G</sign><line>2</line></clef>',beamed=false){
  const size=(g:Group)=>g.reduce((s,p)=>s+p.units,0),bars:{number:number;groups:Group[]}[]=[];
  groups.forEach((g,i)=>{const m=g[0]?.n.measure??i,last=bars[bars.length-1];
    if(last&&last.number===m)last.groups.push(g);else bars.push({number:m,groups:[g]})});
  let previous='';
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1">${bars.map((bar,i)=>{
    const units=bar.groups.reduce((s,g)=>s+size(g),0),time=units%4===0?`<time><beats>${units/4}</beats><beat-type>4</beat-type></time>`:`<time><beats>${units}</beats><beat-type>16</beat-type></time>`;
    const changed=time!==previous;previous=time;
    return `<measure number="${i+1}">${i===0?`<attributes><divisions>4</divisions>${key}${time}${clef}</attributes>`:changed?`<attributes>${time}</attributes>`:''}${bar.groups.map(g=>groupXml(g,beamed)).join('')}</measure>`}).join('')}</part></score-partwise>`;
}

type Ctx={key?:string;clef?:string};
export const dotted=(runs:Run[],mode:'longShort'|'shortLong',c:Ctx={})=>notesToMusicXML(dottedGroups(runs,mode),c.key,c.clef);
export const repeatedPairs=(runs:Run[],shifted:boolean,c:Ctx={})=>notesToMusicXML(repeatedPairsGroups(runs,shifted),c.key,c.clef);
export const pausedGroups=(runs:Run[],size:3|4,c:Ctx={})=>notesToMusicXML(pausedGroupsGroups(runs,size),c.key,c.clef,true);

/** Ways to split a group of `size` notes into two or three beats-of-feel. */
export function splitPatterns(size:number):number[][]{
  const two=(a:number)=>[a,size-a];
  if(size<5)return [];
  if(size===5)return [[3,2],[2,3]];
  if(size===6)return [[3,3],[2,2,2]];
  if(size===7)return [[4,3],[3,4]];
  const high=Math.ceil(size/2);
  return [two(high),two(size-high),...(size%3===0?[Array(size/3).fill(3)]:[])];
}

const BEAM_LEVELS:Record<string,number>={eighth:1,'16th':2,'32nd':3,'64th':4};

/** Keep the written rhythm and pitches; regroup each tuplet of `size` notes by beaming and accenting the sub-groups. */
export function splitTuplets(xml:string,size:number,pattern:number[]){
  const doc=new DOMParser().parseFromString(stripMarks(xml),'application/xml');
  const notes=Array.from(doc.querySelectorAll('part > measure > note')).filter(n=>!n.querySelector('grace'));
  let open:Element[]=[];const groups:Element[][]=[];
  notes.forEach(n=>{
    const actual=Number(n.querySelector('time-modification > actual-notes')?.textContent);
    if(!actual){open=[];return}
    open.push(n);if(open.length===actual){if(actual===size)groups.push(open);open=[]}
  });
  groups.forEach(group=>{
    group.forEach(n=>n.querySelectorAll('beam').forEach(b=>b.remove()));
    let at=0;
    pattern.forEach(count=>{
      const part=group.slice(at,at+count);at+=count;
      const pitched=part.filter(n=>!n.querySelector('rest')&&BEAM_LEVELS[n.querySelector('type')?.textContent??'']);
      if(pitched[0]){let ns=pitched[0].querySelector('notations');if(!ns){ns=doc.createElement('notations');pitched[0].append(ns)}
        const art=doc.createElement('articulations');art.append(doc.createElement('accent'));ns.append(art)}
      if(pitched.length<2)return;
      for(let level=1;level<=4;level++){
        const at=pitched.filter(n=>BEAM_LEVELS[n.querySelector('type')!.textContent!]>=level);
        if(at.length<2&&level>1)continue;
        at.forEach((n,i)=>{const beam=doc.createElement('beam');beam.setAttribute('number',String(level));beam.textContent=at.length<2?'begin':i===0?'begin':i===at.length-1?'end':'continue';
          if(at.length<2)return;n.insertBefore(beam,n.querySelector('notations,lyric'))});
      }
    });
  });
  return {xml:new XMLSerializer().serializeToString(doc),count:groups.length};
}

/** One option per distinct tuplet size found in the selection and per way to split it. */
export function splitOptions(xml:string){
  const doc=new DOMParser().parseFromString(xml,'application/xml'),sizes=new Set<number>();
  let open=0;
  doc.querySelectorAll('part > measure > note').forEach(n=>{
    if(n.querySelector('grace'))return;
    const actual=Number(n.querySelector('time-modification > actual-notes')?.textContent);
    if(!actual){open=0;return}
    open++;if(open===actual){if(actual>=5)sizes.add(actual);open=0}
  });
  return [...sizes].sort((a,b)=>a-b).flatMap(size=>splitPatterns(size).map(pattern=>({size,pattern,title:`${size} as ${pattern.join('+')}`,xml:splitTuplets(xml,size,pattern).xml})));
}

/** Positions (among attacked notes, in order) that carry a fermata, so playback can hold them. */
export function fermataAttackIndexes(xml:string):number[]{
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  const attacks=Array.from(doc.querySelectorAll('part > measure > note')).filter(n=>n.querySelector('pitch')&&!n.querySelector('grace')&&!n.querySelector('tie[type="stop"]'));
  return attacks.flatMap((n,i)=>n.querySelector('fermata')?[i]:[]);
}

export type TechniqueId='longShort'|'shortLong'|'pairs';
/**
 * The rhythm drills that suit a selection. All three work on a stretch of
 * four or more notes in a row (a rest ends a stretch), where a finger can lag
 * unnoticed; a shorter fragment has nothing to drill, so it gets none.
 * The tuplet regroupings and the scale are chosen where they are drawn: they
 * only exist when the music has tuplets or a related scale.
 */
export function techniquesFor(runs:Run[]):TechniqueId[]{
  return runs.some(run=>run.length>=4)?['longShort','shortLong','pairs']:[];
}

/**
 * Every note of the selection, in order, regrouped into tuplets of `size` (rests and the original rhythm
 * set aside): triplets of eighths or quintuplets of sixteenths, one group to a beat. A short last group is
 * filled with rests (null) so every beat is whole.
 */
export function tupletGroups(runs:Run[],size:3|5):(PracticeNote|null)[][]{
  const notes=runs.flat(),groups:(PracticeNote|null)[][]=[];
  for(let i=0;i<notes.length;i+=size){const group:(PracticeNote|null)[]=notes.slice(i,i+size);while(group.length<size)group.push(null);groups.push(group)}
  return groups;
}

/** Seeded group sizes from 2 to 5, enough to cover `count` notes: the random grouping. */
export function randomGroupSizes(count:number,seed:number){
  let t=(seed*2654435761+7)>>>0;const rand=()=>{t=(t+0x6D2B79F5)>>>0;let x=t;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296};
  const sizes:number[]=[];let covered=0;
  while(covered<count){const size=2+Math.floor(rand()*4);sizes.push(size);covered+=size}
  return sizes;
}

/** One group to a beat: 2 eighths, a triplet, 4 sixteenths or a quintuplet. */
const BEAT:Record<number,{type:string;normal:number;beams:number}>={2:{type:'eighth',normal:2,beams:1},3:{type:'eighth',normal:2,beams:1},4:{type:'16th',normal:4,beams:2},5:{type:'16th',normal:4,beams:2}};
const STEP_XML=(n:PracticeNote)=>`<pitch><step>${n.step}</step>${n.alter?`<alter>${n.alter}</alter>`:''}<octave>${n.octave}</octave></pitch>`;
const attributesXml=(beats:number,c:Ctx,divisions=60)=>`<attributes><divisions>${divisions}</divisions>${c.key??'<key><fifths>0</fifths></key>'}<time><beats>${beats}</beats><beat-type>4</beat-type></time>${c.clef??'<clef><sign>G</sign><line>2</line></clef>'}</attributes>`;

/** Every note in order, in groups of the given sizes (one group to a beat, four to a bar; the last bar only as long as it needs), as MusicXML. */
export function groupedXml(runs:Run[],sizes:number[],c:Ctx={}){
  const notes=runs.flat(),groups:(PracticeNote|null)[][]=[];let at=0;
  for(let g=0;at<notes.length;g++){const size=sizes[g%sizes.length];const group:(PracticeNote|null)[]=notes.slice(at,at+size);at+=size;while(group.length<size)group.push(null);groups.push(group)}
  const bars:string[]=[];
  for(let b=0;b<groups.length;b+=4){
    const beats=groups.slice(b,b+4);
    const body=beats.map(group=>{const size=group.length,{type,normal,beams}=BEAT[size],tuplet=size!==normal;
      // 60 divisions to a quarter divides by 2, 3, 4 and 5.
      return group.map((n,i)=>{
        const edge=i===0?'begin':i===size-1?'end':'continue';
        const beam=n?Array.from({length:beams},(_,k)=>`<beam number="${k+1}">${edge}</beam>`).join(''):'';
        const mark=!tuplet?'':i===0?'<tuplet type="start" bracket="yes" show-number="actual"/>':i===size-1?'<tuplet type="stop"/>':'';
        return `<note>${n?STEP_XML(n):'<rest/>'}<duration>${60/size}</duration><type>${type}</type>${tuplet?`<time-modification><actual-notes>${size}</actual-notes><normal-notes>${normal}</normal-notes></time-modification>`:''}${beam}${mark?`<notations>${mark}</notations>`:''}</note>`;
      }).join('');}).join('');
    bars.push(`<measure number="${bars.length+1}">${bars.length===0?attributesXml(beats.length,c):beats.length<4?`<attributes><time><beats>${beats.length}</beats><beat-type>4</beat-type></time></attributes>`:''}${body}</measure>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1">${bars.join('')}</part></score-partwise>`;
}
export const tupletsXml=(runs:Run[],size:3|5,c:Ctx={})=>groupedXml(runs,[size],c);

/** The pitches alone as running sixteenths (four to a beat, beamed, four beats to a bar; the written rhythm set aside), with fermatas on a few at random. */
export function fermataPitchesXml(runs:Run[],seed:number,c:Ctx={}){
  const notes=runs.flat(),held=new Set(fermataPicks(notes.length,seed)),bars:string[]=[];
  for(let b=0;b<notes.length;b+=16){
    const slice=notes.slice(b,b+16),beats=Math.ceil(slice.length/4);
    const body=Array.from({length:beats*4},(_,i)=>{
      const n=slice[i],edge=i%4===0?'begin':i%4===3?'end':'continue';
      if(!n)return '<note><rest/><duration>15</duration><type>16th</type></note>';
      const beam=`<beam number="1">${edge}</beam><beam number="2">${edge}</beam>`;
      return `<note>${STEP_XML(n)}<duration>15</duration><type>16th</type>${beam}${held.has(b+i)?'<notations><fermata type="upright"/></notations>':''}</note>`;
    }).join('');
    bars.push(`<measure number="${bars.length+1}">${bars.length===0?attributesXml(beats,c):beats<4?`<attributes><time><beats>${beats}</beats><beat-type>4</beat-type></time></attributes>`:''}${body}</measure>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="3.1"><part-list><score-part id="P1"><part-name/></score-part></part-list><part id="P1">${bars.join('')}</part></score-partwise>`;
}
