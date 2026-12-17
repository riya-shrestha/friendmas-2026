import QRCode from "qrcode";
import { siteOrigin } from "@/lib/bingo/server";
import { Wordmark } from "@/components/bingo/SantaHat";

export const dynamic = "force-dynamic";

export default async function PosterPage() {
  const origin = await siteOrigin();
  const joinUrl = `${origin}/bingo`;
  const svg = await QRCode.toString(joinUrl, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0d2a21", light: "#ffffff" },
  });
  return (
    <main className="flex min-h-[85dvh] flex-col items-center justify-center text-center">
      <Wordmark />
      <p className="mt-4 text-xl text-snow/85">Scan to get your bingo board</p>
      <div
        className="mt-6 aspect-square w-full max-w-[320px] rounded-3xl bg-white p-5 [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <p className="mt-5 font-mono text-sm text-snow/60">{joinUrl.replace(/^https?:\/\//, "")}</p>
    </main>
  );
}
