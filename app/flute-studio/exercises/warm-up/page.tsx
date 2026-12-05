'use client';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useRouter,useSearchParams} from 'next/navigation';
import {ScoreViewer} from '../../components/ScoreViewer';
import {useLanguage} from '../../i18n/LanguageContext';
import {mergeSections,warmUpSections} from '../../lib/warmUpScore';
import type {WarmUpFocus,WarmUpStep} from '../../lib/warmUp';
import '../exercises.css';

/**
 * My warm-up (Dec 3): the warm-up you built on the Exercises tab, as one page of music to play down. Breathing has no
 * notes, so it sits in the top bar as the first thing to do, a link into Breathing Lab. Shuffle builds another.
 */
const FOCUSES:WarmUpFocus[]=['balanced','tone','technique'];
const TITLE:Record<WarmUpFocus,[string,string]>={balanced:['Balanced warm-up','均衡热身'],tone:['Tone and melody warm-up','音色与旋律热身'],technique:['Technique warm-up','技巧热身']};

export default function WarmUpPage(){
  const params=useSearchParams(),router=useRouter(),{lang}=useLanguage(),zh=lang==='zh';
  const focus=FOCUSES.find(f=>f===params.get('focus'))??'balanced';
  const seed=Number(params.get('seed'))||1;
  const [built,setBuilt]=useState<{key:string;xml:string;steps:WarmUpStep[]}|null>(null);
  const [failed,setFailed]=useState(false);
  // Sections start on their own line (each scale, each piece); the reader's Line breaks switch can turn that off.
  const [lineBreaks,setLineBreaks]=useState(true);
  const key=`${focus}-${seed}-${lang}`;
  useEffect(()=>{
    let gone=false;
    warmUpSections(focus,seed,zh).then(({steps,sections})=>{if(!gone)setBuilt({key,xml:mergeSections(sections),steps})},()=>{if(!gone)setFailed(true)});
    return()=>{gone=true};
  },[focus,seed,zh,key]);
  if(failed)return <main style={{padding:'120px 24px',textAlign:'center'}}><h1>{zh?'这套热身画不出来':'Could not build this warm-up'}</h1><Link className="text-action" href="/flute-studio/exercises">{zh?'回到练习':'Back to Exercises'}</Link></main>;
  if(!built||built.key!==key)return <main/>;
  const breathing=built.steps.find(step=>step.kind==='breathing');
  return <ScoreViewer key={key} lineBreak={{value:lineBreaks,onChange:setLineBreaks}}
    config={{id:`warm-up-${key}`,hideListStatus:true,title:TITLE[focus][zh?1:0],composer:'',asset:built.xml,defaultTempo:60,backHref:'/flute-studio/exercises',backLabel:zh?'练习':'Exercises'}}
    headerActions={()=><span className="warm-up-actions">
      {breathing&&<Link className="text-action" href={breathing.href}>{zh?`先呼吸：${breathing.zhTitle.replace(/^呼吸 · /,'')}`:`Breathe first: ${breathing.title.replace(/^Breathing · /,'')}`}</Link>}
      <button type="button" className="text-action" onClick={()=>router.replace(`/flute-studio/exercises/warm-up?focus=${focus}&seed=${seed+1}`)}>{zh?'换一套':'Shuffle'}</button>
    </span>}/>;
}
