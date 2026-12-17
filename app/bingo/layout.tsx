import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Santa Bingo · Friendmas 2026",
  description: "Holiday party icebreaker bingo",
};

export default function BingoLayout({ children }: { children: React.ReactNode }) {
  return children;
}
