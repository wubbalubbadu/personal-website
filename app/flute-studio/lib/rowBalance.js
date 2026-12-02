/**
 * OSMD fills each row with as many bars as fit, so the last row gets whatever is left: an eight-bar melody came out as
 * seven bars and one, the one stretched across the page (Ravel, Nov 30). A break saved in the score can't fix it, since
 * how many bars fit depends on the screen. Here each key's bars are shared evenly between the same number of rows, from
 * the widths OSMD has already measured, whenever it lays the score out. Only scores that start each key on a new line
 * (`<print new-system="yes"/>`) are touched, and a key that fits on one row stays on one. Off by default: melodies.
 */

/**
 * Where to start new rows in one key: indexes into `widths`. It uses as few rows as possible, with the widest row as
 * narrow as possible. `room` is what a row holds. A bar too wide for a row still gets one to itself.
 */
export function rowStarts(widths,room){
  const count=widths.length;
  // best[i]: the fewest rows for bars i to the end, then the narrowest widest row, then the most even split.
  const best=Array(count+1);
  best[count]={rows:0,widest:0,spread:0,next:count};
  for(let start=count-1;start>=0;start--){
    let width=0;
    for(let end=start+1;end<=count;end++){
      width+=widths[end-1];
      if(width>room&&end>start+1)break;
      const rest=best[end],option={rows:rest.rows+1,widest:Math.max(width,rest.widest),spread:rest.spread+width*width,next:end};
      const now=best[start];
      if(!now||option.rows<now.rows||option.rows===now.rows&&(option.widest<now.widest||option.widest===now.widest&&option.spread<now.spread))best[start]=option;
    }
  }
  const starts=[];
  for(let at=best[0].next;at<count;at=best[at].next)starts.push(at);
  return starts;
}

let balanceOn=false;
export function setRowBalance(on){balanceOn=on}

const patched=new WeakSet();
/** Bars this file has marked as row starts: cleared before each layout, so a new screen width starts fresh. */
const marked=new WeakSet();

export function installRowBalance(MusicSystemBuilder){
  const proto=MusicSystemBuilder?.prototype;
  if(!proto||patched.has(proto)||typeof proto.buildMusicSystems!=="function")return;
  patched.add(proto);
  const original=proto.buildMusicSystems;
  proto.buildMusicSystems=function(...args){
    if(balanceOn)markRows(this);
    return original.apply(this,args);
  };
  // Before adding a bar, OSMD keeps room after it for the next bar's key signature, even when the next bar starts its
  // own row. Changing key from five flats to two sharps took enough room to push a key's last bar off its row.
  const begin=proto.addBeginInstructions;
  if(typeof begin==="function")proto.addBeginInstructions=function(bars,rowStart,...rest){
    if(balanceOn&&!rowStart&&bars?.[0]?.parentSourceMeasure?.printNewSystemXml)return 0;
    return begin.call(this,bars,rowStart,...rest);
  };
}

function markRows(builder){
  // Every bar, not only those in this batch (`builder.measureList`): a long score is drawn a few rows at a time, and a
  // key cut off by a batch would be split again after its first rows were drawn. OSMD measures them all each time.
  const bars=builder.graphicalMusicSheet.MeasureList.filter(bar=>bar?.[0]?.parentSourceMeasure);
  for(const bar of bars){
    const source=bar[0].parentSourceMeasure;
    if(marked.has(source)){source.printNewSystemXml=false;marked.delete(source)}
  }
  const starts=bars.flatMap((bar,index)=>index&&bar[0].parentSourceMeasure.printNewSystemXml?[index]:[]);
  if(!starts.length)return;
  const {rules}=builder,page=builder.getFullPageSystemWidth();
  let fifths=0;
  [0,...starts].forEach((start,section,all)=>{
    const key=bars[start][0].parentSourceMeasure.getKeyInstruction?.(0);
    fifths=key?.Key??fifths;
    // Measured in OSMD's own layout (Nov 30), rounded up so a row planned here always fits: the clef, then just under 1
    // a sharp and .85 a flat, open every row. The meter is only in the very first bar.
    const opening=fifths?5.15+(fifths>0?fifths*.99:-fifths*.85):4.15;
    const widths=bars.slice(start,all[section+1]??bars.length).map((bar,index)=>
      Math.max(...bar.map(staff=>staff?.minimumStaffEntriesWidth??0))+rules.MeasureLeftMargin+.5+(section||index?0:4.2));
    for(const at of rowStarts(widths,page-opening-rules.MeasureLeftMargin)){
      const source=bars[start+at][0].parentSourceMeasure;
      source.printNewSystemXml=true;marked.add(source);
    }
  });
}
