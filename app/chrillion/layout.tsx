import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@/components/chrillion/chrillion.css";

const newsreader = localFont({
  src: [
    { path: "./fonts/newsreader-r.woff2", style: "normal", weight: "400 500" },
    { path: "./fonts/newsreader-i.woff2", style: "italic", weight: "400 500" },
  ],
  variable: "--font-chr",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Chrillion · Friendmas 2026",
  description: "Name something. The rarer your answer, the more it scores.",
};

export const viewport: Viewport = {
  themeColor: "#03050D",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function ChrillionLayout({ children }: { children: React.ReactNode }) {
  return <div className={newsreader.variable}>{children}</div>;
}
