import "server-only";
import QRCode from "qrcode";
import { siteOrigin } from "./server";

/** SVG markup for a player's scan link. Generated on our server from our own URL, so it's safe to render. */
export async function playerQrSvg(token: string): Promise<string> {
  const url = `${await siteOrigin()}/bingo/s/${token}`;
  return QRCode.toString(url, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#0d2a21", light: "#ffffff" },
  });
}
