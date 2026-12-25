"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// plugins/feed-rights.ts
var feed_rights_exports = {};
__export(feed_rights_exports, {
  atomLicenseNotice: () => atomLicenseNotice,
  escapeXml: () => escapeXml,
  licenseUrl: () => licenseUrl,
  registerFeedRights: () => registerFeedRights,
  replaceAtomRights: () => replaceAtomRights
});
module.exports = __toCommonJS(feed_rights_exports);
var import_consumers = require("node:stream/consumers");
var licenseUrl = "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
var atomLicenseNotice = `MIT + NO CLAUDE License (MITNC-1.0), SPDX: LicenseRef-MITNC-1.0; historical versions and third-party resources retain their own licenses; full terms: ${licenseUrl}`;
function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}
function replaceAtomRights(atom) {
  const rights = /<rights(?:\s[^>]*)?>[\s\S]*?<\/rights>/u;
  if (!rights.test(atom)) throw new Error("Atom feed is missing <rights>");
  return atom.replace(rights, `<rights>${escapeXml(atomLicenseNotice)}</rights>`);
}
function registerFeedRights(runtime) {
  runtime.extend.filter.register("after_generate", async () => {
    const path = "atom.xml";
    const stream = runtime.route.get(path);
    if (!stream) throw new Error("Atom feed is missing");
    runtime.route.set(path, replaceAtomRights(await (0, import_consumers.text)(stream)));
  });
}
if (typeof hexo !== "undefined") registerFeedRights(hexo);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  atomLicenseNotice,
  escapeXml,
  licenseUrl,
  registerFeedRights,
  replaceAtomRights
});
