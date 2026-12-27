import { parentPort, workerData } from "node:worker_threads";
import {
  assessReport,
  collectTsconfigAliasPatterns,
  scanProject,
} from "@arkcompat/core";
import { loadKnowledgeStore } from "@arkcompat/knowledge";
import type { TargetProfile } from "@arkcompat/contracts";

const {
  mode = "scan",
  path,
  target,
  exclude,
  maxReportBytes,
  rulesText,
  knowledgePath,
  knowledgeAsOf,
} = workerData as {
  mode?: "scan" | "assess";
  path: string;
  target: TargetProfile;
  exclude?: string[];
  maxReportBytes: number;
  rulesText?: string;
  knowledgePath?: string;
  knowledgeAsOf?: string;
};
try {
  const report = await scanProject(
    path,
    target,
    exclude?.length ? { exclude } : {},
  );
  if (mode === "assess") {
    const knowledge =
      knowledgePath && knowledgeAsOf
        ? await loadKnowledgeStore(knowledgePath, knowledgeAsOf)
        : undefined;
    const tsconfigAliases = collectTsconfigAliasPatterns(path);
    const assessment = assessReport(report, {
      ...(rulesText === undefined ? {} : { rulesText }),
      ...(knowledge === undefined ? {} : { knowledge, asOf: knowledgeAsOf! }),
      ...(tsconfigAliases.length ? { tsconfigAliases } : {}),
      enableHeuristics: true,
      projectDir: path,
    });
    parentPort!.postMessage({ assessment });
  } else if (
    Buffer.byteLength(JSON.stringify(report), "utf8") > maxReportBytes
  ) {
    parentPort!.postMessage({ error: "Report size limit exceeded." });
  } else {
    parentPort!.postMessage({ report });
  }
} catch {
  // Core/filesystem/parser errors may contain source paths or package payloads.
  parentPort!.postMessage({
    error:
      mode === "assess"
        ? "Assessment failed; check project inputs and documented scan limits locally."
        : "Scan failed; check project inputs and documented scan limits locally.",
  });
}
