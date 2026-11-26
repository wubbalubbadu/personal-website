"use client";

import {createContext,useContext,useEffect,useLayoutEffect,useMemo,useState} from "react";
import {translations,type Lang} from "./translations";

const storageKey="cookie:language";

type LanguageContextValue={lang:Lang;setLang:(lang:Lang)=>void;t:typeof translations["en"]};

const LanguageContext=createContext<LanguageContextValue|null>(null);

export function LanguageProvider({children}:{children:React.ReactNode}){
  const [lang,setLangState]=useState<Lang>("en");

  // useLayoutEffect, not useEffect: this runs before the browser paints, so
  // the English default never actually reaches the screen when the real
  // language is Chinese. With a plain useEffect it did — the page was
  // visible and clickable for a moment showing "en" text, then every
  // language-dependent button (e.g. "Customize" vs "自定义") resized once
  // this corrected the language, which could shift a neighboring button
  // (like View settings) right under a click that was already in flight,
  // opening the wrong popover.
  useLayoutEffect(()=>{
    // Storage can be blocked outright (Safari with all cookies blocked); then the device language decides.
    let saved:string|null=null;
    try{saved=localStorage.getItem(storageKey)}catch{/* blocked */}
    // Restore language before paint so controls do not move under a click.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(saved==="en"||saved==="zh"){setLangState(saved);return}
    if(navigator.language?.toLowerCase().startsWith("zh"))setLangState("zh");
  },[]);

  function setLang(next:Lang){
    setLangState(next);
    try{localStorage.setItem(storageKey,next)}catch{/* Storage full or disabled: the language still switches for this visit. */}
    // The new language travels with the event: when the save fails (a full device), reading storage back here
    // would switch straight back to the old one (Nov 26).
    window.dispatchEvent(new CustomEvent<Lang>("cookie:language-updated",{detail:next}));
  }

  useEffect(()=>{
    const sync=(event:Event)=>{
      const sent=(event as CustomEvent<unknown>).detail;
      let saved:string|null=null;
      try{saved=localStorage.getItem(storageKey)}catch{/* Storage disabled. */}
      const next=sent==="en"||sent==="zh"?sent:saved;
      if(next==="en"||next==="zh")setLangState(next);
    };
    window.addEventListener("cookie:language-updated",sync);
    window.addEventListener("storage",sync);
    return()=>{
      window.removeEventListener("cookie:language-updated",sync);
      window.removeEventListener("storage",sync);
    };
  },[]);

  // <html lang> follows the setting, so VoiceOver reads Chinese with a Chinese voice (decision 23).
  // Back to English when the studio unmounts: the rest of the site is English only.
  useEffect(()=>{
    document.documentElement.lang=lang==="zh"?"zh-CN":"en";
    return()=>{document.documentElement.lang="en"};
  },[lang]);

  const value=useMemo(()=>({lang,setLang,t:translations[lang]}),[lang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(){
  const context=useContext(LanguageContext);
  if(!context)throw new Error("useLanguage must be used within a LanguageProvider");
  return context;
}
