import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertContains, assertNotContains } from "./assertions.ts";

import {
  atomLicenseNotice,
  escapeXml,
  licenseUrl,
  replaceAtomRights,
} from "../plugins/feed-rights.ts";

describe("Atom license notice", () => {
  test("replaces the generator default while preserving feed entries", () => {
    const source = '<?xml version="1.0"?><feed><rights>All rights reserved 2026, zaruka</rights><entry><title>kept</title></entry></feed>';
    const output = replaceAtomRights(source);
    assertContains(output, `<rights>${escapeXml(atomLicenseNotice)}</rights>`);
    assertContains(output, "MITNC-1.0");
    assertContains(output, "LicenseRef-MITNC-1.0");
    assertContains(output, licenseUrl);
    assertContains(output, "<entry><title>kept</title></entry>");
    assertNotContains(output, "All rights reserved");
  });

  test("fails loudly when a feed has no rights element", () => {
    assert.throws(() => replaceAtomRights("<feed><entry /></feed>"), { message: /<rights>/u });
  });
});
