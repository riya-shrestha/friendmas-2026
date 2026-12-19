import data from "./data/prompts.json";
export type Row = readonly (string | number)[];

export interface Prompt {
  id: string;
  /** Full prompt text from the data file. */
  text: string;
  /** "Name a" or "Name an". */
  kicker: string;
  /** Short title shown large, e.g. "Christmas movie". */
  title: string;
  /** Extra rule text, if the prompt has one. */
  detail?: string;
  answers: readonly Row[];
}

const LABELS: Record<string, { kicker: string; title: string; detail?: string }> = {
  xmas_movie: { kicker: "Name a", title: "Christmas movie" },
  xmas_song: { kicker: "Name a", title: "Christmas song" },
  winter_event: {
    kicker: "Name a",
    title: "Historical event in winter",
    detail: "A real public event, not a personal moment. Winter where it happened.",
  },
  dec_food: { kicker: "Name a", title: "Food people mostly eat in December" },
  winter_holiday: { kicker: "Name a", title: "Holiday in November, December or January" },
  hot_drink: { kicker: "Name a", title: "Hot drink" },
  snow_animal: { kicker: "Name an", title: "Animal that lives in snow or hibernates" },
};

function fallbackLabel(text: string) {
  const m = /^Name (an?)\s+(.*)$/i.exec(text);
  if (!m) return { kicker: "Name", title: text };
  const title = m[2].replace(/\s*\(.*\)\s*$/, "");
  return { kicker: `Name ${m[1]}`, title: title.charAt(0).toUpperCase() + title.slice(1) };
}

export const PROMPTS: Prompt[] = data.prompts.map((p) => ({
  id: p.id,
  text: p.text,
  ...(LABELS[p.id] ?? fallbackLabel(p.text)),
  answers: p.answers,
}));

/** "Name a Christmas movie" style line, using the short title. */
export function promptLine(p: Prompt): string {
  const t = /^[A-Z][a-z]/.test(p.title) && !/^Christmas/.test(p.title) ? p.title.charAt(0).toLowerCase() + p.title.slice(1) : p.title;
  return `${p.kicker} ${t}`;
}
