import type {Metadata} from "next";

// The Daily exercises page is a client component, so its tab title lives here.
export const metadata:Metadata={title:"Daily exercises | Cookie Flute Studio"};

export default function Layout({children}:{children:React.ReactNode}){return children}
