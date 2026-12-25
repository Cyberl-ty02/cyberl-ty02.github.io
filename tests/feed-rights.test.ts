import { describe, test } from "node:test";
import { expect } from "./expect.ts";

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
    expect(output).toContain(`<rights>${escapeXml(atomLicenseNotice)}</rights>`);
    expect(output).toContain("MITNC-1.0");
    expect(output).toContain("LicenseRef-MITNC-1.0");
    expect(output).toContain(licenseUrl);
    expect(output).toContain("<entry><title>kept</title></entry>");
    expect(output).not.toContain("All rights reserved");
  });

  test("fails loudly when a feed has no rights element", () => {
    expect(() => replaceAtomRights("<feed><entry /></feed>")).toThrow("<rights>");
  });
});
