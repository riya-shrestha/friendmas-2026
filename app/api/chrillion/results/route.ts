import { chrillionDb, fail, json } from "../_shared";
import { PlayError, getResults } from "@/lib/chrillion/play";
import { getChrillionPlayerId } from "@/lib/chrillion/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await chrillionDb();
    const id = await getChrillionPlayerId();
    if (!id) throw new PlayError("Start the game first.", 401);
    const res = await getResults(db, id);
    if (!res) throw new PlayError("Finish all 7 prompts to see results.", 403);
    return json(res);
  } catch (e) {
    return fail(e);
  }
}
