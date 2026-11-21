import type {ComposerInfo} from "../../../content/music-library";

/** Chinese for the words composers.json uses; anything else shows as written. */
const ZH_WORDS:Record<string,string>={German:"德国",French:"法国",Russian:"俄国",Italian:"意大利",Belgian:"比利时",Austrian:"奥地利",English:"英国",American:"美国",Chinese:"中国",Japanese:"日本",
  Baroque:"巴洛克",Classical:"古典主义",Romantic:"浪漫主义","Classical and Romantic":"古典主义与浪漫主义","Early modern":"早期现代",Modern:"现代"};
/** "1685 to 1750 · German · Baroque", used by the timeline's composer card and the reader's. */
export function composerFacts(info:ComposerInfo|undefined,zh:boolean){
  if(!info)return "";
  const word=(value?:string)=>value?(zh?ZH_WORDS[value]??value:value):null;
  const life=info.born&&info.died?(zh?`${info.born} 至 ${info.died}`:`${info.born} to ${info.died}`):info.born?(zh?`生于 ${info.born}`:`Born ${info.born}`):null;
  return [life,word(info.nationality),word(info.era)].filter(Boolean).join(" · ");
}
