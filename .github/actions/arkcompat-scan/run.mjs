import { spawnSync } from "node:child_process";
import {
  appendFileSync,
  lstatSync,
  mkdtempSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

class ActionError extends Error {}
const pathError = "project must be a relative directory inside the workspace.";
function projectDirectory(workspace, project) {
  try {
    if (
      !project ||
      project.length > 1024 ||
      isAbsolute(project) ||
      /[\\:\u0000-\u001f\u007f]/.test(project)
    )
      throw new Error();
    const root = realpathSync(workspace);
    let candidate = root;
    for (const component of project === "." ? [] : project.split("/")) {
      if (!component || component === "." || component === "..")
        throw new Error();
      candidate = join(candidate, component);
      if (lstatSync(candidate).isSymbolicLink()) throw new Error();
    }
    const path = realpathSync(candidate);
    const rel = relative(root, path);
    if (
      rel === ".." ||
      rel.startsWith(`..${sep}`) ||
      isAbsolute(rel) ||
      !statSync(path).isDirectory()
    )
      throw new Error();
    return path;
  } catch {
    throw new ActionError(pathError);
  }
}

try {
  const {
    GITHUB_WORKSPACE: workspace,
    GITHUB_OUTPUT: output,
    RUNNER_TEMP: temp,
    ARKCOMPAT_SCAN_PROJECT: project,
    ARKCOMPAT_SCAN_RUNTIME: runtime,
    ARKCOMPAT_SCAN_RELEASE: release,
    ARKCOMPAT_SCAN_API_LEVEL: apiLevel,
    ARKCOMPAT_SCAN_MODE: rawMode,
    ARKCOMPAT_SCAN_FORMAT: rawFormat,
    ARKCOMPAT_SCAN_LANG: rawLang,
    ARKCOMPAT_SCAN_EXCLUDE: rawExclude,
    ARKCOMPAT_FAIL_ON_INCOMPATIBLE: rawFailOnIncompatible,
  } = process.env;
  if (!workspace || !output || !temp)
    throw new ActionError("missing GitHub Actions runner context.");
  if (!runtime || !release)
    throw new ActionError("runtime and release inputs are required.");
  const mode = rawMode || "scan";
  if (mode !== "scan" && mode !== "assess")
    throw new ActionError("mode must be scan or assess.");
  const format = rawFormat || "json";
  if (
    format !== "json" &&
    format !== "markdown" &&
    format !== "sarif" &&
    (mode !== "assess" || format !== "summary")
  )
    throw new ActionError("unsupported format for selected mode.");
  const lang = rawLang || "en";
  if (lang !== "en" && lang !== "zh-CN")
    throw new ActionError("lang must be en or zh-CN.");
  const failOnIncompatible = (rawFailOnIncompatible || "false") === "true";
  if (
    rawFailOnIncompatible &&
    rawFailOnIncompatible !== "true" &&
    rawFailOnIncompatible !== "false"
  )
    throw new ActionError("fail-on-incompatible must be true or false.");
  const excludes = (rawExclude || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  for (const entry of excludes) {
    if (
      entry.length > 128 ||
      isAbsolute(entry) ||
      /[\\:\u0000-\u001f\u007f]/.test(entry) ||
      entry.split("/").some((part) => !part || part === "." || part === "..")
    )
      throw new ActionError("exclude entries must be relative safe paths.");
  }
  const cli = fileURLToPath(
    new URL("../../../apps/cli/dist/index.js", import.meta.url),
  );
  const path = projectDirectory(workspace, project);
  const args = [cli, mode, path, "--runtime", runtime, "--release", release];
  if (apiLevel) args.push("--api-level", apiLevel);
  for (const entry of excludes) args.push("--exclude", entry);
  if (mode === "assess" || format !== "json") {
    args.push("--format", format);
    if (format === "markdown" || format === "summary")
      args.push("--lang", lang);
  }
  const result = spawnSync(process.execPath, args, {
    encoding: "utf8",
    timeout: 120000,
    maxBuffer: 64 * 1024 * 1024,
    killSignal: "SIGKILL",
    stdio: ["ignore", "pipe", "pipe"],
  });
  if (result.status !== 0 || result.error)
    throw new ActionError(
      `${mode} failed; check target, project inputs and scan limits locally.`,
    );
  let incompatibleCount;
  if (mode === "scan" && format === "json") {
    const report = JSON.parse(result.stdout);
    if (
      report.snapshots?.rules !== "none" ||
      report.snapshots?.knowledge !== "none"
    )
      throw new ActionError("unexpected rules or knowledge snapshot.");
  } else if (mode === "assess" && format === "json") {
    const report = JSON.parse(result.stdout);
    if (
      report?.schemaVersion !== "0.1.0" ||
      typeof report.summary?.apis?.incompatible !== "number"
    )
      throw new ActionError("unexpected assessment report shape.");
    incompatibleCount = report.summary.apis.incompatible;
  }
  const directory = mkdtempSync(join(realpathSync(temp), "arkcompat-scan-"));
  const ext = format === "json" ? "json" : format === "sarif" ? "sarif" : "md";
  const reportPath = join(directory, `report.${ext}`);
  if (/[\r\n]/.test(reportPath))
    throw new ActionError("invalid runner output path.");
  writeFileSync(reportPath, result.stdout, { flag: "wx", mode: 0o600 });
  appendFileSync(output, `report-path=${reportPath}\n`, { flag: "a" });
  if (incompatibleCount !== undefined) {
    appendFileSync(output, `incompatible-count=${incompatibleCount}\n`, {
      flag: "a",
    });
    if (failOnIncompatible && incompatibleCount > 0) {
      throw new ActionError(
        `assessment found ${incompatibleCount} incompatible API usage(s).`,
      );
    }
  }
} catch (error) {
  console.error(
    `ArkCompat: ${error instanceof ActionError ? error.message : "could not create the canonical runner report."}`,
  );
  process.exitCode = 1;
}
