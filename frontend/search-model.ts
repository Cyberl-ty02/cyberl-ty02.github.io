import { parseSearchIndex } from "./search-index.ts";

const aliases = [
  ["alpha-beta", "α-β"],
  ["ne", "纳什均衡", "nash equilibrium"],
  ["spe", "子博弈精炼均衡", "子博弈精炼", "subgame perfect equilibrium"],
  ["bfs", "广度优先搜索"],
];
const aliasPhrases = aliases.flatMap(group =>
  group.map(alias => ({ group, words: alias.split(" ") })));

const entities: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", "#x2F": "/", nbsp: " ",
};

function display(text: string) {
  return text.replace(/&(amp|lt|gt|quot|#39|#x2F|nbsp);/gu, (_, name: string) => entities[name]!)
    .normalize("NFC").replace(/\s+/gu, " ").trim();
}

function fold(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[‐‑‒–—−]/gu, "-");
}

export function cleanQuery(text: string) {
  return Array.from(text.trim().replace(/\s+/gu, " ")).slice(0, 80).join("");
}

export function readSearchQuery(url: URL) {
  // Honor the first decoded key, even if another parameter uses a literal "s".
  // Only the former client's standalone C++ spelling overrides '+' as space.
  const first = url.search.slice(1).split("&").find(pair => new URLSearchParams(pair).has("s"));
  if (first === "s=C++" || first === "s=c++") return first.slice(2);
  return cleanQuery(url.searchParams.get("s") ?? "");
}

export function searchUrl(current: string, query: string) {
  const url = new URL(current);
  if (query) url.searchParams.set("s", query);
  else url.searchParams.delete("s");
  url.hash = "";
  return url;
}

function literal(term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  // Chinese text can abut an acronym. Do not find RAG in Dragonwell or NE in online.
  return /^(?:[a-z]{1,4}|c\+\+|c#|a\*)$/u.test(term)
    ? `(?<![a-z0-9])${escaped}(?![a-z0-9])` : escaped;
}

function termsFor(text: string) {
  const words = text.split(" ");
  const concepts = new Map<string, string[]>();
  const distinct: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i]!;
    const match = aliasPhrases.find(alias =>
      alias.words.every((part, offset) => words[i + offset] === part));
    const key = match?.group[0] ?? word;
    if (!concepts.has(key)) distinct.push(match?.words.join(" ") ?? word);
    concepts.set(key, match?.group ?? [word]);
    if (match) i += match.words.length - 1;
  }
  const terms = [...concepts.values()].map(list => new RegExp(list.map(literal).join("|"), "u"));
  return { phrase: distinct.join(" "), terms };
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });

// Match offsets arrive in order. Walk the source once, rounding partial matches
// outwards. Equal total lengths can hide an expansion followed by a contraction.
function sourceOffsets(segments: Intl.Segments) {
  const iterator = segments[Symbol.iterator]();
  let start = 0, end = 0, foldedEnd = 0;
  return (position: number, roundUp = false) => {
    while (foldedEnd < position) {
      const next = iterator.next();
      if (next.done) return end;
      start = next.value.index;
      end = start + next.value.segment.length;
      foldedEnd += fold(next.value.segment).length;
    }
    return position === foldedEnd || roundUp ? end : start;
  };
}

function excerpt(text: string, normalized: string, index: number) {
  const segments = graphemes.segment(text);
  const offset = index <= 0 ? 0 : text.length === normalized.length && text.normalize("NFKC") === text
    ? index : sourceOffsets(segments)(index);
  const before = Array.from(text.slice(Math.max(0, offset - 120), offset)).slice(-60).join("");
  const start = segments.containing(offset - before.length)?.index ?? 0;
  const limit = start + Array.from(text.slice(start, start + 440)).slice(0, 220).join("").length;
  const end = segments.containing(limit)?.index ?? text.length;
  return (start ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

export function highlightParts(text: string, terms: RegExp[]) {
  if (!terms.length) return [{ text, hit: false }];
  const normalized = fold(text);
  const original = sourceOffsets(graphemes.segment(text));
  const parts: Array<{ text: string; hit: boolean }> = [];
  let cursor = 0;
  const matches = new RegExp(terms.map(term => term.source).join("|"), "gu");
  for (const match of normalized.matchAll(matches)) {
    const start = Math.max(cursor, original(match.index));
    const end = original(match.index + match[0].length, true);
    if (start > cursor) parts.push({ text: text.slice(cursor, start), hit: false });
    if (end > start) parts.push({ text: text.slice(start, end), hit: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hit: false });
  return parts;
}

export function prepareSearch(data: unknown) {
  return parseSearchIndex(data).map(entry => {
    const labels = [...entry.categories, ...(entry.tags ?? [])].filter(([, url]) => url).map(([name]) => name);
    const title = display(entry.title);
    const content = display(entry.content);
    return {
      url: entry.url, date: entry.date, title, content, labels,
      heading: fold(title), body: fold(content), metadata: labels.map(fold),
    };
  });
}

export type SearchCorpus = ReturnType<typeof prepareSearch>;

export function search(corpus: SearchCorpus, query: string) {
  const text = cleanQuery(fold(query));
  if (!text) return { terms: [], results: [] };
  const { phrase, terms } = termsFor(text);
  const full = new RegExp(literal(phrase), "u");
  const results = corpus.flatMap(record => {
    const { heading, body, metadata } = record;
    let count = 0, score = 0, first = -1;
    for (const term of terms) {
      const pos = body.search(term);
      const weight = term.test(heading) ? 4 : metadata.some(label => term.test(label)) ? 2 : pos >= 0 ? 1 : 0;
      if (weight) count++;
      score += weight;
      if (pos >= 0 && (first < 0 || pos < first)) first = pos;
    }
    if (!count) return [];
    const position = body.search(full);
    const direct = full.test(heading) || metadata.some(label => full.test(label)) || position >= 0;
    const rank = [
      Number(heading === phrase), Number(count === terms.length),
      Number(phrase.includes(" ") && direct), count, score, Number(direct),
      Number(record.url.startsWith("/posts/")),
    ];
    return [{ record, rank, summary: excerpt(record.content, body, position >= 0 ? position : first) }];
  });
  results.sort((a, b) => {
    for (const [i, value] of a.rank.entries()) {
      const difference = b.rank[i]! - value;
      if (difference) return difference;
    }
    return a.record.url < b.record.url ? -1 : 1;
  });
  return { terms, results };
}
