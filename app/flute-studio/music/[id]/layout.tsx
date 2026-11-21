import type {Metadata} from "next";
import {fullTitle,musicLibrary} from "../../../../content/music-library";

// A piece's tab reads its own title (Nov 20; it read "Cookie Flute Studio"). Only the public catalog is looked up, so
// a private piece's title never reaches the page head; it falls back to the studio name.
export async function generateMetadata({params}:{params:Promise<{id:string}>}):Promise<Metadata>{
  const {id}=await params;
  const item=musicLibrary.find(entry=>entry.id===decodeURIComponent(id));
  return {title:item?`${fullTitle(item,false,true)} | Cookie Flute Studio`:"Cookie Flute Studio"};
}

export default function Layout({children}:{children:React.ReactNode}){return children}
