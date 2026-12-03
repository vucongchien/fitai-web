import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const app = path.join(root, "apps/mobile");
const contracts = path.join(root, "src/shared/api/gen");
const motion = path.join(root, "src/shared/motion");
const scope = JSON.parse(fs.readFileSync(path.join(root, "scripts/mobile-scope.json"), "utf8"));
const isPortable = (file) => {
  const relative = path.relative(root, file).split(path.sep).join("/");
  return (
    relative.startsWith("src/shared/") &&
    scope.check.some(
      (pattern) => pattern.startsWith("src/shared/") && path.posix.matchesGlob(relative, pattern),
    )
  );
};
const require = createRequire(path.join(app, "package.json"));
const ts = require("typescript");
const config = ts.readConfigFile(path.join(app, "tsconfig.json"), ts.sys.readFile);
if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, app);
const seen = new Set();
const errors = [];
const forbidden =
  /^(?:next(?:\/|$)|react-dom(?:\/|$)|server-only$|onnxruntime-web(?:\/|$)|@connectrpc\/connect-web(?:\/|$)|node:|(?:fs|path|crypto|buffer|stream)(?:\/|$))/;
const inside = (file, directory) => {
  const relative = path.relative(directory, file);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
};

function visitFile(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const source = ts.createSourceFile(
    file,
    fs.readFileSync(file, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  function visit(node) {
    const dependency =
      ts.isImportDeclaration(node) || ts.isExportDeclaration(node)
        ? node.moduleSpecifier
        : ts.isCallExpression(node) &&
            (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
              (ts.isIdentifier(node.expression) && node.expression.text === "require"))
          ? node.arguments[0]
          : undefined;
    if (dependency) {
      if (!ts.isStringLiteral(dependency)) {
        errors.push(`${path.relative(root, file)}: dynamic dependency cannot be audited`);
      } else {
        const specifier = dependency.text;
        if (specifier.startsWith(".") && specifier.endsWith(".png")) {
          const asset = path.resolve(path.dirname(file), specifier);
          if (
            !fs.existsSync(asset) ||
            !fs.statSync(asset).isFile() ||
            !inside(fs.realpathSync(asset), fs.realpathSync(path.join(app, "assets")))
          ) {
            errors.push(`${path.relative(root, file)}: nonportable or missing asset ${specifier}`);
          }
          return;
        }
        if (forbidden.test(specifier))
          errors.push(`${path.relative(root, file)}: forbidden dependency ${specifier}`);
        const resolved = ts.resolveModuleName(
          specifier,
          file,
          parsed.options,
          ts.sys,
        ).resolvedModule;
        if (!resolved)
          errors.push(`${path.relative(root, file)}: unresolved dependency ${specifier}`);
        else if (
          !resolved.isExternalLibraryImport &&
          !resolved.resolvedFileName.endsWith(".d.ts")
        ) {
          if (
            inside(resolved.resolvedFileName, app) ||
            inside(resolved.resolvedFileName, contracts) ||
            inside(resolved.resolvedFileName, motion) ||
            isPortable(resolved.resolvedFileName)
          ) {
            visitFile(resolved.resolvedFileName);
          } else errors.push(`${path.relative(root, file)}: nonportable import ${specifier}`);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}

for (const file of parsed.fileNames.filter((file) => inside(file, path.join(app, "src"))))
  visitFile(file);
if (errors.length) {
  process.stderr.write(`${errors.join("\n")}\n`);
  process.exitCode = 1;
} else process.stdout.write(`Mobile dependency boundaries passed (${seen.size} files).\n`);
