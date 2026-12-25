import type ImportedShape from "hexo-front-matter";
import * as frontMatterNamespace from "hexo-front-matter";

/**
 * The package is CommonJS. Node.js exposes its exports as the ESM namespace,
 * and esbuild preserves the same object in a CommonJS bundle; TypeScript with
 * bundler resolution presents the API through the default-import type. Keep
 * that interop normalization in this single adapter boundary.
 */
type FrontMatterApi = typeof ImportedShape;
const api = frontMatterNamespace as unknown as FrontMatterApi;

export const parseFrontMatter = api.parse;
export const splitFrontMatter = api.split;
