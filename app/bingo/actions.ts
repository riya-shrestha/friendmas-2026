"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  joinPlayer,
  fillSquare,
  unfillSquare,
  getPlayerByToken,
  getPlayerByCode,
  codeAttemptsAllowed,
  recordFailedCode,
  setStatus,
  updateSettings,
  addPrompts,
  updatePrompt,
  deletePrompt,
  redealAll,
  dealMissing,
  resetGame,
  GameError,
  type Status,
  type Tier,
} from "@/lib/bingo/game";
import { db, currentPlayer, safeNext } from "@/lib/bingo/server";
import {
  setPlayerCookie,
  clearPlayerCookie,
  isHost,
  checkHostPasscode,
  setHostCookie,
  clearHostCookie,
} from "@/lib/bingo/session";

export type FormState = { error?: string } | undefined;

// ---------- players ----------

export async function joinAction(_prev: FormState, form: FormData): Promise<FormState> {
  const d = await db();
  let id: number;
  try {
    const { player } = await joinPlayer(d, String(form.get("email") ?? ""), String(form.get("name") ?? ""));
    id = player.id;
  } catch (e) {
    if (e instanceof GameError) return { error: e.message };
    throw e;
  }
  await setPlayerCookie(id);
  redirect(safeNext(form.get("next")));
}

export async function signOutAction() {
  await clearPlayerCookie();
  redirect("/bingo");
}

const FILL_ERRORS: Record<string, string> = {
  closed: "The game isn't open right now.",
  self: "That's your own code. Find someone else!",
  "bad-square": "Pick a square first.",
  cap: "They've already filled the most squares allowed on your board. Find someone new!",
  "no-board": "Your board isn't ready yet. Refresh and try again.",
  retry: "Something got in the way. Try again.",
};

export async function fillAction(_prev: FormState, form: FormData): Promise<FormState> {
  const d = await db();
  const me = await currentPlayer(d);
  if (!me) redirect("/bingo");
  const token = String(form.get("token") ?? "");
  const position = Number(form.get("position"));
  const filler = await getPlayerByToken(d, token);
  if (!filler) return { error: "That code isn't valid." };
  const res = await fillSquare(d, me.id, filler.id, position);
  if (!res.ok) {
    if (res.reason === "taken") return { error: `${res.detail ?? "Someone"} already filled that square. Pick another.` };
    return { error: FILL_ERRORS[res.reason] };
  }
  const q = new URLSearchParams({ filled: String(position), by: filler.name });
  if (res.blackout) q.set("win", "blackout");
  else if (res.linesAfter > res.linesBefore) q.set("win", res.linesBefore === 0 ? "bingo" : "line");
  revalidatePath("/bingo/board");
  redirect(`/bingo/board?${q.toString()}`);
}

export async function unfillAction(form: FormData) {
  const d = await db();
  const me = await currentPlayer(d);
  if (!me) redirect("/bingo");
  try {
    await unfillSquare(d, me.id, Number(form.get("position")));
  } catch (e) {
    if (!(e instanceof GameError)) throw e;
    redirect(`/bingo/board?msg=${encodeURIComponent(e.message)}`);
  }
  revalidatePath("/bingo/board");
  redirect("/bingo/board");
}

export async function codeAction(_prev: FormState, form: FormData): Promise<FormState> {
  const d = await db();
  const me = await currentPlayer(d);
  if (!me) redirect("/bingo");
  if (!(await codeAttemptsAllowed(d, me.id))) return { error: "Too many tries. Wait a minute and try again." };
  const code = String(form.get("code") ?? "");
  const other = await getPlayerByCode(d, code);
  if (!other) {
    await recordFailedCode(d, me.id);
    return { error: "No one has that code. Check the letters and try again." };
  }
  redirect(`/bingo/s/${other.qr_token}`);
}

// ---------- host ----------

async function requireHost() {
  if (!(await isHost())) redirect("/bingo/host");
}

function back(msg: string, kind: "ok" | "err" = "ok"): never {
  redirect(`/bingo/host?${kind}=${encodeURIComponent(msg)}`);
}

async function hostRun(fn: () => Promise<string>) {
  await requireHost();
  let msg: string;
  try {
    msg = await fn();
  } catch (e) {
    if (e instanceof GameError) back(e.message, "err");
    throw e;
  }
  revalidatePath("/", "layout");
  back(msg);
}

export async function hostLoginAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!checkHostPasscode(String(form.get("passcode") ?? ""))) return { error: "Wrong passcode." };
  await setHostCookie();
  redirect("/bingo/host");
}

export async function hostLogoutAction() {
  await clearHostCookie();
  redirect("/bingo/host");
}

export async function setStatusAction(form: FormData) {
  await hostRun(async () => {
    const status = String(form.get("status")) as Status;
    await setStatus(await db(), status);
    return { lobby: "Game is in the lobby.", open: "Game is open. Let the scanning begin!", closed: "Game closed." }[status] ?? "Updated.";
  });
}

export async function settingsAction(form: FormData) {
  await hostRun(async () => {
    await updateSettings(await db(), {
      mix_easy: Number(form.get("mix_easy")),
      mix_medium: Number(form.get("mix_medium")),
      mix_hard: Number(form.get("mix_hard")),
      max_per_person: Number(form.get("max_per_person")),
    });
    return "Settings saved. The new mix applies to boards dealt from now on.";
  });
}

export async function addPromptsAction(form: FormData) {
  await hostRun(async () => {
    const tier = (String(form.get("tier") ?? "M") as Tier) || "M";
    const { added, skipped } = await addPrompts(await db(), String(form.get("prompts") ?? ""), tier);
    const d = await db();
    const dealt = await dealMissing(d).catch(() => 0);
    let msg = `Added ${added} prompt${added === 1 ? "" : "s"}.`;
    if (skipped) msg += ` Skipped ${skipped} duplicate${skipped === 1 ? "" : "s"}.`;
    if (dealt) msg += ` Dealt boards for ${dealt} waiting guest${dealt === 1 ? "" : "s"}.`;
    return msg;
  });
}

export async function updatePromptAction(form: FormData) {
  await hostRun(async () => {
    await updatePrompt(
      await db(),
      Number(form.get("id")),
      String(form.get("text") ?? ""),
      String(form.get("tier")) as Tier,
      form.get("active") === "on",
    );
    return "Prompt updated.";
  });
}

export async function deletePromptAction(form: FormData) {
  await hostRun(async () => {
    const r = await deletePrompt(await db(), Number(form.get("id")));
    return r === "deleted"
      ? "Prompt deleted."
      : "That prompt is already on boards, so it's turned off for new boards instead.";
  });
}

export async function redealAction() {
  await hostRun(async () => {
    const n = await redealAll(await db());
    return `Re-dealt ${n} board${n === 1 ? "" : "s"} with the current prompts.`;
  });
}

export async function resetAction(form: FormData) {
  await hostRun(async () => {
    if (String(form.get("confirm") ?? "").trim().toUpperCase() !== "RESET")
      throw new GameError('Type RESET to confirm.');
    await resetGame(await db());
    return "Game reset. All players and boards are gone; prompts are kept.";
  });
}

export async function hostUnfillAction(form: FormData) {
  await hostRun(async () => {
    await unfillSquare(await db(), Number(form.get("owner")), Number(form.get("position")), { asHost: true });
    return "Square cleared.";
  });
}
