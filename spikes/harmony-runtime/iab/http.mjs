import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const npmSha256 =
  "65f229cf097431ee24e05a42781c6df80794d5f7570dbf813ebcbb352b4ae2a8";
const portSha256 =
  "8ac806068dce601427b8f9e08919adcec81f5ca6aa814b57d66972613b596aa2";
function pinned(path, hash) {
  const bytes = readFileSync(path);
  if (digest(bytes) !== hash) throw new Error("Unexpected IAB module");
  return bytes.toString("utf8");
}
const npmCode = pinned(process.argv[2], npmSha256);
const portCode = pinned(process.argv[3], portSha256);
// Only the pinned wrappers run. Both synthetic transports return the same text.
const response = '{"ok":true}';
const xhrRequests = [];
class MockXHR {
  static DONE = 4;
  handlers = {};
  addEventListener(event, callback) {
    this.handlers[event] = callback;
  }
  open(method) {
    this.method = method;
  }
  send(body) {
    xhrRequests.push({
      method: this.method,
      withCredentials: this.withCredentials,
      timeout: this.timeout,
      body,
    });
    this.readyState = MockXHR.DONE;
    this.status = 200;
    this.response = response;
    this.handlers.load();
  }
}
const portRequests = [];
const http = {
  RequestMethod: { GET: "GET", POST: "POST" },
  HttpDataType: { STRING: 0 },
  createHttp: () => ({
    async request(_url, options) {
      const { extraData, ...rest } = options;
      portRequests.push({ ...rest, body: extraData ?? null });
      return {
        responseCode: 200,
        resultType: http.HttpDataType.STRING,
        result: response,
      };
    },
    destroy() {},
  }),
};
function kit(name) {
  if (name === "@kit.NetworkKit") return { http };
  if (name === "@kit.PerformanceAnalysisKit")
    return { hilog: { debug() {}, error() {} } };
  throw new Error("Unexpected kit");
}
async function observe(code, globals, requests) {
  const exports = {};
  runInNewContext(code, { exports, ...globals }, { timeout: 2000 });
  const { Json } = exports;
  const url = "https://example.invalid/test";
  const responses = [
    await Json.fetch(url, false),
    await Json.fetch(url, true),
    await Json.post(url, { sample: 1 }, true, 250),
  ];
  const cyclic = {};
  cyclic.self = cyclic;
  let circularBody;
  try {
    const pending = Json.post(url, cyclic);
    circularBody = await pending.then(
      () => "unexpected-success",
      () => "promise-rejection",
    );
  } catch {
    circularBody = "synchronous-throw";
  }
  return { requests, responses, circularBody };
}
const portJs = ts.transpileModule(portCode, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
  },
}).outputText;
const record = {
  issue: 4,
  scope:
    "Offline source comparison using simulated transports. No device run, cookies or network traffic.",
  node: process.version,
  typescript: ts.version,
  gitcodeCommit: "5419aba74b8d1769e88417607f8afd09ef6f8156",
  archiveSha256:
    "8ba1d11eaab8335e44ed30a2b217a40a661fbaee4f087ee941d4b173ce29c88b",
  npmSha256,
  portSha256,
  probeSha256: digest(readFileSync(new URL(import.meta.url))),
  npm: await observe(npmCode, { XMLHttpRequest: MockXHR }, xhrRequests),
  port: await observe(portJs, { require: kit }, portRequests),
};
console.log(JSON.stringify(record, null, 2));
