import Link from "next/link";
import { redirect } from "next/navigation";
import { db, currentPlayer } from "@/lib/bingo/server";
import { JoinForm } from "@/components/bingo/JoinForm";
import { Wordmark } from "@/components/bingo/SantaHat";

export const dynamic = "force-dynamic";

export default async function Home() {
  const d = await db();
  if (await currentPlayer(d)) redirect("/bingo/board");
  return (
    <main className="pt-2">
      <Link href="/" className="text-sm text-snow/60 underline-offset-4 hover:underline">
        ← Friendmas
      </Link>
      <div className="mt-4 text-center">
        <Wordmark />
        <p className="mx-auto mt-4 max-w-xs text-[15px] leading-relaxed text-snow/80">
          Find the people who match your squares, scan their code, and race to bingo.
        </p>
      </div>
      <div className="card mt-8 p-5">
        <JoinForm />
      </div>
      <ol className="mt-8 grid grid-cols-3 gap-2 text-center text-xs text-snow/70">
        <li className="rounded-2xl bg-white/5 p-3">
          <span className="block text-lg font-semibold text-gold">1</span>Get a random board
        </li>
        <li className="rounded-2xl bg-white/5 p-3">
          <span className="block text-lg font-semibold text-gold">2</span>Scan people who match
        </li>
        <li className="rounded-2xl bg-white/5 p-3">
          <span className="block text-lg font-semibold text-gold">3</span>Race to bingo and blackout
        </li>
      </ol>
    </main>
  );
}
