import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

const PLAYER_COOKIE = "bingo_player";
const HOST_COOKIE = "bingo_host";
const WEEK = 60 * 60 * 24 * 7;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  // Fall back to a key derived from the database URL, which is already a server-only secret.
  const dbUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (dbUrl) return crypto.createHash("sha256").update(`santa-bingo-session:${dbUrl}`).digest("base64url");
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

export async function getPlayerId(): Promise<number | null> {
  const raw = (await cookies()).get(PLAYER_COOKIE)?.value;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig || !/^\d+$/.test(id)) return null;
  return safeEqual(sig, sign(`player:${id}`)) ? Number(id) : null;
}

export async function setPlayerCookie(id: number) {
  (await cookies()).set(PLAYER_COOKIE, `${id}.${sign(`player:${id}`)}`, cookieOpts);
}

export async function clearPlayerCookie() {
  (await cookies()).delete(PLAYER_COOKIE);
}

function hostPasscode(): string | null {
  const p = process.env.HOST_PASSCODE;
  return p && p.length >= 6 ? p : null;
}

export function hostEmail(): string {
  return (process.env.HOST_EMAIL || "riya.emrys@gmail.com").toLowerCase();
}

export function checkHostPasscode(attempt: string): boolean {
  const p = hostPasscode();
  if (!p) return false;
  return safeEqual(sign(`pass:${attempt.trim()}`), sign(`pass:${p}`));
}

export async function isHost(): Promise<boolean> {
  const p = hostPasscode();
  if (!p) return false;
  const raw = (await cookies()).get(HOST_COOKIE)?.value;
  return !!raw && safeEqual(raw, sign(`host:${p}`));
}

export async function setHostCookie() {
  const p = hostPasscode();
  if (!p) return;
  (await cookies()).set(HOST_COOKIE, sign(`host:${p}`), cookieOpts);
}

export async function clearHostCookie() {
  (await cookies()).delete(HOST_COOKIE);
}
