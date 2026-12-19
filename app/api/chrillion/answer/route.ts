import { chrillionDb, fail, json, readJson } from "../_shared";
import { PlayError, submitAnswer } from "@/lib/chrillion/play";
import { getChrillionPlayerId } from "@/lib/chrillion/session";

export const dynamic = "force-dynamic";
// The live judge can take a few seconds.
export const maxDuration = 30;

/** Grade one prompt on the server. The browser sends the typed text and never decides points. */
export async function POST(req: Request) {
  try {
    const db = await chrillionDb();
    const id = await getChrillionPlayerId();
    if (!id) throw new PlayError("Start the game first.", 401);
    const body = await readJson(req);
    return json(await submitAnswer(db, id, body.index, body.inputs));
  } catch (e) {
    return fail(e);
  }
}
