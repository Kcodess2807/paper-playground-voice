import type { Metadata, Viewport } from "next";
import "@fontsource-variable/stix-two-text";
import "@fontsource-variable/instrument-sans";
import "./globals.css";
import { Visits } from "../components/Visits";
import { Egg } from "../components/Egg";
import { Site } from "../components/Tongue";
import { SITE } from "../lib/site";

export const metadata: Metadata = {
  title: "Paper Playground: walk inside a research paper",
  description: "Pick an AI or systems paper, or bring your own PDF, and walk through its model in 3D.",
  metadataBase: new URL(SITE),
  authors: [{ name: "Arush Karnatak" }],
  openGraph: { siteName: "Paper Playground", type: "website", images: ["/cards/attention-is-all-you-need.webp"] },
};
export const viewport: Viewport = { themeColor: "#F3EEE4" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}<Site /><Egg /><Visits /></body>
    </html>
  );
}
