import { chrillionDb, fail, json } from "../_shared";
import { getBoard } from "@/lib/chrillion/play";

export const dynamic = "force-dynamic";

/** Public live board for the TV page: names, totals and tiers only. */
export async function GET() {
  try {
    return json(await getBoard(await chrillionDb()));
  } catch (e) {
    return fail(e);
  }
}
