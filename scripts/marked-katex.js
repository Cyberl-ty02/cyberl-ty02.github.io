Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' });
// \0rolldown/runtime.js
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
	if (from && typeof from === "object" || typeof from === "function") {
		for (let key of __getOwnPropNames(from)) {
			if (!__hasOwnProp.call(to, key) && key !== except) {
				desc = __getOwnPropDesc(from, key);
				__defProp(to, key, {
					get: desc && desc.get && !desc.configurable ? desc.get : () => from[key],
					enumerable: !desc || desc.enumerable
				});
			}
		}
	}
	return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
	value: mod,
	enumerable: true
}) : target, mod));

let katex = require("katex");
katex = __toESM(katex);

// plugins/marked-katex.ts
const POST_KATEX_OPTIONS = {
	maxExpand: 1e3,
	maxSize: 20,
	output: "htmlAndMathml",
	strict: "warn",
	throwOnError: true,
	trust: false
};
function renderMath(math, displayMode) {
	try {
		return katex.default.renderToString(math, {
			...POST_KATEX_OPTIONS,
			displayMode
		});
	} catch (error) {
		const summary = math.replace(/\s+/gu, " ").trim().slice(0, 80);
		throw new Error(`KaTeX could not render ${displayMode ? "block" : "inline"} math: ${summary}`, { cause: error });
	}
}
function findClosingDollar(source) {
	for (let index = 1; index < source.length; index += 1) {
		if (source[index] !== "$" || source[index - 1] === "\\") continue;
		if (/\s/u.test(source[index - 1] ?? "") || /\d/u.test(source[index + 1] ?? "")) return -1;
		return index;
	}
	return -1;
}
function inlineDollarToken(source) {
	if (!source.startsWith("$") || source.startsWith("$$")) return void 0;
	if (/\s/u.test(source[1] ?? "") || source[1] === "$" || source[1] === "") return void 0;
	const closing = findClosingDollar(source);
	if (closing < 2) return void 0;
	return {
		type: "inlineKatex",
		raw: source.slice(0, closing + 1),
		math: source.slice(1, closing),
		display: false
	};
}
function inlineBracketToken(source) {
	if (!source.startsWith("\\(")) return void 0;
	const closing = source.indexOf("\\)", 2);
	if (closing < 3 || source.slice(2, closing).includes("\n")) return void 0;
	return {
		type: "inlineKatex",
		raw: source.slice(0, closing + 2),
		math: source.slice(2, closing),
		display: false
	};
}
function blockToken(source) {
	const dollar = /^(?: {0,3})\$\$[ \t]*(?:\n([\s\S]*?)\n[ \t]*\$\$|([^\n]*?)\$\$)[ \t]*(?:\n|$)/u.exec(source);
	if (dollar) {
		const math = dollar[1] ?? dollar[2] ?? "";
		if (!math.trim()) return void 0;
		return {
			type: "blockKatex",
			raw: dollar[0],
			math,
			display: true
		};
	}
	const bracket = /^(?: {0,3})\\\[[ \t]*(?:\n([\s\S]*?)\n[ \t]*\\\]|([^\n]*?)\\\])[ \t]*(?:\n|$)/u.exec(source);
	if (bracket) {
		const math = bracket[1] ?? bracket[2] ?? "";
		if (!math.trim()) return void 0;
		return {
			type: "blockKatex",
			raw: bracket[0],
			math,
			display: true
		};
	}
}
function createMarkedKatexExtensions() {
	return [{
		name: "blockKatex",
		level: "block",
		start(source) {
			const candidates = [source.search(/^ {0,3}\$\$/mu), source.search(/^ {0,3}\\\[/mu)].filter((index) => index >= 0);
			return candidates.length > 0 ? Math.min(...candidates) : void 0;
		},
		tokenizer(source) {
			return blockToken(source);
		},
		renderer(token) {
			return `${renderMath(token.math, true)}\n`;
		}
	}, {
		name: "inlineKatex",
		level: "inline",
		start(source) {
			const candidates = [source.indexOf("$"), source.indexOf("\\(")].filter((index) => index >= 0);
			return candidates.length > 0 ? Math.min(...candidates) : void 0;
		},
		tokenizer(source) {
			return inlineDollarToken(source) ?? inlineBracketToken(source);
		},
		renderer(token) {
			return renderMath(token.math, false);
		}
	}];
}
function registerMarkedKatex(runtime) {
	runtime.extend.filter.register("marked:extensions", (extensions) => {
		extensions.push(...createMarkedKatexExtensions());
	});
}
if (typeof hexo !== "undefined") registerMarkedKatex(hexo);

exports.POST_KATEX_OPTIONS = POST_KATEX_OPTIONS;
exports.createMarkedKatexExtensions = createMarkedKatexExtensions;
exports.registerMarkedKatex = registerMarkedKatex;