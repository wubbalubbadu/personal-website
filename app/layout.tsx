import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import "./engraved.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// Geist Mono was loaded here too, but nothing read --font-geist-mono (removed Nov 20).

export const metadata: Metadata = {
  title: "Haylie Wu | Software and flute",
  description: "Projects, performances, and experiments by Haylie Wu.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} antialiased`}
      >
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark'){document.documentElement.dataset.theme=t;}document.documentElement.dataset.rail=localStorage.getItem('cookie:rail-open')==='1'?'open':'folded';}catch(e){}})();",
          }}
        />
        {children}
      </body>
    </html>
  );
}
