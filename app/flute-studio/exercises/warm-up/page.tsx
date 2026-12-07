'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {ScoreViewer} from '../../components/ScoreViewer';
import {useLanguage} from '../../i18n/LanguageContext';
import {mergeSections,warmUpSections} from '../../lib/warmUpScore';
import {planKey,planQuery,readPlan,type WarmUpPlan,type WarmUpStep} from '../../lib/warmUp';
import '../exercises.css';

/**
 * My warm-up (Dec 3): the warm-up you built on the Exercises tab, as one page of music to play down. Breathing has no
 * notes, so it sits in the top bar as the first thing to do, a link into Breathing Lab. Shuffle builds another.
 */
/** The title names the warm-up by its survey answers: "Short tone and articulation warm-up". */
const AREA_TITLE:Record<string,[string,string]>={tone:['tone','音色'],technique:['technique','技巧'],melody:['melody','旋律'],articulation:['articulation','吐音']};
function warmUpTitle(plan:WarmUpPlan,zh:boolean){
  const length=({short:['Short','短'],medium:['',''],long:['Long','长']} as const)[plan.length][zh?1:0];
  const areas=plan.areas.map(area=>AREA_TITLE[area][zh?1:0]);
  const low=plan.register==='low'?(zh?'低音区':'low register'):plan.register==='high'?(zh?'高音区':'high register'):'';
  if(zh)return `${length}${areas.length?areas.join('与'):'均衡'}${low?`（${low}）`:''}热身`;
  const what=areas.length?areas.join(' and '):'balanced';
  const words=`${length?`${length} `:''}${what} warm-up${low?`, ${low}`:''}`;
  return words.charAt(0).toUpperCase()+words.slice(1);
}

export default function WarmUpPage(){
  const params=useSearchParams(),router=useRouter(),{lang}=useLanguage(),zh=lang==='zh';
  const plan=readPlan(params);
  const seed=Number(params.get('seed'))||1;
  const [built,setBuilt]=useState<{key:string;xml:string;steps:WarmUpStep[]}|null>(null);
  const [failed,setFailed]=useState(false);
  // Sections start on their own line (each scale, each piece); the reader's Line breaks switch can turn that off.
  const [lineBreaks,setLineBreaks]=useState(true);
  const key=`${planKey(plan)}-${seed}-${lang}`;
  useEffect(()=>{
    let gone=false;
    warmUpSections(plan,seed,zh).then(({steps,sections})=>{if(!gone)setBuilt({key,xml:mergeSections(sections),steps})},()=>{if(!gone)setFailed(true)});
    return()=>{gone=true};
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the plan is read fresh from the address each render; `key` names it.
  },[seed,zh,key]);
  if(failed)return <main style={{padding:'120px 24px',textAlign:'center'}}><h1>{zh?'这套热身画不出来':'Could not build this warm-up'}</h1><Link className="text-action" href="/flute-studio/exercises">{zh?'回到练习':'Back to Exercises'}</Link></main>;
  if(!built||built.key!==key)return <main/>;
  const breathing=built.steps.find(step=>step.kind==='breathing');
  return <ScoreViewer key={key} lineBreak={{value:lineBreaks,onChange:setLineBreaks}}
    config={{id:`warm-up-${key}`,hideListStatus:true,title:warmUpTitle(plan,zh),composer:'',asset:built.xml,defaultTempo:60,backHref:'/flute-studio/exercises',backLabel:zh?'练习':'Exercises'}}
    headerActions={()=><span className="warm-up-actions">
      {breathing&&<Link className="text-action" href={breathing.href}>{zh?`先呼吸：${breathing.zhTitle.replace(/^呼吸 · /,'')}`:`Breathe first: ${breathing.title.replace(/^Breathing · /,'')}`}</Link>}
      <button type="button" className="text-action" onClick={()=>router.replace(`/flute-studio/exercises/warm-up?${planQuery(plan,seed+1)}`)}>{zh?'换一套':'Shuffle'}</button>
    </span>}/>;
}
