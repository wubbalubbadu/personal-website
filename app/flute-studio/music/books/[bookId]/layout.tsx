import type {Metadata} from "next";
import {musicBooks} from "../../../../../content/music-library";

// A book page's tab reads the book's title (Nov 20).
export async function generateMetadata({params}:{params:Promise<{bookId:string}>}):Promise<Metadata>{
  const {bookId}=await params;
  const book=musicBooks.find(entry=>entry.id===decodeURIComponent(bookId));
  return {title:book?`${book.composer.split(" ").at(-1)} ${book.title} | Cookie Flute Studio`:"Library | Cookie Flute Studio"};
}

export default function Layout({children}:{children:React.ReactNode}){return children}
