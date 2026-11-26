import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

const compile=source=>ts.transpile(source,{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022});
// transfer.ts imports historyMonths for pruneCleared after an import; a data: module cannot resolve it, and these
// tests do not cover cleared months, so it is stubbed.
const source=fs.readFileSync(new URL('../app/flute-studio/lib/transfer.ts',import.meta.url),'utf8')
  .replace(/^import \{pruneCleared\} from "\.\/historyMonths";$/m,'const pruneCleared=()=>{};')
  // The registry has no imports of its own, so it is loaded as its own data: module.
  .replace(/"\.\/settingsRegistry"/,()=>{const registry=fs.readFileSync(new URL('../app/flute-studio/lib/settingsRegistry.ts',import.meta.url),'utf8');return JSON.stringify(`data:text/javascript;base64,${Buffer.from(compile(registry)).toString('base64')}`)});

/** A localStorage for each simulated device; transfer.ts reads the global, so swap it per step. */
const makeStore=(initial={})=>{
  const map=new Map(Object.entries(initial));
  return {get length(){return map.size},key:i=>[...map.keys()][i]??null,getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>{map.set(k,String(v))},removeItem:k=>{map.delete(k)},dump:()=>Object.fromEntries(map)};
};
globalThis.localStorage=makeStore();
const {merge,collect,encode,decode,apply,describe}=await import(`data:text/javascript;base64,${Buffer.from(compile(source)).toString('base64')}`);
const withStore=(store,run)=>{globalThis.localStorage=store;return run()};

test('Scale Studio preferences take the code whole instead of combining their lists',()=>{
  const here=JSON.stringify({types:['major'],keys:['C','D'],bySignature:false});
  const arriving=JSON.stringify({types:['natural'],keys:['G'],bySignature:true});
  assert.deepEqual(JSON.parse(merge(here,arriving,'cookie:scale-book:preferences:v3')),{types:['natural'],keys:['G'],bySignature:true});
  assert.deepEqual(JSON.parse(merge(here,arriving,'cookie:long-tones:preferences:v1')),{types:['natural'],keys:['G'],bySignature:true});
});

test('music list status keeps whichever change was made last, per piece',()=>{
  const here=JSON.stringify({a:{status:'learned',at:500},b:{status:'want',at:100},c:{status:'working',at:50}});
  const arriving=JSON.stringify({a:{status:'want',at:200},b:{status:'learned',at:900},d:{status:'want',at:10}});
  const merged=JSON.parse(merge(here,arriving,'cookie:music-status:v1'));
  assert.equal(merged.a.status,'learned');   // this device changed it later
  assert.equal(merged.b.status,'learned');   // the code changed it later
  assert.equal(merged.c.status,'working');   // only here
  assert.equal(merged.d.status,'want');      // only in the code
});

test('saved scale sets combine by id, the newer copy wins, and a set from either side survives',()=>{
  const set=(id,name,savedAt,bySignature)=>({id,name,savedAt,config:{keys:['C'],bySignature}});
  const here=JSON.stringify([set('1','Monday','2026-10-01T10:00:00Z',false),set('2','Thirds','2026-10-02T10:00:00Z',false)]);
  const arriving=JSON.stringify([set('1','Monday (edited)','2026-10-03T10:00:00Z',true),set('3','Relatives','2026-10-03T11:00:00Z',true),set('2','Old thirds','2026-09-01T10:00:00Z',false)]);
  const merged=JSON.parse(merge(here,arriving,'cookie:scale-book:sets:v1'));
  const byId=Object.fromEntries(merged.map(item=>[item.id,item]));
  assert.equal(merged.length,3);
  assert.equal(byId['1'].name,'Monday (edited)');
  assert.equal(byId['1'].config.bySignature,true);   // the newer set keeps its key-signature layout
  assert.equal(byId['2'].name,'Thirds');             // this device's copy is newer
  assert.ok(byId['3']);
});

test('practice sessions from both devices are kept, in time order',()=>{
  const s=(startedAt)=>({startedAt,durationSeconds:600});
  const merged=JSON.parse(merge(JSON.stringify([s('2026-10-02T09:00:00Z'),s('2026-10-01T09:00:00Z')]),JSON.stringify([s('2026-10-03T09:00:00Z'),s('2026-10-02T09:00:00Z')]),'cookie:practice-sessions:v1'));
  assert.equal(merged.length,3);
  assert.deepEqual(merged.map(x=>x.startedAt),['2026-10-03T09:00:00Z','2026-10-02T09:00:00Z','2026-10-01T09:00:00Z']);
});

test('practice sessions: a deleted session stays deleted, and the newer note wins (Nov 26)',()=>{
  const s=(id,extra={})=>({id,startedAt:`2026-10-0${id}T09:00:00Z`,durationSeconds:600,reflection:'',...extra});
  const key='cookie:practice-sessions:v1';
  // Deleted here (a marker), still on the other device: stays deleted.
  const here=[s('2'),{id:'1',startedAt:'2026-10-01T09:00:00Z',deleted:true,editedAt:500}];
  const merged=JSON.parse(merge(JSON.stringify(here),JSON.stringify([s('2'),s('1')]),key));
  assert.ok(merged.find(x=>x.id==='1').deleted);
  // A note written here survives a copy without it; the other way round, the newer note wins.
  const noted=JSON.parse(merge(JSON.stringify([s('3',{reflection:'mine',editedAt:900})]),JSON.stringify([s('3')]),key));
  assert.equal(noted[0].reflection,'mine');
  const theirs=JSON.parse(merge(JSON.stringify([s('3',{reflection:'old',editedAt:100})]),JSON.stringify([s('3',{reflection:'new',editedAt:200})]),key));
  assert.equal(theirs[0].reflection,'new');
  // Undo after a delete is newer than the marker, so the session comes back.
  const undone=JSON.parse(merge(JSON.stringify(here),JSON.stringify([s('1',{editedAt:800})]),key));
  assert.equal(undone.find(x=>x.id==='1').deleted,undefined);
  assert.deepEqual(undone.map(x=>x.id),['2','1']);
});

test('book progress and a tick list behave as before',()=>{
  assert.deepEqual(JSON.parse(merge('{"kohler":[1,2]}','{"kohler":[2,3]}','cookie:book-progress:v1')).kohler.sort(),[1,2,3]);
  assert.deepEqual(JSON.parse(merge('[true,false,false]','[false,true,false]','cookie:practice-plan')),[false,true,false]);
});

test('saved exercises combine by id across kinds, the newer copy winning, like the old sets list',()=>{
  const item=(id,kind,name,savedAt)=>({id,kind,name,savedAt,config:{keys:['C']}});
  const here=JSON.stringify([item('1','scales','Monday','2026-10-01T10:00:00Z'),item('2','long-tones','Low notes','2026-10-02T10:00:00Z')]);
  const arriving=JSON.stringify([item('1','scales','Monday (edited)','2026-10-03T10:00:00Z'),item('3','scales','Relatives','2026-10-03T11:00:00Z')]);
  const merged=JSON.parse(merge(here,arriving,'cookie:saved-exercises:v1'));
  assert.deepEqual(merged.map(entry=>entry.id).sort(),['1','2','3']);
  assert.equal(merged.find(entry=>entry.id==='1').name,'Monday (edited)');
  assert.equal(merged.find(entry=>entry.id==='2').kind,'long-tones');
  assert.ok(describe({at:'',data:{'cookie:saved-exercises:v1':'[]'}},false).includes('Your lists and saved sets'));
});

test('what a code holds is listed in the words the studio uses, Scale Studio setup included',()=>{
  const snapshot={at:new Date().toISOString(),data:{'cookie:scale-book:preferences:v3':'{}','cookie:scale-book:tempos:v1':'{}','cookie:scale-book:sets:v1':'[]','cookie:music-status:v1':'{}','cookie:language':'"en"'}};
  const lines=describe(snapshot,false);
  assert.ok(lines.includes('Scale Studio setup and tempos'));
  assert.ok(lines.includes('Your lists and saved sets'));
  assert.ok(lines.includes('Settings'));
});

test('copy code on one device, combine on another: a full round trip',async()=>{
  const laptop=makeStore({
    'cookie:scale-book:sets:v1':JSON.stringify([{id:'a',name:'Relatives',savedAt:'2026-10-03T10:00:00Z',config:{bySignature:true,keys:['G']}}]),
    'cookie:scale-book:preferences:v3':JSON.stringify({bySignature:true,order:'fifths'}),
    'cookie:music-status:v1':JSON.stringify({kohler:{status:'working',at:2000}}),
    'cookie:reader-view:piece:v1':'{"noteDisplay":"names"}',          // stays on its own screen
    'cookie:rail-open':'true',
    'not-ours':'x',
  });
  const code=await withStore(laptop,()=>encode(collect(true)));
  assert.match(code,/^CFS1\./);
  const ipad=makeStore({
    'cookie:scale-book:sets:v1':JSON.stringify([{id:'b',name:'Thirds',savedAt:'2026-10-01T10:00:00Z',config:{keys:['C']}}]),
    'cookie:scale-book:preferences:v3':JSON.stringify({bySignature:false,order:'chromatic'}),
    'cookie:music-status:v1':JSON.stringify({kohler:{status:'learned',at:1000},flow:{status:'want',at:500}}),
    'cookie:reader-view:piece:v1':'{"noteDisplay":"off"}',
  });
  const snapshot=await decode(code);
  assert.equal(typeof snapshot,'object');
  withStore(ipad,()=>apply(snapshot));
  const result=ipad.dump();
  assert.equal(JSON.parse(result['cookie:scale-book:sets:v1']).length,2);
  assert.equal(JSON.parse(result['cookie:scale-book:preferences:v3']).bySignature,true);
  assert.equal(JSON.parse(result['cookie:music-status:v1']).kohler.status,'working');
  assert.equal(JSON.parse(result['cookie:music-status:v1']).flow.status,'want');
  assert.equal(result['cookie:reader-view:piece:v1'],'{"noteDisplay":"off"}');   // this device's view settings untouched
  assert.equal(result['cookie:rail-open'],undefined);
  assert.equal(result['not-ours'],undefined);
});

test('a pasted code with line breaks still reads, and a wrong one says so',async()=>{
  const code=await withStore(makeStore({'cookie:language':'"zh"'}),()=>encode(collect(false)));
  const wrapped=code.replace(/(.{20})/g,'$1\n');
  assert.equal(typeof await decode(wrapped),'object');
  assert.equal(await decode('hello'),'not-a-code');
  assert.equal(await decode(code.slice(0,code.length-30)),'damaged');
});

test('current markup follows drawing inclusion and survives a code round trip',async()=>{
  const drawing='cookie:piece:annotations:v2';
  withStore(makeStore({[drawing]:'{"version":2,"marks":[]}','cookie:music-status:v1':'{"p":{"status":"working","at":10}}'}),()=>{
    assert.ok(drawing in collect(true).data);
    assert.ok(!(drawing in collect(false).data));
    assert.ok(describe(collect(true),false).includes('Pencil drawings'));
  });
  const snapshot=await decode(await encode(collect(true)));
  const receiver=makeStore();withStore(receiver,()=>apply(snapshot));
  assert.equal(JSON.parse(receiver.getItem('cookie:music-status:v1')).p.status,'working');
  assert.equal(receiver.getItem(drawing),'{"version":2,"marks":[]}');
});

test('same tricky bit keeps both tempo histories and repeated imports do not inflate tallies',()=>{
  const key='cookie:tricky-bits:v1';
  const here='[{"id":"p:1-2","tempos":[60,72],"goal":100}]';
  const next='[{"id":"p:1-2","tempos":[72,80],"goal":120}]';
  const merged=merge(here,next,key);
  assert.deepEqual(JSON.parse(merged)[0].tempos,[60,72,80]);
  assert.equal(JSON.parse(merged)[0].goal,120);
  assert.equal(merge(merged,next,key),merged);
  const tallyKey='cookie:tricky-bits:tallies:v1';
  const tallies=merge('{"p":8,"q":3}','{"p":5,"r":2}',tallyKey);
  assert.deepEqual(JSON.parse(tallies),{p:8,q:3,r:2});
  assert.equal(merge(tallies,'{"p":5,"r":2}',tallyKey),tallies);
});

test('newer status removal defeats older exported status',()=>{
  const merged=JSON.parse(merge('{"p":{"status":null,"at":900}}','{"p":{"status":"working","at":100}}','cookie:music-status:v1'));
  assert.equal(merged.p.status,null);
});

test('markup merges independent marks and honors newer edits and erasures',()=>{
  const key='cookie:p:annotations:v2';
  const old=JSON.stringify({version:2,marks:[{id:'a',text:'local'},{id:'b',text:'erase me'}],sync:{a:{at:30},b:{at:10}}});
  const next=JSON.stringify({version:2,marks:[{id:'a',text:'older'},{id:'c',text:'new'}],sync:{a:{at:20},b:{at:40,deleted:true},c:{at:40}}});
  const merged=merge(old,next,key),doc=JSON.parse(merged);
  assert.deepEqual(doc.marks,[{id:'a',text:'local'},{id:'c',text:'new'}]);
  assert.equal(doc.sync.b.deleted,true);
  assert.deepEqual(JSON.parse(merge(merged,next,key)),JSON.parse(merged));
});

 test('private unlock code stays on the device and is excluded on import',async()=>{
   const store=makeStore({'cookie:private-music-code':'test-secret','cookie:music-status:v1':'{}'});
   const snapshot=withStore(store,()=>collect(true));
   assert.equal(snapshot.data['cookie:private-music-code'],undefined);
   const incoming=await decode(await encode({at:new Date().toISOString(),data:{'cookie:private-music-code':'test-secret'}}));
   assert.equal(incoming.data['cookie:private-music-code'],undefined);
 });

test('panel states, reader sizes and a running clock stay on the device; your settings travel',()=>{
  const store=makeStore({'cookie:practice-live':'{"startedAt":1}','cookie:metronome-more':'1','cookie:tricky-bits:view':'continuous','cookie:closeup-mode':'pitch','cookie:excerpt-tab:x':'b','cookie:reader-view:screen:v1':'{}',
    'cookie:language':'zh','cookie:practice-tempo-marks':'0','cookie:reader-click-subdivision':'2','cookie:reading-aids:v1':'{}','cookie:practice-pending':'[]'});
  const keys=Object.keys(withStore(store,()=>collect(false)).data).sort();
  assert.deepEqual(keys,['cookie:language','cookie:practice-pending','cookie:practice-tempo-marks','cookie:reader-click-subdivision','cookie:reading-aids:v1']);
});

test('recipe book notes: per recipe, the later edit wins and notes only on one device are kept',()=>{
  const here=JSON.stringify({soft:{text:'old',at:1},low:{text:'laptop only',at:5}});
  const arriving=JSON.stringify({soft:{text:'new',at:9},inbox:{text:'ipad only',at:3}});
  assert.deepEqual(JSON.parse(merge(here,arriving,'cookie:recipe-notes:v1')),{soft:{text:'new',at:9},low:{text:'laptop only',at:5},inbox:{text:'ipad only',at:3}});
  assert.equal(JSON.parse(merge(arriving,here,'cookie:recipe-notes:v1')).soft.text,'new');
});

test('sorting notes: the caret line, or every line a selection touches, moves out whole',async()=>{
  const {tsModule}=await import('./helpers/ts-module.mjs');
  const {takeLines,appendLines}=await import(tsModule('app/flute-studio/lib/noteLines.ts'));
  const text='one\ntwo\nthree';
  assert.deepEqual(takeLines(text,5,5),{taken:'two',rest:'one\nthree'});          // caret inside "two"
  assert.deepEqual(takeLines(text,0,0),{taken:'one',rest:'two\nthree'});          // caret at the very start
  assert.deepEqual(takeLines(text,2,6),{taken:'one\ntwo',rest:'three'});          // selection across two lines
  assert.deepEqual(takeLines(text,4,8),{taken:'two',rest:'one\nthree'});          // selection ending right after the newline
  assert.deepEqual(takeLines(text,13,13),{taken:'three',rest:'one\ntwo'});        // caret at the end
  assert.deepEqual(takeLines('\nsolo',0,0),{taken:'',rest:'solo'});
  assert.equal(appendLines('',"a"),'a');
  assert.equal(appendLines('x\n\n','a'),'x\na');
});

test('an import that runs out of room changes nothing and says so (Nov 26)',()=>{
  const store=makeStore({'cookie:a':'"old a"','cookie:b':'"old b"'});
  let writes=0;const setItem=store.setItem;
  // The second write fails, as a full device would.
  store.setItem=(k,v)=>{if(++writes===2)throw new Error('QuotaExceededError');setItem(k,v)};
  const snapshot={at:'2026-11-26T00:00:00Z',data:{'cookie:a':'"new a"','cookie:b':'"new b"','cookie:c':'"new c"'}};
  assert.throws(()=>withStore(store,()=>apply(snapshot)));
  store.setItem=setItem;
  assert.deepEqual(store.dump(),{'cookie:a':'"old a"','cookie:b':'"old b"'});
});

test('an emptied recipe note stays empty when an older copy of the note arrives (Nov 26)',()=>{
  const here=JSON.stringify({soft:{text:'',at:9}});
  const arriving=JSON.stringify({soft:{text:'air first',at:4}});
  assert.equal(JSON.parse(merge(here,arriving,'cookie:recipe-notes:v1')).soft.text,'');
  assert.equal(JSON.parse(merge(arriving,here,'cookie:recipe-notes:v1')).soft.text,'');
});

test('a removed tricky bit stays removed, unless that range was saved again later (Nov 26)',()=>{
  const key='cookie:tricky-bits:v1',bit={id:'p:1-4',pieceId:'p',from:1,to:4,label:'1–4',addedAt:5,tempos:[60]};
  const removed={id:'p:1-4',deleted:true,removedAt:9};
  for(const [a,b] of [[[removed],[bit]],[[bit],[removed]]])assert.deepEqual(JSON.parse(merge(JSON.stringify(a),JSON.stringify(b),key)),[removed]);
  const again={...bit,addedAt:12,tempos:[66]};
  assert.deepEqual(JSON.parse(merge(JSON.stringify([removed]),JSON.stringify([again]),key)),[again]);
});

test('a deleted saved exercise stays deleted when an older copy arrives (Nov 26)',()=>{
  const key='cookie:saved-exercises:v1',set={id:'set-a',kind:'scales',name:'Monday',savedAt:'2026-11-01T00:00:00Z',config:{}};
  const gone={id:'set-a',deleted:true,savedAt:'2026-11-20T00:00:00Z'};
  assert.deepEqual(JSON.parse(merge(JSON.stringify([gone]),JSON.stringify([set]),key)),[gone]);
  assert.deepEqual(JSON.parse(merge(JSON.stringify([set]),JSON.stringify([gone]),key)),[gone]);
});

test('a tricky bit taken off Done, or its goal cleared, stays that way when an older copy arrives (Nov 26)',()=>{
  const key='cookie:tricky-bits:v1';
  const here=JSON.stringify([{id:'p:1-2',pieceId:'p',addedAt:1,tempos:[60],editedAt:20}]);
  const arriving=JSON.stringify([{id:'p:1-2',pieceId:'p',addedAt:1,tempos:[66],done:10,goal:120,editedAt:10}]);
  for(const [a,b] of [[here,arriving],[arriving,here]]){
    const [bit]=JSON.parse(merge(a,b,key));
    assert.equal(bit.done,undefined);assert.equal(bit.goal,undefined);assert.deepEqual(bit.tempos,[60,66]);
  }
});
