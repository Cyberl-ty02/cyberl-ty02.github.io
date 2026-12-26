import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { parseSvgLayoutAudit } from "../tools/svg-layout-audit.ts";

const expectedFigures = ["alpha.svg", "beta.svg"] as const;

function figure(name: string) {
  return {
    name,
    viewBox: { x: 0, y: 0, width: 480, height: 240 },
    texts: 3,
    rects: 2,
    redactedSvg: false,
    problems: [] as string[],
  };
}

function auditResult() {
  return {
    checked: 2,
    problems: [] as string[],
    figures: [figure("alpha.svg"), figure("beta.svg")],
  };
}

describe("SVG layout audit result contract", () => {
  test("accepts a complete result with expected figure coverage and finite values", () => {
    const valid = auditResult();
    assert.deepStrictEqual(parseSvgLayoutAudit(valid, expectedFigures), valid);
  });

  test("accepts the browser failure envelope without claiming figure coverage", () => {
    const failed = {
      checked: 0,
      problems: ["browser failed before rendering"],
      figures: [],
    };
    assert.deepStrictEqual(parseSvgLayoutAudit(failed, expectedFigures), failed);
    assert.throws(() => parseSvgLayoutAudit({
      checked: 0,
      problems: [],
      figures: [],
    }, expectedFigures));
  });

  test("rejects missing required fields and wrong field types", () => {
    const missingViewBox: Record<string, unknown> = { ...figure("alpha.svg") };
    delete missingViewBox.viewBox;
    const missingTexts: Record<string, unknown> = { ...figure("alpha.svg") };
    delete missingTexts.texts;

    for (const invalidFigure of [
      missingViewBox,
      missingTexts,
      { ...figure("alpha.svg"), redactedSvg: "false" },
      { ...figure("alpha.svg"), problems: [1] },
      { ...figure("alpha.svg"), name: "" },
    ]) {
      assert.throws(() => parseSvgLayoutAudit({
        checked: 2,
        problems: [],
        figures: [invalidFigure, figure("beta.svg")],
      }, expectedFigures));
    }
  });

  test("rejects invalid numbers and counts", () => {
    for (const invalidFigure of [
      { ...figure("alpha.svg"), texts: -1 },
      { ...figure("alpha.svg"), texts: 1.5 },
      { ...figure("alpha.svg"), rects: Number.NaN },
      { ...figure("alpha.svg"), rects: Number.POSITIVE_INFINITY },
      { ...figure("alpha.svg"), viewBox: { x: 0, y: 0, width: Number.NaN, height: 240 } },
      { ...figure("alpha.svg"), viewBox: { x: 0, y: 0, width: 0, height: 240 } },
    ]) {
      assert.throws(() => parseSvgLayoutAudit({
        checked: 2,
        problems: [],
        figures: [invalidFigure, figure("beta.svg")],
      }, expectedFigures));
    }
  });

  test("rejects duplicate, unexpected, incomplete, or miscounted figure coverage", () => {
    const duplicate = {
      ...auditResult(),
      figures: [figure("alpha.svg"), figure("alpha.svg")],
    };
    const unexpected = {
      ...auditResult(),
      figures: [figure("alpha.svg"), figure("gamma.svg")],
    };
    const incomplete = {
      ...auditResult(),
      checked: 1,
      figures: [figure("alpha.svg")],
    };
    const miscounted = {
      ...auditResult(),
      checked: 1,
    };

    for (const invalid of [duplicate, unexpected, incomplete, miscounted]) {
      assert.throws(() => parseSvgLayoutAudit(invalid, expectedFigures));
    }
  });
});
