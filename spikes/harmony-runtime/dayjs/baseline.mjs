import { deepStrictEqual } from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const versions = new Map([
  [
    "1.11.13",
    "9cfdb93f38afcf2d076abecd66d32bfd3383cdf1967654ebc26a26605daf4173",
  ],
  [
    "1.11.23",
    "0198dd0b1f760cded169c7e7ff7eaf56bc36c4c22c7c9b7c683e59437ed8700e",
  ],
]);
const version = process.argv[2];
const chunks = [];
let size = 0;
for await (const chunk of process.stdin) {
  size += chunk.length;
  if (size > 8192) throw new Error("Day.js module exceeds size limit");
  chunks.push(chunk);
}
const bytes = Buffer.concat(chunks);
if (
  !versions.has(version) ||
  createHash("sha256").update(bytes).digest("hex") !== versions.get(version)
)
  throw new Error("Unexpected Day.js version or module digest");
const read = (name) => readFileSync(new URL(name, import.meta.url), "utf8");
const body = ts.transpileModule(read("Cases.ets"), {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
}).outputText;
const context = vm.createContext(
  {},
  { codeGeneration: { strings: false, wasm: false } },
);
const run = (code) => vm.runInContext(code, context, { timeout: 2000 });
run(bytes.toString("utf8"));
run(
  'const exports = {}; const require = name => { if (name !== "dayjs") throw Error(); return dayjs; };',
);
run(body);
const results = JSON.parse(run("JSON.stringify(exports.observe())"));
deepStrictEqual(results, JSON.parse(read("expected.json")));
console.log(JSON.stringify({ node: process.version, version, results }));
