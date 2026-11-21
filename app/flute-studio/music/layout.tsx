import type {Metadata} from "next";

// The Library page is a client component, so its tab title lives here (Nov 20). Pieces and books set their own.
export const metadata:Metadata={title:"Library | Cookie Flute Studio"};

export default function Layout({children}:{children:React.ReactNode}){return children}
