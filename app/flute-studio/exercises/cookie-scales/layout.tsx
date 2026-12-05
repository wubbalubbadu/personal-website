import type {Metadata} from "next";

// The routine's page is a client component, so its tab title lives here (Nov 20). Plain since Dec 3: the routine is private.
export const metadata:Metadata={title:"Cookie Flute Studio"};

export default function Layout({children}:{children:React.ReactNode}){return children}
