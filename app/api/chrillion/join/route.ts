import { chrillionDb, fail, json, readJson } from "../_shared";
import { getState, joinPlayer } from "@/lib/chrillion/play";
import { getChrillionPlayerId, setChrillionPlayerCookie } from "@/lib/chrillion/session";

export const dynamic = "force-dynamic";

/** Create the guest's one player. A guest who already has a player gets that player back. */
export async function POST(req: Request) {
  try {
    const db = await chrillionDb();
    const body = await readJson(req);
    const id = await joinPlayer(db, await getChrillionPlayerId(), body.name);
    await setChrillionPlayerCookie(id);
    return json(await getState(db, id));
  } catch (e) {
    return fail(e);
  }
}
