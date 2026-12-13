import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const evidence = JSON.parse(
  readFileSync(
    new URL(
      "../../../../docs/evidence/iab-upstream-2026-12-13.json",
      import.meta.url,
    ),
    "utf8",
  ),
);
const archive = readFileSync(0);
if (
  createHash("sha256").update(archive).digest("hex") !==
  evidence.npm.archiveSha256
)
  throw new Error("Unexpected IAB archive");

const dir = mkdtempSync(join(tmpdir(), "iab-codec-"));
try {
  execFileSync("tar", ["-xzf", "-", "-C", dir, "package/lib/cjs"], {
    input: archive,
  });
  const body = readFileSync(
    new URL("Cases.ets", import.meta.url),
    "utf8",
  ).replace("@ohos/ohos_iabtcf", "./package/lib/cjs/TCString.js");
  const compiled = ts.transpileModule(body, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText;
  writeFileSync(
    join(dir, "probe.cjs"),
    compiled + "\nconsole.log(JSON.stringify(exports.observe()));\n",
  );
  const output = execFileSync(process.execPath, ["probe.cjs"], {
    cwd: dir,
    timeout: 5000,
    encoding: "utf8",
  });
  console.log(
    JSON.stringify({ version: process.version, output: JSON.parse(output) }),
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
