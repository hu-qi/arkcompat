import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const script = "spikes/harmony-runtime/iab/http.mjs";
it("rejects substituted IAB modules before executing the transport probe", () => {
  const run = spawnSync(process.execPath, [script, script, script], {
    encoding: "utf8",
    timeout: 10000,
  });
  expect(run.status).toBe(1);
  expect(run.stderr).toContain("Unexpected IAB module");
  expect(run.stdout).toBe("");
});

it("keeps credential forwarding and JSON failure timing separate from successful calls", () => {
  const evidence = JSON.parse(
    readFileSync("docs/evidence/iab-http-2026-12-13.json", "utf8"),
  );
  const upstream = JSON.parse(
    readFileSync("docs/evidence/iab-upstream-2026-12-13.json", "utf8"),
  );
  expect(evidence.gitcodeCommit).toBe(upstream.commit);
  expect(evidence.archiveSha256).toBe(upstream.npm.archiveSha256);
  expect(evidence.probeSha256).toBe(
    createHash("sha256").update(readFileSync(script)).digest("hex"),
  );
  for (const transport of [evidence.npm, evidence.port]) {
    expect(transport.responses).toEqual([
      { ok: true },
      { ok: true },
      { ok: true },
    ]);
    expect(transport.requests.map((r: { method: string }) => r.method)).toEqual(
      ["GET", "GET", "POST"],
    );
    expect(transport.requests[2].body).toBe('{"sample":1}');
  }
  expect(
    evidence.npm.requests.map(
      (r: { withCredentials: boolean }) => r.withCredentials,
    ),
  ).toEqual([false, true, true]);
  expect(evidence.port.requests[0]).toEqual(evidence.port.requests[1]);
  expect(evidence.port.requests[2]).toEqual({
    method: "POST",
    readTimeout: 250,
    connectTimeout: 250,
    header: { "content-Type": "application/json" },
    body: '{"sample":1}',
  });
  expect(evidence.npm.circularBody).toBe("synchronous-throw");
  expect(evidence.port.circularBody).toBe("promise-rejection");
});
