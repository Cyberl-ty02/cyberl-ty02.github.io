type Label = [name: string, path: string];

export interface SearchEntry {
  title: string;
  content: string;
  url: string;
  date: string;
  tags?: Label[];
  categories: Label[];
}

export const searchablePages = ["/friends/", "/knowledge/"];

function labels(value: unknown): value is Label[] {
  return Array.isArray(value) && value.every(pair =>
    Array.isArray(pair) && pair.length === 2 &&
    typeof pair[0] === "string" && pair[0].trim() && typeof pair[1] === "string" &&
    (/^\/(?:tags|categories)\/[\w%.-]+\/$/u.test(pair[1]) ||
      (pair[0] === "undefined" && pair[1] === "")));
}

// Only directory permalinks are navigable. Label URLs are never used as result links.
export function parseSearchIndex(data: unknown, expected?: ReadonlySet<string>): SearchEntry[] {
  if (!Array.isArray(data) || !data.length) throw new Error("Empty or invalid search index");
  const seen = new Set<string>();
  for (const item of data) {
    const entry: unknown = item;
    if (!entry || typeof entry !== "object" ||
        !("url" in entry) || typeof entry.url !== "string" ||
        !(searchablePages.includes(entry.url) || /^\/posts\/(?:[\w-]+\/)+$/u.test(entry.url)) ||
        !("title" in entry) || typeof entry.title !== "string" || !entry.title.trim() ||
        !("content" in entry) || typeof entry.content !== "string" || !entry.content.trim() ||
        !("date" in entry) || typeof entry.date !== "string" || !Number.isFinite(Date.parse(entry.date)) ||
        !("categories" in entry) || !labels(entry.categories) ||
        ("tags" in entry && !labels(entry.tags)) ||
        Object.keys(entry).some(key => !["url", "title", "date", "content", "tags", "categories"].includes(key))) {
      throw new Error("Invalid search record");
    }
    if (seen.has(entry.url)) throw new Error(`Duplicate search URL: ${entry.url}`);
    if (expected && !expected.has(entry.url)) throw new Error(`Unexpected search URL: ${entry.url}`);
    seen.add(entry.url);
  }
  for (const url of expected ?? []) {
    if (!seen.has(url)) throw new Error(`Missing search URL: ${url}`);
  }
  return data;
}
