import { transform, type Dependency } from "lightningcss";

function describeDependency(dependency: Dependency): string {
  switch (dependency.type) {
    case "import":
      return `@import ${dependency.url}`;
    case "url":
      return `url(${dependency.url})`;
    case "file":
      return `file(${dependency.filePath})`;
    case "glob":
      return `glob(${dependency.glob})`;
  }
}

export function transformStandaloneCss(
  filename: string,
  code: Uint8Array,
  minify: boolean,
): Uint8Array {
  const result = transform({
    filename,
    code,
    minify,
    analyzeDependencies: true,
  });
  const dependencies = result.dependencies ?? [];
  if (dependencies.length > 0) {
    throw new Error(
      `${filename}: standalone CSS transform does not bundle ` +
        dependencies.map(describeDependency).join(", "),
    );
  }
  if (result.warnings.length > 0) {
    throw new Error(
      `${filename}: CSS transform reported warnings: ` +
        result.warnings.map((warning) => warning.message).join("; "),
    );
  }
  return result.code;
}
