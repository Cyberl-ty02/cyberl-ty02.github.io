import {
  cleanQuery, highlightParts, prepareSearch, readSearchQuery, search, searchUrl, type SearchCorpus,
} from "./search-model.ts";

let cached: SearchCorpus | undefined;
let expires = 0;
let pending: Promise<SearchCorpus> | undefined;

function loadIndex() {
  if (cached && Date.now() < expires) return Promise.resolve(cached);
  // The request belongs to the session, not to the first form that requested it.
  pending ??= fetch("/search-index.json", {
    mode: "same-origin", cache: "no-cache", referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(15000),
  }).then(async response => {
    if (!response.ok) throw new Error("Index unavailable");
    cached = prepareSearch(await response.json());
    expires = Date.now() + 5 * 60_000;
    return cached;
  }).finally(() => { pending = undefined; });
  return pending;
}

function highlighted(parent: HTMLElement, text: string, terms: RegExp[]) {
  for (const part of highlightParts(text, terms)) {
    if (part.hit) {
      const mark = document.createElement("mark");
      mark.textContent = part.text;
      parent.append(mark);
    } else {
      parent.append(document.createTextNode(part.text));
    }
  }
}

function render(output: HTMLElement, corpus: SearchCorpus, query: string) {
  const { terms, results } = search(corpus, query);
  const fragment = document.createDocumentFragment();
  for (const { record, summary } of results) {
    const card = document.createElement("article");
    card.className = "kratos-hentry";
    const heading = document.createElement("h2");
    const link = document.createElement("a");
    link.href = record.url;
    highlighted(link, record.title, terms);
    heading.append(link);
    const caption = document.createElement("small");
    highlighted(caption, record.labels.join(" · "), terms);
    const paragraph = document.createElement("p");
    highlighted(paragraph, summary, terms);
    card.append(heading, caption, paragraph);
    fragment.append(card);
  }
  output.replaceChildren(fragment);
  return results.length;
}

let generation = 0;
const attached = new WeakSet<HTMLFormElement>();

export function mountSearch() {
  const input = document.querySelector<HTMLInputElement>(".kr-search-input #search-input");
  const form = input?.form;
  const status = document.getElementById("kr-search-notice");
  const output = document.getElementById("kr-search-results");
  if (!input || !form || !status || !output || attached.has(form)) return;
  attached.add(form);

  const run = async (query: string) => {
    const id = ++generation;
    const active = () => id === generation && output.isConnected;
    output.replaceChildren();
    if (!query) {
      status.textContent = "请输入关键词。";
      return;
    }
    status.textContent = "正在搜索…";
    try {
      const corpus = await loadIndex();
      if (!active()) return;
      const count = render(output, corpus, query);
      status.textContent = count ? `找到 ${count} 条结果` : "没有找到相关内容，请换个关键词。";
    } catch {
      if (active()) status.textContent = "搜索索引加载失败，请重新提交搜索。";
    }
  };

  const restore = () => {
    input.value = readSearchQuery(new URL(location.href));
    void run(input.value);
  };
  form.addEventListener("submit", event => {
    event.preventDefault();
    const query = cleanQuery(input.value);
    const url = searchUrl(location.href, query);
    // A null state is handled locally. Kratos owns entries with page snapshots.
    if (url.href !== location.href) history.pushState(null, "", url);
    input.value = query;
    input.focus({ preventScroll: true });
    void run(query);
  });
  form.addEventListener("search:restore", restore);
  restore();
}

if (typeof window !== "undefined") {
  window.addEventListener("pjax:before", () => { generation++; });
  window.addEventListener("popstate", event => {
    if (event.state === null) {
      document.querySelector(".kr-search-input form")?.dispatchEvent(new Event("search:restore"));
    }
  });
}
