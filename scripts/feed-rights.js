var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __hasOwnProp = Object.prototype.hasOwnProperty;
function __accessProp(key) {
  return this[key];
}
var __toCommonJS = (from) => {
  var entry = (__moduleCache ??= new WeakMap).get(from), desc;
  if (entry)
    return entry;
  entry = __defProp({}, "__esModule", { value: true });
  if (from && typeof from === "object" || typeof from === "function") {
    for (var key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(entry, key))
        __defProp(entry, key, {
          get: __accessProp.bind(from, key),
          enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
        });
  }
  __moduleCache.set(from, entry);
  return entry;
};
var __moduleCache;
var __returnValue = (v) => v;
function __exportSetter(name, newValue) {
  this[name] = __returnValue.bind(null, newValue);
}
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, {
      get: all[name],
      enumerable: true,
      configurable: true,
      set: __exportSetter.bind(all, name)
    });
};

// plugins/feed-rights.ts
var exports_feed_rights = {};
__export(exports_feed_rights, {
  atomLicenseNotice: () => atomLicenseNotice,
  escapeXml: () => escapeXml,
  licenseUrl: () => licenseUrl,
  registerFeedRights: () => registerFeedRights,
  replaceAtomRights: () => replaceAtomRights
});
module.exports = __toCommonJS(exports_feed_rights);
var import_consumers = require("node:stream/consumers");
var licenseUrl = "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
var atomLicenseNotice = `MIT + NO CLAUDE License (MITNC-1.0), SPDX: LicenseRef-MITNC-1.0; ` + `historical versions and third-party resources retain their own licenses; ` + `full terms: ${licenseUrl}`;
function escapeXml(value) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}
function replaceAtomRights(atom) {
  const rights = /<rights(?:\s[^>]*)?>[\s\S]*?<\/rights>/u;
  if (!rights.test(atom))
    throw new Error("Atom feed is missing <rights>");
  return atom.replace(rights, `<rights>${escapeXml(atomLicenseNotice)}</rights>`);
}
function registerFeedRights(runtime) {
  runtime.extend.filter.register("after_generate", async () => {
    const path = "atom.xml";
    const stream = runtime.route.get(path);
    if (!stream)
      throw new Error("Atom feed is missing");
    runtime.route.set(path, replaceAtomRights(await import_consumers.text(stream)));
  });
}
if (typeof hexo !== "undefined")
  registerFeedRights(hexo);
