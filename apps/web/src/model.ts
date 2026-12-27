import type {
  ApiAssessment,
  AssessmentReport,
  Finding,
  ScanReport,
} from "@arkcompat/contracts";
import validate from "../dist/validator.mjs";
import validateAssessment from "../dist/assessment-validator.mjs";

export const maxReportBytes = 8 * 1024 * 1024;
export const maxVisibleRows = 1000;

export type LoadedReport =
  | { kind: "scan"; report: ScanReport }
  | { kind: "assessment"; report: AssessmentReport };

export function parseReport(text: string): ScanReport {
  if (new TextEncoder().encode(text).byteLength > maxReportBytes)
    throw new Error("Report exceeds 8 MiB limit");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Report must match ArkCompat schema 0.12.0");
  }
  if (!validate(data))
    throw new Error("Report must match ArkCompat schema 0.12.0");
  return data;
}

export function parseAnyReport(text: string): LoadedReport {
  if (new TextEncoder().encode(text).byteLength > maxReportBytes)
    throw new Error("Report exceeds 8 MiB limit");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      "Report must match ArkCompat scan schema 0.12.0 or assessment schema 0.1.0",
    );
  }
  if (validate(data)) return { kind: "scan", report: data };
  if (validateAssessment(data)) return { kind: "assessment", report: data };
  throw new Error(
    "Report must match ArkCompat scan schema 0.12.0 or assessment schema 0.1.0",
  );
}

export function filterFindings(
  findings: Finding[],
  query: string,
  rule: string,
): Finding[] {
  const search = query.trim().toLowerCase();
  return findings.filter(
    (finding) =>
      (rule === "all" || finding.ruleId === rule) &&
      [
        finding.id,
        finding.ruleId,
        finding.status,
        finding.location.path,
        finding.explanation,
        ...finding.evidence.map(
          (e) => `${e.kind}: ${e.value ?? "(unresolved)"}`,
        ),
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
}

export function filterApiAssessments(
  apis: ApiAssessment[],
  query: string,
  status: string,
): ApiAssessment[] {
  const search = query.trim().toLowerCase();
  return apis.filter(
    (api) =>
      (status === "all" || api.status === status) &&
      [
        api.status,
        api.module,
        api.path.join("."),
        api.ruleId ?? "",
        api.reason ?? "",
        api.rationale ?? "",
        api.location.path,
      ]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
}
