import type {Metadata} from "next";

// The Recipe book is a client component, so its tab title lives here.
export const metadata:Metadata={title:"Recipe book | Cookie Flute Studio"};

export default function Layout({children}:{children:React.ReactNode}){return children}
