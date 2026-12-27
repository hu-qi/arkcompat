declare module "*/validator.mjs" {
  export default function validate(
    data: unknown,
  ): data is import("@arkcompat/contracts").ScanReport;
}
declare module "*/assessment-validator.mjs" {
  export default function validateAssessment(
    data: unknown,
  ): data is import("@arkcompat/contracts").AssessmentReport;
}
