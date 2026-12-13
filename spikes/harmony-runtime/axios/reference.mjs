import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { readFileSync, openSync, readSync, closeSync } from "node:fs";
import ts from "typescript";

const fd = openSync(process.argv[2], "r");
const buffer = Buffer.alloc(512 * 1024);
let length = 0;
try {
  while (length < buffer.length) {
    const n = readSync(fd, buffer, length, buffer.length - length, null);
    if (!n) break;
    length += n;
  }
} finally {
  closeSync(fd);
}
const bytes = buffer.subarray(0, length);
const digest = createHash("sha256").update(bytes).digest("hex");
assert.equal(
  digest,
  "4cad2ac9f85db7671c140ad6ce298ae052b147b70addddb102a6825b5804d349",
  "Unexpected Axios bundle digest",
);
const context = vm.createContext(
  {
    AbortController,
    URLSearchParams,
    URL,
    setTimeout,
    clearTimeout,
    queueMicrotask,
  },
  { codeGeneration: { strings: false, wasm: false } },
);
const run = (text) => vm.runInContext(text, context, { timeout: 3000 });
run("const module = {exports:{}};\n" + bytes.toString("utf8"));
const source = readFileSync(new URL("transport.ets", import.meta.url), "utf8");
const start = source.indexOf("class Payload");
const end = source.indexOf("@Entry");
const body = source.slice(
  source.indexOf("async runCases()"),
  source.indexOf("aboutToAppear()"),
);
const code = ts.transpileModule(
  source.slice(start, end) +
    "\n" +
    body.replace("async runCases()", "async function runCases()") +
    "\nreturn runCases()",
  { compilerOptions: { target: ts.ScriptTarget.ES2022 } },
).outputText;
const actual = JSON.parse(
  await run(
    "(async (axios, AxiosHeaders) => {" +
      code +
      "})(module.exports,module.exports.AxiosHeaders).then(JSON.stringify)",
  ),
);
assert.deepEqual(actual, [
  "request",
  "adapter:get",
  "response",
  "get:8",
  "request",
  "adapter:post",
  "json:true",
  "response",
  "post:8",
  "request",
  "cancel:true",
]);
console.log(JSON.stringify(actual));
