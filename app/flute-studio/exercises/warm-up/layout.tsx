import type {Metadata} from "next";

// The warm-up page is a client component, so its tab title lives here.
export const metadata:Metadata={title:"My warm-up | Cookie Flute Studio"};

export default function Layout({children}:{children:React.ReactNode}){return children}
