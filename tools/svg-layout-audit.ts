export interface SvgLayoutBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface SvgLayoutFigureResult {
  readonly name: string;
  readonly viewBox: SvgLayoutBox;
  readonly texts: number;
  readonly rects: number;
  readonly redactedSvg: boolean;
  readonly problems: readonly string[];
}

export interface SvgLayoutAudit {
  readonly checked: number;
  readonly problems: readonly string[];
  readonly figures: readonly SvgLayoutFigureResult[];
}

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string");
}

function parseBox(value: unknown, context: string): SvgLayoutBox {
  if (!isRecord(value)) throw new Error(`${context}: viewBox 必须是对象`);
  const { x, y, width, height } = value;
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isFiniteNumber(width) || !isFiniteNumber(height)) {
    throw new Error(`${context}: viewBox 必须包含有限数值`);
  }
  if (width <= 0 || height <= 0) {
    throw new Error(`${context}: viewBox 宽高必须为正数`);
  }
  return { x, y, width, height };
}

function parseFigure(value: unknown, index: number): SvgLayoutFigureResult {
  const context = `SVG 布局审计结果 figures[${index}]`;
  if (!isRecord(value)) throw new Error(`${context} 必须是对象`);
  const { name, viewBox, texts, rects, redactedSvg, problems } = value;
  if (typeof name !== "string" || !name.trim()) {
    throw new Error(`${context} 缺少有效图名`);
  }
  if (!isNonNegativeSafeInteger(texts) || !isNonNegativeSafeInteger(rects)) {
    throw new Error(`${context} (${name}) 的 texts/rects 必须是非负安全整数`);
  }
  if (typeof redactedSvg !== "boolean") {
    throw new Error(`${context} (${name}) 的 redactedSvg 必须是布尔值`);
  }
  if (!isStringArray(problems)) {
    throw new Error(`${context} (${name}) 的 problems 必须是字符串数组`);
  }
  return {
    name,
    viewBox: parseBox(viewBox, `${context} (${name})`),
    texts,
    rects,
    redactedSvg,
    problems,
  };
}

export function parseSvgLayoutAudit(
  value: unknown,
  expectedFigureNames: readonly string[],
): SvgLayoutAudit {
  if (!isRecord(value)) throw new Error("SVG 布局审计结果必须是对象");
  const { checked, problems, figures } = value;
  if (!isNonNegativeSafeInteger(checked)) {
    throw new Error("SVG 布局审计结果 checked 必须是非负安全整数");
  }
  if (!isStringArray(problems)) {
    throw new Error("SVG 布局审计结果 problems 必须是字符串数组");
  }
  if (!Array.isArray(figures)) {
    throw new Error("SVG 布局审计结果 figures 必须是数组");
  }

  const parsedFigures = figures.map(parseFigure);
  if (checked !== parsedFigures.length) {
    throw new Error("SVG 布局审计结果 checked 与 figures 数量不一致");
  }
  if (checked === 0) {
    if (problems.length === 0) {
      throw new Error("SVG 布局审计结果为空且没有错误信息");
    }
    return { checked, problems, figures: parsedFigures };
  }

  const expectedNames = new Set(expectedFigureNames);
  if (checked !== expectedNames.size) {
    throw new Error(
      `SVG 布局审计结果覆盖数量不匹配：期望 ${expectedNames.size}，实际 ${checked}`,
    );
  }
  const seenNames = new Set<string>();
  for (const figure of parsedFigures) {
    if (!expectedNames.has(figure.name)) {
      throw new Error(`SVG 布局审计结果包含未知图：${figure.name}`);
    }
    if (seenNames.has(figure.name)) {
      throw new Error(`SVG 布局审计结果包含重复图：${figure.name}`);
    }
    seenNames.add(figure.name);
  }
  const missing = [...expectedNames].filter(name => !seenNames.has(name));
  if (missing.length > 0) {
    throw new Error(`SVG 布局审计结果缺少图：${missing.join(", ")}`);
  }
  return { checked, problems, figures: parsedFigures };
}
