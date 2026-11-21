import type {Metadata} from "next";

// The page is a client component, so its tab title lives here (Nov 20; was the bare "Cookie Flute Studio").
export const metadata:Metadata={title:"Technique roadmap | Cookie Flute Studio"};

export default function Layout({children}:{children:React.ReactNode}){return children}
