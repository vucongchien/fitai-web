import { fileURLToPath } from "node:url";

import crossSpawn from "cross-spawn";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const run = (command, args, stdio = "inherit") =>
  crossSpawn.sync(command, args, { cwd, shell: false, stdio });
const pythonOptions = [
  ["python3"],
  ["python"],
  ...(process.platform === "win32" ? [["py", "-3"]] : []),
];
const python = pythonOptions.find(
  ([command, ...args]) =>
    run(command, [...args, "-c", "import sys; sys.exit(sys.version_info.major != 3)"], "ignore")
      .status === 0,
);
if (!python) throw new Error("Python 3 is required for the Android build checks.");
const checks = [
  ["pnpm", "--filter", "@fitai/mobile", "exec", "expo", "install", "--check"],
  ["pnpm", "audit:mobile"],
  ["pnpm", "exec", "oxlint", "--quiet", "apps/mobile/src", "tests/mobile"],
  ["pnpm", "typecheck:mobile"],
  ["pnpm", "test:mobile"],
  [...python, "-m", "unittest", "discover", "-s", "tests/mobile", "-p", "test_*.py"],
  ["pnpm", "--filter", "@fitai/mobile", "export:android"],
];

for (const [index, [command, ...args]] of checks.entries()) {
  process.stdout.write(
    `\n[mobile ${index + 1}/${checks.length}] ${[command, ...args].join(" ")}\n`,
  );
  const result = run(command, args);
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
