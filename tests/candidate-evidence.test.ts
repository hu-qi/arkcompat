import { createCipheriv, createHash, createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { importKnowledge } from "../packages/knowledge/src/index.js";

const snapshot = importKnowledge(
  readFileSync(
    "fixtures/developer/legacy-data/curated-provenance-snapshot.json",
    "utf8",
  ),
);
function evidence(name: string) {
  return JSON.parse(
    readFileSync("docs/evidence/" + name + "-2026-12-13.json", "utf8"),
  );
}
const phone = evidence("phone-api26");
const ports = evidence("missing-port-api20");
const upstream = evidence("iab-upstream");

it("links each candidate to the observed npm identity, including the corrected IAB upstream", () => {
  const versions = new Map([
    ["axios", "1.21.1"],
    ["crypto-js", "4.2.0"],
    ["dayjs", "1.11.23"],
    ["@iabtechlabtcf/core", "1.5.21"],
    ["sharp", "0.35.5"],
    ["zod", "4.6.7"],
  ]);
  expect(snapshot.records.map((r) => r.source.name).sort()).toEqual(
    [...versions.keys()].sort(),
  );
  for (const record of snapshot.records) {
    const name = record.source.name;
    const version = versions.get(name);
    const url =
      "https://registry.npmjs.org/" + encodeURIComponent(name) + "/" + version;
    expect(record.provenance).toContainEqual(
      expect.objectContaining({ url, sourceVersion: version }),
    );
    if (name === "@iabtechlabtcf/core") expect(upstream.npm.url).toBe(url);
    expect(record.review).toEqual({
      state: "candidate",
      reviewer: null,
      reviewedAt: null,
    });
  }
});

it("binds phone observations to the exact input archives and preserves counterexamples", () => {
  const axios = evidence("axios-api20-build");
  const iab = evidence("iab-codec");
  expect(phone.device.apiLevel).toBe(26);
  expect(phone.targetApiLevel).toBe(20);
  const inputs: Record<string, string> = {
    axios: axios.ohpm.archiveSha256,
    crypto: phone.cryptoReference["@ohos/crypto-js@2.0.6"],
    iab: upstream.build.harSha256,
    zod: ports.npm.find((item: { name: string }) => item.name === "zod")
      .archiveSha256,
  };
  for (const build of evidence("dayjs-api20-build").builds) {
    inputs["dayjs-" + build.version] = build.archiveSha256;
    expect(phone.runs["dayjs-" + build.version].output).toEqual(
      build.nodeResults,
    );
  }
  expect(Object.keys(inputs).sort()).toEqual(Object.keys(phone.runs).sort());
  for (const [id, hash] of Object.entries(inputs)) {
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(phone.runs[id].inputSha256).toBe(hash);
  }
  expect(axios.cancelToken.diagnostic).toContain("does not exist");
  expect(iab.harSha256).toBe(inputs.iab);
  expect(iab.archiveSha256).toBe(upstream.npm.archiveSha256);
  expect(
    iab.cases.filter(
      (_: string, i: number) => iab.phone.output[i] !== iab.node.output[i],
    ),
  ).toEqual(["unknown-segment"]);
  expect(ports.sharp.diagnostic).toContain("Unexpected token");
  expect(ports.sharp.attributeControl).toContain("Unexpected token");
});

it("recomputes all 20 recorded CryptoJS values with Node primitives and fixed public vectors", () => {
  const key = Buffer.from("000102030405060708090a0b0c0d0e0f", "hex");
  const iv = Buffer.from("101112131415161718191a1b1c1d1e1f", "hex");
  const expected = ["", "abc", "兼容性🔑", "a".repeat(64)].flatMap(
    (message) => {
      const cipher = createCipheriv("aes-128-cbc", key, iv);
      return [
        createHash("md5").update(message).digest("hex"),
        createHash("sha1").update(message).digest("hex"),
        createHmac("sha256", "test-only").update(message).digest("hex"),
        Buffer.concat([
          cipher.update(message, "utf8"),
          cipher.final(),
        ]).toString("hex"),
        message,
      ];
    },
  );
  expect(phone.runs.crypto.output).toEqual(expected);
});
