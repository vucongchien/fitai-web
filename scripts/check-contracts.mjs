import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const backend = path.resolve(process.env.FITAI_BACKEND_DIR ?? path.join(root, "../gym-companion"));
const lock = JSON.parse(fs.readFileSync(path.join(root, "contracts.lock.json"), "utf8"));
const revision = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: backend,
  encoding: "utf8",
}).trim();
if (revision !== lock.revision)
  throw new Error(`Backend revision differs from contracts.lock.json: ${revision}`);
const dirty = execFileSync("git", ["status", "--porcelain", "--", "proto"], {
  cwd: backend,
  encoding: "utf8",
});
if (dirty.trim())
  throw new Error("Backend proto has uncommitted changes; pin its committed revision first");
const generator = JSON.parse(
  fs.readFileSync(path.join(root, "node_modules/@bufbuild/protoc-gen-es/package.json"), "utf8"),
);
if (generator.version !== lock.generator)
  throw new Error("Contract generator differs from contracts.lock.json");
const temporary = fs.mkdtempSync(path.join(os.tmpdir(), "fitai-contracts-"));
const output = path.join(temporary, "generated");
const template = path.join(temporary, "buf.gen.json");
fs.writeFileSync(
  template,
  JSON.stringify({
    version: "v2",
    plugins: [
      {
        local: [
          process.execPath,
          path.join(root, "node_modules/@bufbuild/protoc-gen-es/bin/protoc-gen-es"),
        ],
        out: output,
        opt: ["target=ts"],
        include_imports: true,
      },
    ],
  }),
);

function files(directory) {
  return fs
    .readdirSync(directory, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? files(path.join(directory, entry.name))
        : [path.join(directory, entry.name)],
    );
}

try {
  execFileSync(
    process.execPath,
    [
      path.join(root, "node_modules/@bufbuild/buf/bin/buf"),
      "generate",
      path.join(backend, "proto"),
      "--template",
      template,
    ],
    { cwd: root, stdio: "inherit" },
  );
  const committed = path.join(root, "src/shared/api/gen");
  const generatedNames = files(output)
    .map((file) => path.relative(output, file))
    .sort();
  const committedNames = files(committed)
    .map((file) => path.relative(committed, file))
    .sort();
  const normalize = (file) =>
    fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n").trimEnd() + "\n";
  if (process.argv.includes("--write")) {
    for (const file of generatedNames) {
      const destination = path.join(committed, file);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      const content = normalize(path.join(output, file));
      if (
        !fs.existsSync(destination) ||
        fs.readFileSync(destination, "utf8").replaceAll("\r\n", "\n") !== content
      ) {
        fs.writeFileSync(destination, content);
      }
    }
    for (const file of committedNames.filter((file) => !generatedNames.includes(file))) {
      fs.unlinkSync(path.join(committed, file));
    }
    process.stdout.write(
      `Synchronized ${generatedNames.length} contracts from ${lock.revision}.\n`,
    );
  } else {
    if (JSON.stringify(generatedNames) !== JSON.stringify(committedNames)) {
      const missing = generatedNames.filter((file) => !committedNames.includes(file));
      const extra = committedNames.filter((file) => !generatedNames.includes(file));
      throw new Error(
        `Generated contract file list differs; missing: ${missing.join(", ")}; extra: ${extra.join(", ")}`,
      );
    }
    const changed = generatedNames.filter(
      (file) => normalize(path.join(output, file)) !== normalize(path.join(committed, file)),
    );
    if (changed.length) throw new Error(`Generated contracts differ: ${changed.join(", ")}`);
    process.stdout.write(
      `Contracts match ${lock.repository}@${lock.revision} (${generatedNames.length} files).\n`,
    );
  }
} finally {
  const relative = path.relative(os.tmpdir(), temporary);
  if (!relative.startsWith("fitai-contracts-") || relative.includes(path.sep))
    throw new Error("Invalid temporary path");
  fs.rmSync(temporary, { recursive: true, force: true });
}
