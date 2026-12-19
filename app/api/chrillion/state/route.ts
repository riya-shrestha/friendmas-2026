import { chrillionDb, fail, json } from "../_shared";
import { getState } from "@/lib/chrillion/play";
import { getChrillionPlayerId } from "@/lib/chrillion/session";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await chrillionDb();
    return json(await getState(db, await getChrillionPlayerId()));
  } catch (e) {
    return fail(e);
  }
}
