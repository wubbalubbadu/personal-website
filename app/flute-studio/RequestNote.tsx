"use client";
import {useCallback,useState} from "react";
import {CookieFace} from "./components/CookieFace";
import {Dialog} from "./components/Dialog";
import {useLanguage} from "./i18n/LanguageContext";
import {REQUEST_EMAIL,REQUEST_MAX,requestMailto} from "./lib/requestNote.js";
import "./request-note.css";

/** What a request can be about. The hint is the note's placeholder; the subject sorts them in the inbox. */
const KINDS=[
  {id:"music",en:"Music",zh:"乐曲",subject:"Music request",hintEn:"A piece, a composer, or a style you love.",hintZh:"一首曲子、一位作曲家，或你喜欢的风格。"},
  {id:"exercise",en:"Exercise",zh:"练习",subject:"Exercise request",hintEn:"What would you like to work on? Tonguing, low notes, a tricky interval...",hintZh:"你想练什么？吐音、低音、难跳的音程……"},
  {id:"other",en:"Other",zh:"其他",subject:"Studio request",hintEn:"Anything else that would help you practise.",hintZh:"任何能帮到你练习的想法。"},
] as const;
type KindId=typeof KINDS[number]["id"];

/**
 * Make a request (Nov 30): a line at the end of Home, and a note to Cookie. The site has no backend, so the note opens
 * in the visitor's email app, addressed and filled in. A mailto link does nothing when no email app is set up, and the
 * page can't tell, so the note can also be copied and the address is always shown. The note is kept until you leave
 * Home: closing the dialog never loses it.
 */
/** The note itself, in a dialog. Opened from the gear menu (Dec 2) and, if it comes back, from the Home line. */
export function RequestDialog({onClose}:{onClose:()=>void}){
  const zh=useLanguage().lang==="zh";
  const [kindId,setKindId]=useState<KindId>("music");
  const [note,setNote]=useState("");
  const [copied,setCopied]=useState<"yes"|"failed"|null>(null);
  const close=useCallback(()=>{setCopied(null);onClose()},[onClose]);
  const kind=KINDS.find(k=>k.id===kindId)!;
  const empty=!note.trim();
  const copy=async()=>{try{await navigator.clipboard.writeText(note.trim());setCopied("yes")}catch{setCopied("failed")}};
  const title=zh?"许个愿":"Make a request";
  return <Dialog label={title} closeLabel={zh?"关闭":"Close"} onClose={close} title={<h2 className="request-note__title"><CookieFace size={28}/>{title}</h2>}>
      <div className="view-switch view-switch--fill" role="group" aria-label={zh?"类型":"What it's about"}>
        {KINDS.map(k=><button type="button" key={k.id} aria-pressed={k.id===kindId} onClick={()=>setKindId(k.id)}>{zh?k.zh:k.en}</button>)}
      </div>
      <textarea className="note-field request-note__field" data-autofocus maxLength={REQUEST_MAX} value={note} aria-label={zh?"给 Cookie 的字条":"Your note to Cookie"}
        placeholder={zh?kind.hintZh:kind.hintEn} onChange={event=>{setNote(event.target.value);setCopied(null)}}/>
      <div className="request-note__actions">
        <button type="button" className="text-action" disabled={empty} onClick={copy}>{copied==="yes"?(zh?"已复制":"Copied"):(zh?"复制字条":"Copy note")}</button>
        <button type="button" className="action-button" disabled={empty} onClick={()=>{window.location.href=requestMailto(kind.subject,note)}}>{zh?"用邮件发送":"Send by email"}</button>
      </div>
      <p className="request-note__help" role="status">{copied==="failed"
        ?(zh?`没能复制。请选中字条手动复制，发送到 ${REQUEST_EMAIL}。`:`Couldn't copy it. Select the note to copy it yourself, then send it to ${REQUEST_EMAIL}.`)
        :(zh?`会打开你的邮件应用，由你来发送。没有打开？复制字条，发到 ${REQUEST_EMAIL}。`:`This opens your email app, so you can check it and send. If nothing opens, copy your note and email it to ${REQUEST_EMAIL}.`)}</p>
    </Dialog>;
}

/** The Home line (Nov 30). Off Home since Dec 2; kept so it can come back. */
export default function RequestNote(){
  const zh=useLanguage().lang==="zh";
  const [open,setOpen]=useState(false);
  const title=zh?"许个愿":"Make a request";
  return <>
    <section className="request-line" aria-label={title}>
      <CookieFace size={40}/>
      <p>{zh?"想看到什么曲子或练习？给 Cookie 留张字条吧。":"Is there a piece or an exercise you'd love to see here? Leave Cookie a note."}</p>
      <button type="button" className="request-line__button" onClick={()=>setOpen(true)}>{title}</button>
    </section>
    {open&&<RequestDialog onClose={()=>setOpen(false)}/>}
  </>;
}
