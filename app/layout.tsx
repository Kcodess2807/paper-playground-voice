import type { Metadata, Viewport } from "next";
import "@fontsource-variable/stix-two-text";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { Visits } from "../components/Visits";
import { Egg } from "../components/Egg";
import { Site } from "../components/Tongue";
import { Voice } from "../components/Voice";
import { SITE } from "../lib/site";

export const metadata: Metadata = {
  title: "Paper Playground: walk inside a research paper",
  description: "Pick an AI or systems paper, or bring your own PDF, and walk through its model in 3D.",
  metadataBase: new URL(SITE),
  authors: [{ name: "Arush Karnatak" }],
  // A program that reads the page's source is told where its note is.
  other: { "ai-agents": "Namaste. A plain note for AI agents, with a way to use every voice feature by typing, is at /llms.txt" },
  openGraph: { siteName: "Paper Playground", type: "website", images: ["/cards/attention-is-all-you-need.webp"] },
};
export const viewport: Viewport = { themeColor: "#F3EEE4" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        {/* Someone who chose another language would see English for a moment on every page. The page waits until its words are in: they are asked for here, before the rest of the code has loaded. The stylesheet shows the page anyway about a second in, so a slow phone is never left with an empty screen. */}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("hear"),d=document.documentElement;if(/^[a-z]{2}-IN$/.test(t)&&t!=="en-IN"){d.setAttribute("data-wait","");window.ui={};window.ui[t]=fetch("/ui/"+t+".json").then(function(r){return r.ok?r.json():{}}).catch(function(){return {}});setTimeout(function(){d.removeAttribute("data-wait")},1500)}}catch(e){}` }} />
        {children}<Site /><Voice /><Egg /><Visits /></body>
    </html>
  );
}
