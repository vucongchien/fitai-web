"""Exercise the actual workflow status gate and production branch condition."""

import ast
import os
import subprocess
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


class WorkflowGates(unittest.TestCase):
    def test_mobile_status_outcomes(self):
        source = (ROOT / ".github/workflows/mobile.yml").read_text(encoding="utf-8")
        block = source.split("\n  status:\n", 1)[1].split("\n        run: |\n", 1)[1]
        lines = block.splitlines()
        self.assertTrue(all(not line or line.startswith(" " * 10) for line in lines))
        script = "\n".join(line[10:] for line in lines)
        cases = [
            ("all required jobs pass", "success", "true", "true", "success", "success", "success", True),
            ("missing required check", "success", "true", "true", "skipped", "success", "success", False),
            ("missing native runtime", "success", "true", "true", "success", "success", "skipped", False),
            ("native runtime failed", "success", "true", "true", "success", "success", "failure", False),
            ("non-mobile change", "success", "false", "false", "skipped", "skipped", "skipped", True),
            ("detection failed", "failure", "false", "false", "skipped", "skipped", "skipped", False),
            ("unexpected native failure", "success", "false", "false", "skipped", "failure", "skipped", False),
            ("missing path output", "success", "", "", "skipped", "skipped", "skipped", False),
        ]
        for name, detect, mobile, native, check, build, runtime, allowed in cases:
            with self.subTest(name=name):
                values = dict(DETECT=detect, MOBILE_EXPECTED=mobile, NATIVE_EXPECTED=native,
                              CHECK=check, NATIVE=build, RUNTIME=runtime)
                shell = ["bash", "--noprofile", "--norc", "-e", "-o", "pipefail", "-c", script]
                command = (["wsl", "-e", "env", *[f"{key}={value}" for key, value in values.items()], *shell]
                           if os.name == "nt" else shell)
                result = subprocess.run(command, env={**os.environ, **values}, capture_output=True,
                                        text=True, timeout=20, check=False)
                self.assertEqual(result.returncode == 0, allowed, result.stderr)

    def test_feature_dispatch_cannot_enter_production_deploy(self):
        source = (ROOT / ".github/workflows/ci.yml").read_text(encoding="utf-8")
        job = source.split("\n  deploy-production:\n", 1)[1]
        condition = next(line.strip()[4:] for line in job.splitlines() if line.startswith("    if: "))
        expression = condition.replace("github.ref", "ref").replace("github.event_name", "event")
        tree = ast.parse(expression.replace("&&", " and ").replace("||", " or "), mode="eval")
        allowed_nodes = (ast.Expression, ast.BoolOp, ast.And, ast.Or, ast.Compare,
                         ast.Eq, ast.Name, ast.Load, ast.Constant)
        self.assertTrue(all(isinstance(node, allowed_nodes) for node in ast.walk(tree)))
        self.assertTrue(all(node.id in {"ref", "event"} for node in ast.walk(tree) if isinstance(node, ast.Name)))
        compiled = compile(tree, "production deployment condition", "eval")
        for ref, event, allowed in [
            ("refs/heads/feat/mobile-native-grpc", "workflow_dispatch", False),
            ("refs/pull/12/merge", "pull_request", False),
            ("refs/heads/dev", "push", False),
            ("refs/heads/main", "push", True),
            ("refs/heads/main", "workflow_dispatch", True),
        ]:
            with self.subTest(ref=ref, event=event):
                self.assertEqual(eval(compiled, {"__builtins__": {}}, dict(ref=ref, event=event)), allowed)


if __name__ == "__main__":
    unittest.main()
