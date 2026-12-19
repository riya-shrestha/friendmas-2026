import { chrillionDb, fail, json } from "../_shared";
import { getBoard, parseRunParam } from "@/lib/chrillion/play";

export const dynamic = "force-dynamic";

/** Public live board for the TV page: names, totals and tiers only. `?e2e=<runid>` shows one test run's guests instead of the real ones. */
export async function GET(req: Request) {
  try {
    const run = parseRunParam(new URL(req.url).searchParams.get("e2e"));
    return json(await getBoard(await chrillionDb(), run));
  } catch (e) {
    return fail(e);
  }
}
