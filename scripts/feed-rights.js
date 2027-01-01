Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
let node_stream_consumers = require("node:stream/consumers");

// plugins/feed-rights.ts
const licenseUrl = "https://github.com/Cyberl-ty02/cyberl-ty02.github.io/blob/main/LICENSE";
const atomLicenseNotice = `MIT + NO CLAUDE License (MITNC-1.0), SPDX: LicenseRef-MITNC-1.0; historical versions and third-party resources retain their own licenses; full terms: ${licenseUrl}`;
function escapeXml(value) {
	return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;").replaceAll("'", "&apos;");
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
		runtime.route.set(path, replaceAtomRights(await (0, node_stream_consumers.text)(stream)));
	});
}
if (typeof hexo !== "undefined") registerFeedRights(hexo);

exports.atomLicenseNotice = atomLicenseNotice;
exports.escapeXml = escapeXml;
exports.licenseUrl = licenseUrl;
exports.registerFeedRights = registerFeedRights;
exports.replaceAtomRights = replaceAtomRights;