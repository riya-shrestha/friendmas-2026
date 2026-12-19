import { chrillionDb, fail, json } from "../_shared";
import { getState, startPrompt } from "@/lib/chrillion/play";
import { getChrillionPlayerId } from "@/lib/chrillion/session";

export const dynamic = "force-dynamic";

/** Start the timer for the next prompt. Safe to call twice. */
export async function POST() {
  try {
    const db = await chrillionDb();
    const id = await getChrillionPlayerId();
    if (id) await startPrompt(db, id);
    return json(await getState(db, id));
  } catch (e) {
    return fail(e);
  }
}
