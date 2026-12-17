import "server-only";
import { headers } from "next/headers";
import { getDb, type Db } from "../db";
import { ensureSchema } from "./schema";
import { getPlayerById, type Player } from "./game";
import { getPlayerId } from "./session";

export async function db(): Promise<Db> {
  const d = getDb();
  await ensureSchema(d);
  return d;
}

export async function currentPlayer(d: Db): Promise<Player | null> {
  const id = await getPlayerId();
  if (!id) return null;
  return getPlayerById(d, id);
}

export async function siteOrigin(): Promise<string> {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export function safeNext(next: unknown): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/bingo/board";
}
