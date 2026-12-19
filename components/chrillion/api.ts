import type { AnswerOut, BoardOut, ResultsOut, StateOut } from "@/lib/chrillion/types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { cache: "no-store", ...init });
  } catch {
    throw new ApiError("Could not reach the game. Check your connection and try again.", 0);
  }
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    /* not JSON */
  }
  if (!res.ok) throw new ApiError((body as { error?: string } | null)?.error ?? "Something went wrong. Try again.", res.status);
  return body as T;
}

const post = (body?: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body ?? {}),
});

export const api = {
  state: () => call<StateOut>("/api/chrillion/state"),
  join: (name: string) => call<StateOut>("/api/chrillion/join", post({ name })),
  start: () => call<StateOut>("/api/chrillion/start", post()),
  answer: (index: number, inputs: string[]) => call<{ answer: AnswerOut; total: number; done: boolean }>("/api/chrillion/answer", post({ index, inputs })),
  results: () => call<ResultsOut>("/api/chrillion/results"),
  board: (run?: string | null) => call<BoardOut>(`/api/chrillion/board${run ? `?e2e=${encodeURIComponent(run)}` : ""}`),
};
