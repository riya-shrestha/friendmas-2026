import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

const PLAYER_COOKIE = "chrillion_player";
const WEEK = 60 * 60 * 24 * 7;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  // Fall back to a key derived from the database URL, which is already a server-only secret.
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (dbUrl) return crypto.createHash("sha256").update(`chrillion-session:${dbUrl}`).digest("base64url");
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET or DATABASE_URL must be set");
  return "dev-only-secret-not-for-production";
}

function sign(value: string): string {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

const cookieOpts = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: WEEK,
};

export async function getChrillionPlayerId(): Promise<number | null> {
  const raw = (await cookies()).get(PLAYER_COOKIE)?.value;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig || !/^\d+$/.test(id)) return null;
  return safeEqual(sig, sign(`chrillion:${id}`)) ? Number(id) : null;
}

export async function setChrillionPlayerCookie(id: number) {
  (await cookies()).set(PLAYER_COOKIE, `${id}.${sign(`chrillion:${id}`)}`, cookieOpts);
}
