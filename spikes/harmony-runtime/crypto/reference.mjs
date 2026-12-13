import fs from "node:fs";
import crypto from "node:crypto";
import assert from "node:assert/strict";
import vm from "node:vm";

const lib = fs.readFileSync("crypto-js.cjs");
assert.equal(
  crypto.createHash("sha256").update(lib).digest("hex"),
  "ee02257ffbaf0a9b481c7039b0f3bb20c360c9674fe4be8b38ae709b2ea59bbe",
);
const context = vm.createContext(
  {},
  { codeGeneration: { strings: false, wasm: false } },
);
const run = (code) => vm.runInContext(code, context, { timeout: 2000 });
run(lib.toString("utf8"));
const cases = fs
  .readFileSync("Cases.ets", "utf8")
  .replace("import CryptoJS from '@ohos/crypto-js'", "")
  .replace("export function", "function")
  .replaceAll(": string[]", "");
const actual = JSON.parse(run(cases + "\nJSON.stringify(observe())"));
const expected = JSON.parse(fs.readFileSync("expected.json", "utf8"));
assert.equal(actual.length, 20);
assert.deepStrictEqual(actual, expected);
const modified = actual.slice();
modified[13] = modified[13].replace(/^./, (c) => (c === "0" ? "1" : "0"));
assert.notDeepStrictEqual(modified, expected);
console.log(
  "Node",
  process.version,
  "20/20 match, altered ciphertext rejected",
);
