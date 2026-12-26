import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains, assertNotContains } from "./assertions.ts";
import { Marked } from "marked";

import {
  createMarkedKatexExtensions,
  POST_KATEX_OPTIONS,
} from "../plugins/marked-katex.ts";

function render(markdown: string): string {
  return new Marked({ extensions: createMarkedKatexExtensions() }).parse(markdown) as string;
}

describe("marked KaTeX extension", () => {
  test("renders inline mathematics with accessible HTML", () => {
    const html = render("中文 $w_{t+1}=w_t-\\eta\\nabla L(w_t)$, then $\\frac{a}{b}$.");
    assert.strictEqual(html.match(/class="katex"/gu)?.length, 2);
    assertContains(html, "<math");
    assertContains(html, "η");
  });

  test("renders multiline display environments and bracket aliases", () => {
    const html = render(String.raw`Before

$$
\begin{aligned}
x &= \sum_{i=1}^{n} i \\
y &= \int_0^1 t^2\,dt
\end{aligned}
$$

\[
\begin{cases}a & x > 0 \\ b & x \le 0\end{cases}
\]

After`);
    assert.strictEqual(html.match(/class="katex-display"/gu)?.length, 2);
    assertContains(html, "∑");
    assertContains(html, "∫");
  });

  test("renders supported matrix, cases, limit and nested display structures", () => {
    const html = render(String.raw`$$
\begin{matrix}1&2\\3&4\end{matrix}\quad
\begin{pmatrix}a&b\\c&d\end{pmatrix}\quad
\begin{bmatrix}x&y\\z&w\end{bmatrix}
$$

- display in a list

  $$
  \lim_{n\to\infty}\sum_{i=1}^{n}\frac{1}{i^2}
  $$

> $$
> \int_0^1 x^2\,dx
> $$`);
    assert.strictEqual(html.match(/class="katex-display"/gu)?.length, 3);
    assertContains(html, "pmatrix");
    assertContains(html, "bmatrix");
    assertContains(html, "lim");
  });

  test("keeps code, links, images and currency out of mathematics", () => {
    const html = render([
      String.raw`USD $5 and $10; $5 to $10; pay \$5, but $x$ costs \$5.`,
      "",
      "`$inline$`",
      "",
      "```sh",
      `echo '$code' && echo "$10"`,
      "```",
      "",
      `[price](https://example.test/$5 "cost $5")`,
      "",
      "![cost $5](https://example.test/image-$5.png)",
    ].join("\n"));
    assert.strictEqual(html.match(/class="katex"/gu)?.length, 1);
    assertContains(html, "USD $5 and $10; $5 to $10; pay $5");
    assertContains(html, "<code>$inline$</code>");
    assertContains(html, "echo &#39;$code&#39;");
    assertContains(html, 'href="https://example.test/$5"');
    assertContains(html, 'src="https://example.test/image-$5.png"');
  });

  test("supports aliases, tables, lists and blockquotes without changing Markdown", () => {
    const html = render(String.raw`| value | note |
| --- | --- |
| \(x^2\) | \$5 |

- item $E=mc^2$

> quote $\alpha+\beta$`);
    assertContains(html, "<table>");
    assertContains(html, "<ul>");
    assertContains(html, "<blockquote>");
    assert.strictEqual(html.match(/class="katex"/gu)?.length, 3);
    assertContains(html, "$5");
  });

  test("leaves unclosed delimiters and Unicode mathematics readable", () => {
    const html = render("Unclosed $x and plain ∑ α ≤ β.");
    assertNotContains(html, 'class="katex"');
    assertContains(html, "Unclosed $x and plain ∑ α ≤ β.");
  });

  test("fails the post build with a traceable invalid formula", () => {
    assert.throws(() => render("Broken $\\frac{1}$ formula."), { message: /KaTeX could not render inline math/u });
    assert.throws(() => render(String.raw`$\notACyberlCommand{x}$`));
  });

  test("keeps untrusted features disabled and resource limits finite", () => {
    assert.strictEqual(POST_KATEX_OPTIONS.trust, false);
    assert.strictEqual(POST_KATEX_OPTIONS.maxSize, 20);
    assert.strictEqual(POST_KATEX_OPTIONS.maxExpand, 1000);
    for (const source of [
      String.raw`$\href{javascript:alert(1)}{x}$`,
      String.raw`$\includegraphics{https://example.test/x.png}$`,
      String.raw`$\htmlClass{bad}{x}$`,
    ]) {
      const html = render(source);
      assertNotContains(html, "<a ");
      assertNotContains(html, "<img");
      assertNotContains(html, 'class="bad"');
      assertContains(html, "#cc0000");
    }
  });

  test("supports local macros without sharing definitions across formulas", () => {
    const html = render(String.raw`$\def\cyberlreal{\mathbb{R}}\cyberlreal$`);
    assertContains(html, 'mathvariant="double-struck"');
    assert.throws(() => render(String.raw`$\cyberlreal$`));
  });

  test("caps dimensions and rejects runaway macro expansion", () => {
    const html = render(String.raw`$\rule{500em}{500em}$`);
    assertContains(html, 'width="20em"');
    assertContains(html, 'height="20em"');
    assertNotContains(html, 'style="border-right-width:500em');
    assert.throws(() => render(String.raw`$\def\loop{\loop}\loop$`));
  });
});
