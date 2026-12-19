import "server-only";
import { NextResponse } from "next/server";
import { getDb, type Db } from "@/lib/db";
import { ensureSchema } from "@/lib/chrillion/schema";
import { PlayError } from "@/lib/chrillion/play";

export async function chrillionDb(): Promise<Db> {
  const d = getDb();
  await ensureSchema(d);
  return d;
}

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export function fail(e: unknown) {
  if (e instanceof PlayError) return json({ error: e.message }, e.status);
  console.error("chrillion route error:", e instanceof Error ? e.message : e);
  return json({ error: "Something went wrong. Try again." }, 500);
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const v = await req.json();
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
