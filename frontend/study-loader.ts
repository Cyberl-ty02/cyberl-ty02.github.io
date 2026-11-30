const explorerUrl = new URL("study-explorers.js", import.meta.url).href;
const stylesheetUrl = new URL("study-explorers.css", import.meta.url).href;
const selector = "details[data-study-visual][open]";

export function installStudyLoader(doc: Document, win: Window & typeof globalThis) {
  let active = true;
  function loadExplorer(root: HTMLDetailsElement) {
    if (root.querySelector(".study-controls")) return;
    void import(explorerUrl).then(({ enhanceStudy }: typeof import("./study-explorers.ts")) => {
      if (!active || !root.isConnected || !root.open) return;
      if (!doc.getElementById("study-explorers-style")) {
        const link = doc.createElement("link");
        link.id = "study-explorers-style";
        link.rel = "stylesheet";
        link.href = stylesheetUrl;
        doc.head.append(link);
      }
      enhanceStudy(root);
    }).catch(error => console.error("Unable to load study explorer", error));
  }

  function scanOpenExplorers() {
    doc.querySelectorAll<HTMLDetailsElement>(selector).forEach(loadExplorer);
  }
  function toggle(event: Event) {
    const target = event.target;
    if (target instanceof win.HTMLDetailsElement && target.matches(selector)) loadExplorer(target);
  }

  doc.addEventListener("toggle", toggle, true);
  win.addEventListener("pjax:complete", scanOpenExplorers);
  scanOpenExplorers();

  return () => {
    active = false;
    doc.removeEventListener("toggle", toggle, true);
    win.removeEventListener("pjax:complete", scanOpenExplorers);
  };
}

if (typeof window !== "undefined") installStudyLoader(document, window);
