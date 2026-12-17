import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { db, currentPlayer, siteOrigin } from "@/lib/bingo/server";
import { hostEmail } from "@/lib/bingo/session";
import { getGame } from "@/lib/bingo/game";
import { Nav } from "@/components/bingo/Nav";
import { SantaHat } from "@/components/bingo/SantaHat";
import { WakeLock } from "@/components/bingo/WakeLock";

export const dynamic = "force-dynamic";

export default async function CodePage() {
  const d = await db();
  const me = await currentPlayer(d);
  if (!me) redirect("/bingo");

  const game = await getGame(d);
  const url = `${await siteOrigin()}/bingo/s/${me.qr_token}`;
  // Generated on our own server from our own URL, so it's safe to render as markup.
  const svg = await QRCode.toString(url, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0d2a21", light: "#ffffff" },
  });

  return (
    <main>
      <Nav active="/bingo/code" showHost={me.email === hostEmail()} />
      <WakeLock />
      <div className="card relative overflow-hidden px-6 pb-7 pt-9 text-center">
        <div className="absolute inset-x-0 top-0 h-3 bg-santa" />
        <SantaHat className="mx-auto -mt-2 h-10 w-10" />
        <p className="mt-2 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Hello, my name is</p>
        <p className="mt-1 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight text-pine">{me.name}</p>
        <div
          className="mx-auto mt-6 aspect-square w-full max-w-[260px] rounded-2xl bg-white p-3 ring-1 ring-black/5 [&>svg]:h-full [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.2em] text-muted">Or type this code</p>
        <p className="mt-1 font-mono text-4xl font-bold tracking-[0.3em] text-santa">{me.short_code}</p>
      </div>
      <p className="mt-4 text-center text-sm leading-relaxed text-snow/70">
        Match someone&apos;s square? Let them scan this with their phone camera.
        <br />
        You can fill up to {game.max_per_person} square{game.max_per_person === 1 ? "" : "s"} on each person&apos;s board.
      </p>
    </main>
  );
}
