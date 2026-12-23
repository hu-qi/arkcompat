#!/usr/bin/env node
/**
 * Reproducible offline extractor for HarmonyOS compatibility data sources:
 *   1. Node.js built-in modules (`node:module` `builtinModules`, 68 modules)
 *   2. Web / DOM globals (TypeScript `lib.dom.d.ts` AST)
 *   3. Local DevEco SDK `.d.ts` / `.d.ets` declarations (cumulative @since,
 *      @deprecated since, @useinstead, @permission, @syscap, Kit exports)
 *
 * Outputs (deterministic, zero network access, never executes scripts):
 *   - data/catalog/node-builtins-index.json
 *   - data/catalog/web-dom-globals-index.json
 *   - data/catalog/harmonyos-sdk-apis.json
 *   - data/rules/harmonyos-api-rules.json
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { builtinModules } from "node:module";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULT_SDK_ROOT =
  process.env.DEVECO_SDK_HOME ??
  "/Applications/DevEco-Studio.app/Contents/sdk/default";

// Exact version list observed on developer.huawei.com API reference filter.
const OFFICIAL_API_VERSIONS = [
  "5.0.0(12)",
  "5.0.1(13)",
  "5.0.2(14)",
  "5.0.3(15)",
  "5.0.4(16)",
  "5.0.5(17)",
  "5.1.0(18)",
  "5.1.1(19)",
  "6.0.0(20)",
  "6.0.1(21)",
  "6.0.2(22)",
  "6.1.0(23)",
  "6.1.1(24)",
  "26.0.0",
  "26.0.1",
];

const NODE_BUILTIN_GUIDANCE = {
  fs: {
    classification: "incompatible",
    severity: "critical",
    action: "Replace filesystem calls with @kit.CoreFileKit (@ohos.file.fs).",
    kit: "@kit.CoreFileKit",
    note: "Node.js filesystem module is unavailable in ArkTS/ArkWeb sandboxes.",
  },
  "fs/promises": {
    classification: "incompatible",
    severity: "critical",
    action:
      "Replace async filesystem calls with @kit.CoreFileKit (@ohos.file.fs).",
    kit: "@kit.CoreFileKit",
    note: "Node.js fs/promises module is unavailable in ArkTS/ArkWeb sandboxes.",
  },
  child_process: {
    classification: "incompatible",
    severity: "critical",
    action:
      "Remove subprocess spawning or move CLI/build tooling out of the app runtime.",
    kit: null,
    note: "Arbitrary subprocess execution is unsupported in sandboxed HarmonyOS apps.",
  },
  cluster: {
    classification: "incompatible",
    severity: "critical",
    action:
      "Remove multi-process clustering; use @kit.ArkTS taskpool or worker for concurrency.",
    kit: "@kit.ArkTS",
    note: "Multi-process clustering via Node.js cluster is unsupported.",
  },
  worker_threads: {
    classification: "incompatible",
    severity: "high",
    action: "Migrate background threads to @kit.ArkTS taskpool or Worker APIs.",
    kit: "@kit.ArkTS",
    note: "Node.js worker_threads module is unavailable in ArkTS/ArkWeb.",
  },
  http: {
    classification: "incompatible",
    severity: "high",
    action:
      "Replace HTTP client/server calls with @kit.NetworkKit (@ohos.net.http) or @kit.RemoteCommunicationKit.",
    kit: "@kit.NetworkKit",
    note: "Node.js http built-in is unavailable; declare ohos.permission.INTERNET for network access.",
  },
  https: {
    classification: "incompatible",
    severity: "high",
    action:
      "Replace HTTPS calls with @kit.NetworkKit (@ohos.net.http) or @kit.RemoteCommunicationKit.",
    kit: "@kit.NetworkKit",
    note: "Node.js https built-in is unavailable; declare ohos.permission.INTERNET.",
  },
  http2: {
    classification: "incompatible",
    severity: "high",
    action:
      "Migrate HTTP/2 requests to @kit.RemoteCommunicationKit or @kit.NetworkKit.",
    kit: "@kit.RemoteCommunicationKit",
    note: "Node.js http2 built-in is unavailable in ArkTS/ArkWeb.",
  },
  net: {
    classification: "incompatible",
    severity: "high",
    action:
      "Migrate TCP/IPC sockets to @kit.NetworkKit (@ohos.net.socket) or @kit.IPCKit.",
    kit: "@kit.NetworkKit",
    note: "Node.js net TCP/IPC socket module is unavailable.",
  },
  tls: {
    classification: "incompatible",
    severity: "high",
    action:
      "Use @kit.NetworkKit (@ohos.net.socket TLSSocket) or @kit.DeviceCertificateKit.",
    kit: "@kit.NetworkKit",
    note: "Node.js tls built-in is unavailable in ArkTS/ArkWeb.",
  },
  dgram: {
    classification: "incompatible",
    severity: "high",
    action:
      "Migrate UDP sockets to @kit.NetworkKit (@ohos.net.socket UDPSocket).",
    kit: "@kit.NetworkKit",
    note: "Node.js dgram UDP module is unavailable.",
  },
  dns: {
    classification: "incompatible",
    severity: "high",
    action:
      "Use @kit.NetworkKit (@ohos.net.connection getAddressesByName) for DNS lookup.",
    kit: "@kit.NetworkKit",
    note: "Node.js dns module is unavailable.",
  },
  "dns/promises": {
    classification: "incompatible",
    severity: "high",
    action:
      "Use @kit.NetworkKit (@ohos.net.connection getAddressesByName) for DNS lookup.",
    kit: "@kit.NetworkKit",
    note: "Node.js dns/promises module is unavailable.",
  },
  crypto: {
    classification: "incompatible",
    severity: "high",
    action:
      "Replace Node.js crypto with @kit.CryptoArchitectureKit (@ohos.security.cryptoFramework) or @ohos/crypto-js.",
    kit: "@kit.CryptoArchitectureKit",
    note: "Node.js crypto built-in is unavailable in ArkTS.",
  },
  zlib: {
    classification: "incompatible",
    severity: "high",
    action:
      "Use @kit.BasicServicesKit (@ohos.zlib) or a JS-interop verified zlib library such as pako.",
    kit: "@kit.BasicServicesKit",
    note: "Node.js zlib native binding is unavailable.",
  },
  os: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Replace OS queries with @kit.BasicServicesKit (@ohos.deviceInfo / @ohos.systemDateTime).",
    kit: "@kit.BasicServicesKit",
    note: "Node.js os module is unavailable in HarmonyOS app runtimes.",
  },
  path: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Use pure-JS path helpers or AbilityContext sandbox path properties (@kit.AbilityKit).",
    kit: "@kit.AbilityKit",
    note: "Node.js path built-in is not provided natively in ArkTS.",
  },
  "path/posix": {
    classification: "incompatible",
    severity: "medium",
    action: "Use pure-JS POSIX path utilities without Node.js built-ins.",
    kit: null,
    note: "Node.js path/posix built-in is unavailable.",
  },
  "path/win32": {
    classification: "incompatible",
    severity: "medium",
    action: "Remove Windows path logic or replace with pure-JS path helpers.",
    kit: null,
    note: "Node.js path/win32 built-in is unavailable.",
  },
  buffer: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Use ECMAScript Uint8Array/ArrayBuffer or @kit.ArkTS util.TextEncoder/TextDecoder.",
    kit: "@kit.ArkTS",
    note: "Node.js buffer built-in is not provided natively in ArkTS.",
  },
  stream: {
    classification: "incompatible",
    severity: "high",
    action:
      "Use @kit.ArkTS (@ohos.util.stream) or Web/pure-JS stream abstractions.",
    kit: "@kit.ArkTS",
    note: "Node.js stream built-in is unavailable in ArkTS.",
  },
  "stream/consumers": {
    classification: "incompatible",
    severity: "high",
    action:
      "Replace with @kit.ArkTS (@ohos.util.stream) or ArrayBuffer helpers.",
    kit: "@kit.ArkTS",
    note: "Node.js stream/consumers built-in is unavailable.",
  },
  "stream/promises": {
    classification: "incompatible",
    severity: "high",
    action: "Replace with @kit.ArkTS (@ohos.util.stream) async pipelines.",
    kit: "@kit.ArkTS",
    note: "Node.js stream/promises built-in is unavailable.",
  },
  "stream/web": {
    classification: "conditional",
    severity: "medium",
    action:
      "Verify Web Streams polyfill or use @kit.ArkTS (@ohos.util.stream) in ArkTS.",
    kit: "@kit.ArkTS",
    note: "Node.js stream/web built-in module specifier is unavailable in ArkTS.",
  },
  string_decoder: {
    classification: "incompatible",
    severity: "medium",
    action: "Use @kit.ArkTS util.TextDecoder for incremental UTF-8 decoding.",
    kit: "@kit.ArkTS",
    note: "Node.js string_decoder built-in is unavailable.",
  },
  util: {
    classification: "incompatible",
    severity: "medium",
    action: "Use @kit.ArkTS (@ohos.util) equivalents or pure-JS helpers.",
    kit: "@kit.ArkTS",
    note: "Node.js util built-in differs from HarmonyOS @ohos.util.",
  },
  "util/types": {
    classification: "incompatible",
    severity: "medium",
    action: "Replace with standard ECMAScript runtime type checks.",
    kit: "@kit.ArkTS",
    note: "Node.js util/types built-in is unavailable.",
  },
  url: {
    classification: "incompatible",
    severity: "medium",
    action: "Use @kit.ArkTS (@ohos.url) or standard URL/URLSearchParams.",
    kit: "@kit.ArkTS",
    note: "Node.js url built-in is unavailable; migrate to @ohos.url.",
  },
  querystring: {
    classification: "incompatible",
    severity: "medium",
    action: "Use @kit.ArkTS (@ohos.url URLParams) or pure-JS qs helpers.",
    kit: "@kit.ArkTS",
    note: "Node.js querystring built-in is unavailable.",
  },
  events: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Use @kit.BasicServicesKit (@ohos.events.emitter) or a pure-JS event emitter.",
    kit: "@kit.BasicServicesKit",
    note: "Node.js events built-in is unavailable natively.",
  },
  process: {
    classification: "incompatible",
    severity: "high",
    action:
      "Replace with @kit.AbilityKit AbilityContext or @kit.BasicServicesKit APIs.",
    kit: "@kit.AbilityKit",
    note: "Node.js process built-in module is unavailable.",
  },
  perf_hooks: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Use @kit.PerformanceAnalysisKit (@ohos.hiTraceMeter) or @ohos.systemDateTime.",
    kit: "@kit.PerformanceAnalysisKit",
    note: "Node.js perf_hooks is unavailable in ArkTS.",
  },
  readline: {
    classification: "incompatible",
    severity: "medium",
    action: "Remove interactive stdin/stdout readline code from app runtime.",
    kit: null,
    note: "Node.js readline TTY interface is unavailable.",
  },
  "readline/promises": {
    classification: "incompatible",
    severity: "medium",
    action: "Remove interactive stdin/stdout readline code from app runtime.",
    kit: null,
    note: "Node.js readline/promises TTY interface is unavailable.",
  },
  tty: {
    classification: "incompatible",
    severity: "medium",
    action: "Remove TTY terminal assumptions from HarmonyOS app code.",
    kit: null,
    note: "Node.js tty module is unavailable.",
  },
  timers: {
    classification: "conditional",
    severity: "low",
    action:
      "Use global setTimeout/setInterval/clearTimeout/clearInterval directly instead of importing timers.",
    kit: null,
    note: "Node.js timers module specifier is unavailable; global timer functions exist in ArkTS.",
  },
  "timers/promises": {
    classification: "incompatible",
    severity: "medium",
    action:
      "Wrap global setTimeout in a Promise helper instead of importing timers/promises.",
    kit: null,
    note: "Node.js timers/promises built-in is unavailable.",
  },
  assert: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Replace with @ohos/hypium assertions in tests or lightweight runtime guard helpers.",
    kit: null,
    note: "Node.js assert built-in is unavailable in ArkTS runtime.",
  },
  "assert/strict": {
    classification: "incompatible",
    severity: "medium",
    action:
      "Replace with @ohos/hypium assertions in tests or lightweight runtime guard helpers.",
    kit: null,
    note: "Node.js assert/strict built-in is unavailable.",
  },
  console: {
    classification: "conditional",
    severity: "low",
    action:
      "Use global console or @kit.PerformanceAnalysisKit (@ohos.hilog) without importing node:console.",
    kit: "@kit.PerformanceAnalysisKit",
    note: "Global console is available, but importing the Node.js console module specifier is unsupported.",
  },
  module: {
    classification: "incompatible",
    severity: "high",
    action:
      "Remove dynamic CommonJS module loader hooks; ArkCompiler requires static module graphs.",
    kit: null,
    note: "Node.js module loader API is unsupported.",
  },
  vm: {
    classification: "incompatible",
    severity: "critical",
    action:
      "Remove dynamic script evaluation via node:vm; ArkTS apps forbid arbitrary VM sandboxes.",
    kit: null,
    note: "Node.js vm module is unsupported in HarmonyOS apps.",
  },
  v8: {
    classification: "incompatible",
    severity: "high",
    action:
      "Remove V8-specific APIs; HarmonyOS ArkTS executes on ArkCompiler/ArkTS runtime.",
    kit: "@kit.PerformanceAnalysisKit",
    note: "Node.js v8 runtime introspection API is unavailable.",
  },
  inspector: {
    classification: "incompatible",
    severity: "high",
    action: "Remove Node.js inspector calls from production app code.",
    kit: null,
    note: "Node.js inspector debugging protocol module is unavailable.",
  },
  "inspector/promises": {
    classification: "incompatible",
    severity: "high",
    action: "Remove Node.js inspector/promises calls from app code.",
    kit: null,
    note: "Node.js inspector/promises module is unavailable.",
  },
  wasi: {
    classification: "incompatible",
    severity: "high",
    action:
      "Remove Node.js WASI host imports; evaluate HarmonyOS N-API or ArkTS native port.",
    kit: null,
    note: "Node.js wasi host module is unavailable.",
  },
  async_hooks: {
    classification: "incompatible",
    severity: "high",
    action: "Remove Node.js async_hooks; pass context explicitly.",
    kit: null,
    note: "Node.js async_hooks is unavailable in ArkTS.",
  },
  diagnostics_channel: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Use @kit.PerformanceAnalysisKit (@ohos.hiAppEvent / @ohos.hilog) or remove Node instrumentation.",
    kit: "@kit.PerformanceAnalysisKit",
    note: "Node.js diagnostics_channel is unavailable.",
  },
  trace_events: {
    classification: "incompatible",
    severity: "medium",
    action: "Use @kit.PerformanceAnalysisKit (@ohos.hiTraceMeter).",
    kit: "@kit.PerformanceAnalysisKit",
    note: "Node.js trace_events is unavailable.",
  },
  repl: {
    classification: "incompatible",
    severity: "high",
    action: "Remove REPL tooling from app runtime bundle.",
    kit: null,
    note: "Node.js repl module is unavailable.",
  },
  domain: {
    classification: "incompatible",
    severity: "medium",
    action:
      "Remove deprecated Node.js domain module; use try/catch and Promises.",
    kit: null,
    note: "Deprecated Node.js domain module is unavailable.",
  },
  punycode: {
    classification: "incompatible",
    severity: "low",
    action:
      "Replace deprecated Node.js punycode with pure-JS punycode/URL APIs.",
    kit: "@kit.ArkTS",
    note: "Deprecated Node.js punycode built-in is unavailable.",
  },
  constants: {
    classification: "incompatible",
    severity: "medium",
    action: "Inline required numeric constants or use target Kit enums.",
    kit: null,
    note: "Deprecated Node.js constants module is unavailable.",
  },
  sys: {
    classification: "incompatible",
    severity: "medium",
    action: "Replace deprecated sys alias with @kit.ArkTS (@ohos.util).",
    kit: "@kit.ArkTS",
    note: "Deprecated Node.js sys alias is unavailable.",
  },
};

function describeNodeBuiltin(name) {
  const known = NODE_BUILTIN_GUIDANCE[name];
  if (known) return known;
  if (name.startsWith("_http_")) {
    return {
      classification: "incompatible",
      severity: "high",
      action:
        "Replace internal Node HTTP module with @kit.NetworkKit (@ohos.net.http).",
      kit: "@kit.NetworkKit",
      note: "Private Node.js internal HTTP module is unavailable.",
    };
  }
  if (name.startsWith("_stream_")) {
    return {
      classification: "incompatible",
      severity: "high",
      action:
        "Replace internal Node stream module with @kit.ArkTS (@ohos.util.stream).",
      kit: "@kit.ArkTS",
      note: "Private Node.js internal stream module is unavailable.",
    };
  }
  if (name.startsWith("_tls_")) {
    return {
      classification: "incompatible",
      severity: "high",
      action:
        "Replace internal Node TLS module with @kit.NetworkKit (@ohos.net.socket TLSSocket).",
      kit: "@kit.NetworkKit",
      note: "Private Node.js internal TLS module is unavailable.",
    };
  }
  return {
    classification: "incompatible",
    severity: "high",
    action:
      "Remove Node.js built-in dependency or replace with a HarmonyOS Kit equivalent.",
    kit: null,
    note: "Node.js built-in module is unavailable in HarmonyOS app runtimes.",
  };
}

// High-signal host globals mapped to ArkTS / ArkWeb rules.
const HOST_GLOBAL_RULES = [
  {
    name: "window",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "high",
      "Use @kit.ArkUI APIs or host browser UI in ArkWeb.",
    ],
  },
  {
    name: "document",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "high",
      "Refactor DOM access to ArkUI components/Canvas or ArkWeb.",
    ],
  },
  {
    name: "navigator",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.BasicServicesKit (@ohos.deviceInfo) or @kit.NetworkKit (@ohos.net.connection).",
    ],
  },
  {
    name: "history",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use ArkUI Navigation/NavPathStack instead of browser history.",
    ],
  },
  {
    name: "location",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.AbilityKit Want parameters or ArkUI routing.",
    ],
  },
  {
    name: "localStorage",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.ArkData (@ohos.data.preferences or relationalStore).",
    ],
  },
  {
    name: "sessionStorage",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use AppStorage/LocalStorage in ArkUI or @kit.ArkData preferences.",
    ],
  },
  {
    name: "indexedDB",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "high",
      "Use @kit.ArkData (@ohos.data.relationalStore) or run inside ArkWeb.",
    ],
  },
  {
    name: "caches",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use sandbox files via @kit.CoreFileKit or @kit.ArkData.",
    ],
  },
  {
    name: "XMLHttpRequest",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "high",
      "Use @kit.NetworkKit (@ohos.net.http) or @ohos/axios with ohos.permission.INTERNET.",
    ],
  },
  {
    name: "fetch",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "conditional",
      "medium",
      "Verify @ohos.net.http / @kit.RemoteCommunicationKit adapter or ArkWeb host and declare ohos.permission.INTERNET.",
    ],
    arkweb: [
      "conditional",
      "low",
      "ArkWeb supports Web fetch(); declare ohos.permission.INTERNET and check CORS/HTTPS settings.",
    ],
  },
  {
    name: "WebSocket",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "conditional",
      "medium",
      "Native ArkTS lacks Web global WebSocket; use @kit.NetworkKit (@ohos.net.webSocket) with ohos.permission.INTERNET.",
    ],
    arkweb: [
      "conditional",
      "low",
      "ArkWeb supports WebSocket; declare ohos.permission.INTERNET.",
    ],
  },
  {
    name: "EventSource",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "high",
      "Use @kit.RemoteCommunicationKit streaming or @ohos.net.http requestInStream instead of browser EventSource.",
    ],
  },
  {
    name: "Worker",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "high",
      "Migrate Web Worker to @kit.ArkTS ThreadWorker or taskpool.",
    ],
  },
  {
    name: "SharedWorker",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "high",
      "SharedWorker is unavailable in ArkTS; refactor to @kit.ArkTS Worker/taskpool.",
    ],
  },
  {
    name: "BroadcastChannel",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.BasicServicesKit (@ohos.events.emitter) for intra-app events.",
    ],
  },
  {
    name: "MutationObserver",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "high",
      "Remove DOM MutationObserver or host UI inside ArkWeb.",
    ],
  },
  {
    name: "ResizeObserver",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use ArkUI onAreaChange() instead of DOM ResizeObserver.",
    ],
  },
  {
    name: "IntersectionObserver",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use ArkUI onVisibleAreaChange() instead of DOM IntersectionObserver.",
    ],
  },
  {
    name: "DOMParser",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.ArkTS (@ohos.xml) or a pure-JS XML/HTML parser.",
    ],
  },
  {
    name: "XMLSerializer",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.ArkTS (@ohos.xml XmlSerializer) instead of browser XMLSerializer.",
    ],
  },
  {
    name: "FileReader",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.CoreFileKit (@ohos.file.fs) to read files in ArkTS.",
    ],
  },
  {
    name: "requestAnimationFrame",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use ArkUI DisplaySync (@kit.ArkGraphics2D) or animateTo() instead of requestAnimationFrame.",
    ],
  },
  {
    name: "matchMedia",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.ArkUI (@ohos.mediaquery) instead of window.matchMedia.",
    ],
  },
  {
    name: "getComputedStyle",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Remove DOM style queries or run inside ArkWeb.",
    ],
  },
  {
    name: "alert",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "low",
      "Use @kit.ArkUI promptAction.showDialog() instead of browser alert().",
    ],
  },
  {
    name: "confirm",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "low",
      "Use @kit.ArkUI promptAction.showDialog() instead of browser confirm().",
    ],
  },
  {
    name: "prompt",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "low",
      "Use ArkUI custom dialog components instead of browser prompt().",
    ],
  },
  {
    name: "Notification",
    kind: "construct",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use @kit.NotificationKit (@ohos.notificationManager).",
    ],
  },
  {
    name: "crypto",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "conditional",
      "medium",
      "Web Crypto globalThis.crypto is not guaranteed in native ArkTS; use @kit.CryptoArchitectureKit (@ohos.security.cryptoFramework).",
    ],
  },
  {
    name: "atob",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "conditional",
      "low",
      "Verify base64 support; prefer @kit.ArkTS util.Base64Helper or base64-js.",
    ],
  },
  {
    name: "btoa",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "conditional",
      "low",
      "Verify base64 support; prefer @kit.ArkTS util.Base64Helper or base64-js.",
    ],
  },
  {
    name: "process",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "high",
      "Replace Node.js global process with @kit.AbilityKit AbilityContext or @kit.BasicServicesKit APIs.",
    ],
    arkweb: [
      "incompatible",
      "high",
      "Browser ArkWeb does not provide Node.js global process.",
    ],
  },
  {
    name: "Buffer",
    kind: "any",
    pathMatch: "prefix",
    arkts: [
      "incompatible",
      "medium",
      "Use Uint8Array/ArrayBuffer or @kit.ArkTS util.TextEncoder/TextDecoder instead of Node.js Buffer.",
    ],
    arkweb: [
      "incompatible",
      "medium",
      "Browser ArkWeb does not provide Node.js global Buffer.",
    ],
  },
  {
    name: "setImmediate",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use queueMicrotask() or setTimeout(fn, 0) instead of Node.js setImmediate().",
    ],
    arkweb: [
      "incompatible",
      "medium",
      "Browser ArkWeb does not provide Node.js setImmediate().",
    ],
  },
  {
    name: "clearImmediate",
    kind: "call",
    pathMatch: "exact",
    arkts: [
      "incompatible",
      "medium",
      "Use clearTimeout() paired with setTimeout(fn, 0) instead of clearImmediate().",
    ],
  },
];

function classifyDomCategory(name) {
  if (
    /^(HTML|SVG|MathML|Element|Node|Document|Attr|Range|Selection|ShadowRoot|DOM|Mutation|Resize|Intersection)/.test(
      name,
    )
  )
    return "dom";
  if (
    /^(Audio|Video|Media|HTMLMedia|SourceBuffer|Image|Canvas|WebGL|OffscreenCanvas|Path2D)/.test(
      name,
    )
  )
    return "media-graphics";
  if (
    /^(Fetch|Request|Response|Headers|XMLHttpRequest|WebSocket|EventSource|Abort|Navigator|Beacon)/.test(
      name,
    )
  )
    return "network";
  if (
    /^(Storage|IDB|indexedDB|Cache|caches|Cookie|localStorage|sessionStorage)/.test(
      name,
    )
  )
    return "storage";
  if (
    /^(Worker|SharedWorker|ServiceWorker|BroadcastChannel|MessageChannel|MessagePort)/.test(
      name,
    )
  )
    return "concurrency";
  if (/^(Crypto|SubtleCrypto|crypto)/.test(name)) return "crypto";
  if (
    /^(Performance|performance|IntersectionObserver|ResizeObserver)/.test(name)
  )
    return "performance";
  if (
    /^(alert|confirm|prompt|scroll|move|resize|open|close|print|focus|blur|matchMedia|getComputedStyle|history|location|window|screen)/.test(
      name,
    )
  )
    return "bom-window";
  if (
    /^(Blob|File|FileReader|FormData|URL|TextEncoder|TextDecoder|atob|btoa)/.test(
      name,
    )
  )
    return "encoding-file";
  if (
    /^(RTC|MIDIAccess|Bluetooth|USB|Serial|Gamepad|XR|Geolocation|Notification|Clipboard|Permissions)/.test(
      name,
    )
  )
    return "device-capability";
  return "web-api";
}

function extractNodeBuiltins() {
  const unique = [...new Set(builtinModules)].sort();
  return {
    schemaVersion: "0.1.0",
    source: {
      kind: "node-runtime",
      nodeVersion: process.version,
      api: "node:module builtinModules",
      url: "https://nodejs.org/api/modules.html",
    },
    counts: {
      total: unique.length,
      publicModules: unique.filter((m) => !m.startsWith("_")).length,
      internalModules: unique.filter((m) => m.startsWith("_")).length,
    },
    modules: unique.map((name) => {
      const info = describeNodeBuiltin(name);
      return {
        name,
        nodePrefixed: name.startsWith("_") ? null : `node:${name}`,
        internal: name.startsWith("_"),
        arktsClassification: info.classification,
        severity: info.severity,
        suggestedKit: info.kit,
        recommendedAction: info.action,
        note: info.note,
      };
    }),
  };
}

function extractDomGlobals() {
  const domPath = resolve(ROOT, "node_modules/typescript/lib/lib.dom.d.ts");
  const text = readFileSync(domPath, "utf8");
  const sf = ts.createSourceFile(
    domPath,
    text,
    ts.ScriptTarget.Latest,
    false,
    ts.ScriptKind.TS,
  );
  const byName = new Map();
  for (const stmt of sf.statements) {
    if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name)) {
          const name = decl.name.text;
          if (!byName.has(name)) byName.set(name, { name, declKind: "var" });
        }
      }
    } else if (ts.isFunctionDeclaration(stmt) && stmt.name) {
      const name = stmt.name.text;
      if (!byName.has(name)) byName.set(name, { name, declKind: "function" });
    }
  }
  const trackedSet = new Set(HOST_GLOBAL_RULES.map((r) => r.name));
  const globals = [...byName.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((item) => ({
      name: item.name,
      declKind: item.declKind,
      category: classifyDomCategory(item.name),
      trackedInRules: trackedSet.has(item.name),
    }));
  const categoryCounts = {};
  for (const g of globals) {
    categoryCounts[g.category] = (categoryCounts[g.category] ?? 0) + 1;
  }
  const tsPkg = JSON.parse(
    readFileSync(resolve(ROOT, "node_modules/typescript/package.json"), "utf8"),
  );
  return {
    schemaVersion: "0.1.0",
    source: {
      kind: "typescript-lib-dom",
      typescriptVersion: tsPkg.version,
      file: "typescript/lib/lib.dom.d.ts",
      url: "https://www.typescriptlang.org/tsconfig/#lib",
    },
    counts: {
      total: globals.length,
      vars: globals.filter((g) => g.declKind === "var").length,
      functions: globals.filter((g) => g.declKind === "function").length,
      trackedInRules: globals.filter((g) => g.trackedInRules).length,
      byCategory: Object.fromEntries(
        Object.entries(categoryCounts).sort(([a], [b]) => a.localeCompare(b)),
      ),
    },
    globals,
  };
}

function collectDeclarationFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) collectDeclarationFiles(full, out);
    else if (entry.endsWith(".d.ts") || entry.endsWith(".d.ets"))
      out.push(full);
  }
  return out;
}

function normalizeSinceTag(raw) {
  const cleaned = raw.trim().replace(/\s+/g, " ");
  const m = cleaned.match(/^(\d+(?:\.\d+)*)/);
  return m ? m[1] : null;
}

function extractSdkIndex(sdkRoot) {
  const ohPkgPath = join(sdkRoot, "openharmony/ets/oh-uni-package.json");
  const hmsPkgPath = join(sdkRoot, "hms/ets/uni-package.json");
  if (!existsSync(ohPkgPath)) {
    throw new Error(`DevEco SDK metadata not found at ${ohPkgPath}`);
  }
  const ohMeta = JSON.parse(readFileSync(ohPkgPath, "utf8"));
  const hmsMeta = existsSync(hmsPkgPath)
    ? JSON.parse(readFileSync(hmsPkgPath, "utf8"))
    : null;

  const scanTargets = [
    { group: "openharmony", dir: join(sdkRoot, "openharmony/ets/api") },
    { group: "openharmony-arkts", dir: join(sdkRoot, "openharmony/ets/arkts") },
    { group: "openharmony-kits", dir: join(sdkRoot, "openharmony/ets/kits") },
    {
      group: "openharmony-component",
      dir: join(sdkRoot, "openharmony/ets/component"),
    },
    { group: "hms", dir: join(sdkRoot, "hms/ets/api") },
    { group: "hms-kits", dir: join(sdkRoot, "hms/ets/kits") },
  ];

  const sinceCounts = {};
  const deprecatedSinceCounts = {};
  const permissions = new Map();
  const syscaps = new Map();
  const kits = [];
  const deprecatedSamples = [];
  const modules = [];
  let totalFiles = 0;

  for (const target of scanTargets) {
    const files = collectDeclarationFiles(target.dir).sort();
    totalFiles += files.length;
    for (const file of files) {
      const rel = relative(sdkRoot, file).replaceAll("\\", "/");
      const text = readFileSync(file, "utf8");
      const baseName = rel
        .split("/")
        .pop()
        .replace(/\.d\.(?:ts|ets)$/, "");

      const kitMatch = text.match(/@kit\s+([A-Za-z0-9_]+)/);
      const kitName = kitMatch ? kitMatch[1] : null;
      const isKitFile = target.group.endsWith("-kits");

      const fileSinces = new Set();
      let deprecatedCount = 0;
      let useInsteadCount = 0;

      for (const m of text.matchAll(/@since\s+([^\r\n*]+)/g)) {
        const ver = normalizeSinceTag(m[1]);
        if (!ver) continue;
        fileSinces.add(ver);
        sinceCounts[ver] = (sinceCounts[ver] ?? 0) + 1;
      }

      for (const m of text.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
        const block = m[1];
        const dep = block.match(/@deprecated\s+since\s+([^\r\n*]+)/);
        if (dep) {
          deprecatedCount++;
          const depVer = normalizeSinceTag(dep[1]) ?? "unknown";
          deprecatedSinceCounts[depVer] =
            (deprecatedSinceCounts[depVer] ?? 0) + 1;
          const useInstead = block.match(/@useinstead\s+([^\r\n*]+)/);
          if (useInstead) {
            useInsteadCount++;
            if (deprecatedSamples.length < 200) {
              const cleaned = useInstead[1].trim().slice(0, 160);
              deprecatedSamples.push({
                module: baseName,
                kit: kitName,
                deprecatedSince: depVer,
                useInstead: cleaned,
              });
            }
          }
        }
      }

      for (const m of text.matchAll(/@permission\s+([^\r\n*]+)/g)) {
        for (const p of m[1].matchAll(/ohos\.permission\.[A-Z0-9_]+/g)) {
          permissions.set(p[0], (permissions.get(p[0]) ?? 0) + 1);
        }
      }

      for (const m of text.matchAll(
        /@syscap\s+(SystemCapability\.[A-Za-z0-9._]+)/g,
      )) {
        syscaps.set(m[1], (syscaps.get(m[1]) ?? 0) + 1);
      }

      if (isKitFile) {
        const exportedFrom = [
          ...new Set(
            [...text.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((x) => x[1]),
          ),
        ].sort();
        kits.push({
          name: baseName,
          group: target.group === "hms-kits" ? "hms" : "openharmony",
          exportsFrom: exportedFrom,
        });
      } else if (
        target.group === "openharmony" ||
        target.group === "openharmony-arkts" ||
        target.group === "hms"
      ) {
        const numericSinces = [...fileSinces]
          .filter((v) => /^\d+$/.test(v))
          .map(Number)
          .sort((a, b) => a - b);
        const semverSinces = [...fileSinces]
          .filter((v) => v.includes("."))
          .sort();
        modules.push({
          name: baseName,
          group: target.group,
          kit: kitName,
          minApiLevel: numericSinces[0] ?? null,
          maxApiLevel: numericSinces.at(-1) ?? null,
          semverVersions: semverSinces.slice(0, 8),
          deprecatedCount,
          useInsteadCount,
        });
      }
    }
  }

  return {
    schemaVersion: "0.1.0",
    extractedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    source: {
      kind: "deveco-local-sdk",
      openharmony: {
        apiVersion: ohMeta.apiVersion ?? null,
        platformVersion: ohMeta.platformVersion ?? null,
        version: ohMeta.version ?? null,
        releaseType: ohMeta.releaseType ?? null,
      },
      hms: hmsMeta
        ? {
            apiVersion: hmsMeta.apiVersion ?? null,
            platformVersion: hmsMeta.platformVersion ?? null,
            version: hmsMeta.version ?? null,
            releaseType: hmsMeta.releaseType ?? null,
          }
        : null,
      officialVersionFilterUrl:
        "https://developer.huawei.com/consumer/cn/doc/doccenter-references/api/development-intro-api",
      officialApiVersions: OFFICIAL_API_VERSIONS,
      note: "Cumulative SDK extraction: one pass over SDK 26.0.0.105 captures @since/@deprecated/@useinstead/@permission/@syscap across versions 3..26.0.0. API 25 does not exist in official docs (6.1.1(24) jumps to 26.0.0). Only 26.0.1 delta requires upgrading local SDK when available.",
    },
    counts: {
      declarationFiles: totalFiles,
      openharmonyKits: kits.filter((k) => k.group === "openharmony").length,
      hmsKits: kits.filter((k) => k.group === "hms").length,
      modules: modules.length,
      uniquePermissions: permissions.size,
      uniqueSyscaps: syscaps.size,
      deprecatedAnnotations: Object.values(deprecatedSinceCounts).reduce(
        (a, b) => a + b,
        0,
      ),
      deprecatedWithUseInsteadSamples: deprecatedSamples.length,
    },
    sinceDistribution: Object.fromEntries(
      Object.entries(sinceCounts).sort(([a], [b]) =>
        a.localeCompare(b, undefined, { numeric: true }),
      ),
    ),
    deprecatedSinceDistribution: Object.fromEntries(
      Object.entries(deprecatedSinceCounts).sort(([a], [b]) =>
        a.localeCompare(b, undefined, { numeric: true }),
      ),
    ),
    kits: kits.sort((a, b) => a.name.localeCompare(b.name)),
    topPermissions: [...permissions.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 60)
      .map(([name, references]) => ({ name, references })),
    topSyscaps: [...syscaps.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 80)
      .map(([name, references]) => ({ name, references })),
    deprecatedUseInsteadSamples: deprecatedSamples,
    modules: modules.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

function sanitizeRuleId(raw) {
  return raw
    .replaceAll("/", "-")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .replace(/^[^a-zA-Z0-9]+/, "");
}

function buildRulesV3(nodeIndex, domIndex, sdkIndex, generatedAt) {
  const rules = [];
  const seen = new Set();
  const pushRule = (rule) => {
    if (seen.has(rule.id)) return;
    seen.add(rule.id);
    rules.push(rule);
  };

  // Generic single-word names, ArkUI component collisions, and standard JS/timer globals
  // from lib.dom.d.ts that collide with ArkUI DSL or user identifiers.
  const AMBIGUOUS_DOM_GLOBALS = new Set([
    "AbortController",
    "AbortSignal",
    "Button",
    "Comment",
    "Image",
    "Node",
    "Option",
    "Progress",
    "Radio",
    "Range",
    "Select",
    "Selection",
    "Text",
    "Video",
    "blur",
    "clearInterval",
    "clearTimeout",
    "close",
    "closed",
    "console",
    "event",
    "find",
    "focus",
    "frames",
    "length",
    "name",
    "open",
    "opener",
    "origin",
    "parent",
    "print",
    "queueMicrotask",
    "screen",
    "scroll",
    "self",
    "setInterval",
    "setTimeout",
    "status",
    "stop",
    "structuredClone",
    "top",
    "toString",
  ]);
  const PORTABLE_WHATWG_GLOBALS = new Set([
    "Blob",
    "File",
    "FormData",
    "Headers",
    "Request",
    "Response",
    "TextDecoder",
    "TextEncoder",
    "URL",
    "URLSearchParams",
  ]);

  // 1. All Node.js built-ins for both arkts and arkweb.
  for (const mod of nodeIndex.modules) {
    const specifiers = mod.nodePrefixed
      ? [mod.name, mod.nodePrefixed]
      : [mod.name];
    for (const spec of specifiers) {
      const slug = sanitizeRuleId(
        spec.startsWith("node:")
          ? `node-${spec.slice(5)}`
          : `bare-${spec.replace(/^_+/, "internal-")}`,
      );
      for (const runtime of ["arkts", "arkweb"]) {
        pushRule({
          id: `${runtime}.node-builtin.${slug}`,
          selector: {
            module: spec,
            path: ["*"],
            kind: "any",
            pathMatch: "module",
          },
          profile: {
            releaseRange: ">=6.0.0",
            runtime,
            minApiLevel: 20,
          },
          classification: mod.arktsClassification,
          severity: mod.severity,
          priority: 100,
          rationale:
            `${mod.note} (Node.js ${nodeIndex.source.nodeVersion} built-in '${spec}')`.slice(
              0,
              512,
            ),
          recommendedAction: mod.recommendedAction.slice(0, 512),
          source: {
            url: `https://nodejs.org/api/${encodeURIComponent(mod.name.split("/")[0].replace(/^_+/, ""))}.html`.replace(
              /%[0-9A-F]{2}/g,
              "",
            ),
            revision: `nodejs-${nodeIndex.source.nodeVersion.replace(/^v/, "")}-builtins`,
            title: `Node.js built-in module ${spec}`,
          },
        });
      }
    }
  }

  // 2. High-signal browser DOM/BOM and Node host globals.
  for (const g of HOST_GLOBAL_RULES) {
    const [cls, sev, act] = g.arkts;
    pushRule({
      id: `arkts.global.${sanitizeRuleId(g.name)}`,
      selector: {
        module: "globalThis",
        path: [g.name],
        kind: g.kind,
        pathMatch: g.pathMatch,
      },
      profile: {
        releaseRange: ">=6.0.0",
        runtime: "arkts",
        minApiLevel: 20,
      },
      classification: cls,
      severity: sev,
      priority: cls === "conditional" ? 80 : 90,
      rationale:
        `Host global '${g.name}' is not a guaranteed native HarmonyOS ArkTS API (extracted from TypeScript lib.dom.d.ts / Node.js runtime).`.slice(
          0,
          512,
        ),
      recommendedAction: act.slice(0, 512),
      source: {
        url: "https://developer.huawei.com/consumer/cn/doc/doccenter-references/api/development-intro-api",
        revision: "harmonyos-6.0-to-26-sdk-rules-v3",
        title: `HarmonyOS ArkTS host global ${g.name}`,
      },
    });
    if (g.arkweb) {
      const [wCls, wSev, wAct] = g.arkweb;
      pushRule({
        id: `arkweb.global.${sanitizeRuleId(g.name)}`,
        selector: {
          module: "globalThis",
          path: [g.name],
          kind: g.kind,
          pathMatch: g.pathMatch,
        },
        profile: {
          releaseRange: ">=6.0.0",
          runtime: "arkweb",
          minApiLevel: 20,
        },
        classification: wCls,
        severity: wSev,
        priority: wCls === "conditional" ? 80 : 90,
        rationale:
          `Host global '${g.name}' behavior in HarmonyOS ArkWeb runtime.`.slice(
            0,
            512,
          ),
        recommendedAction: wAct.slice(0, 512),
        source: {
          url: "https://developer.huawei.com/consumer/en/doc/harmonyos-guides/web-overview",
          revision: "harmonyos-6.0-to-26-sdk-rules-v3",
          title: `HarmonyOS ArkWeb host global ${g.name}`,
        },
      });
    }
  }

  // 3. Expand remaining unambiguous Web / DOM globals from lib.dom.d.ts for ArkTS.
  for (const g of domIndex.globals) {
    if (AMBIGUOUS_DOM_GLOBALS.has(g.name)) continue;
    const id = `arkts.global.${sanitizeRuleId(g.name)}`;
    if (seen.has(id)) continue;
    const isPortable = PORTABLE_WHATWG_GLOBALS.has(g.name);
    pushRule({
      id,
      selector: {
        module: "globalThis",
        path: [g.name],
        kind: "any",
        pathMatch: "prefix",
      },
      profile: {
        releaseRange: ">=6.0.0",
        runtime: "arkts",
        minApiLevel: 20,
      },
      classification: isPortable ? "conditional" : "incompatible",
      severity: isPortable
        ? "low"
        : g.category === "dom" ||
            g.category === "storage" ||
            g.category === "network"
          ? "high"
          : "medium",
      priority: isPortable ? 75 : 85,
      rationale: isPortable
        ? `WHATWG global '${g.name}' may require @kit.ArkTS (@ohos.url / util) or polyfill verification in native ArkTS.`
        : `Browser Web/DOM global '${g.name}' (${g.category}) from TypeScript lib.dom.d.ts is not available natively in HarmonyOS ArkTS.`.slice(
            0,
            512,
          ),
      recommendedAction: isPortable
        ? "Verify native/polyfill support on target API level or use @kit.ArkTS equivalents (@ohos.url, util.TextEncoder/TextDecoder, AbortController)."
        : "Replace with ArkUI / HarmonyOS Kit APIs, or host browser-dependent code inside an ArkWeb Web component.",
      source: {
        url: "https://developer.huawei.com/consumer/cn/doc/doccenter-references/api/development-intro-api",
        revision: "harmonyos-6.0-to-26-sdk-rules",
        title: `Web/DOM global ${g.name}`,
      },
    });
  }

  // 4. HarmonyOS SDK module API version gates (API 21..26) & deprecation notices from DevEco SDK.
  for (const mod of sdkIndex.modules) {
    if (!/^(?:@ohos\.|@arkts\.|@hms\.)/.test(mod.name)) continue;
    if (mod.minApiLevel !== null && mod.minApiLevel > 20 && mod.minApiLevel <= 26) {
      pushRule({
        id: `arkts.sdk-since.${sanitizeRuleId(mod.name)}`,
        selector: {
          module: mod.name,
          path: ["*"],
          kind: "any",
          pathMatch: "module",
        },
        profile: {
          releaseRange: ">=6.0.0",
          runtime: "arkts",
          minApiLevel: 20,
          maxApiLevel: mod.minApiLevel - 1,
        },
        classification: "incompatible",
        severity: "high",
        priority: 95,
        rationale:
          `HarmonyOS SDK module '${mod.name}' (${mod.kit ?? mod.group}) requires API level ${mod.minApiLevel}+ and is unavailable below API ${mod.minApiLevel}.`.slice(
            0,
            512,
          ),
        recommendedAction:
          `Upgrade compatibleSdkVersion to >= ${mod.minApiLevel} or guard calls with runtime API level checks.`.slice(
            0,
            512,
          ),
        source: {
          url: "https://developer.huawei.com/consumer/cn/doc/doccenter-references/api/development-intro-api",
          revision: `deveco-sdk-${sdkIndex.source.openharmony.version ?? "26.0.0"}`,
          title: `SDK module ${mod.name} @since ${mod.minApiLevel}`,
        },
      });
    }
    if (mod.deprecatedCount > 0) {
      pushRule({
        id: `arkts.sdk-deprecated.${sanitizeRuleId(mod.name)}`,
        selector: {
          module: mod.name,
          path: ["*"],
          kind: "any",
          pathMatch: "module",
        },
        profile: {
          releaseRange: ">=6.0.0",
          runtime: "arkts",
          minApiLevel: Math.max(20, mod.minApiLevel ?? 20),
        },
        classification: "conditional",
        severity: "low",
        priority: 70,
        rationale:
          `HarmonyOS SDK module '${mod.name}' contains ${mod.deprecatedCount} @deprecated declaration(s) (${mod.useInsteadCount} with @useinstead replacement hints).`.slice(
            0,
            512,
          ),
        recommendedAction:
          "Check @useinstead annotations in DevEco SDK declarations for any deprecated APIs invoked from this module.".slice(
            0,
            512,
          ),
        source: {
          url: "https://developer.huawei.com/consumer/cn/doc/doccenter-references/api/development-intro-api",
          revision: `deveco-sdk-${sdkIndex.source.openharmony.version ?? "26.0.0"}`,
          title: `SDK module ${mod.name} deprecation inventory`,
        },
      });
    }
  }

  // 5. Verified Axios rules.
  const axiosEvidence = {
    url: "https://github.com/hu-qi/arkcompat/blob/main/docs/evidence/axios-api20-build-2026-12-13.json",
    revision: "axios-1.21.1-to-ohos-axios-2.2.15-api20-2026-12-13",
    title: "Axios offline adapter comparison and cancelToken typecheck failure (10505001)",
  };
  const verifiedAxios = [
    {
      id: "arkts.axios-default-cancel-token",
      selector: { module: "axios", path: ["default", "CancelToken"], kind: "any", pathMatch: "prefix" },
      profile: { releaseRange: ">=6.0.0", runtime: "arkts", minApiLevel: 20 },
      classification: "incompatible",
      severity: "high",
      priority: 100,
      rationale: "Verified on axios@1.21.1 (>=1.0.0 <2.0.0) -> @ohos/axios@2.2.15 (^2.2.15): legacy cancelToken is missing from target request config types (DevEco diagnostic 10505001: Property 'cancelToken' does not exist on type 'AxiosRequestConfig<any>'.).",
      recommendedAction: "Migrate axios.CancelToken.source() / cancelToken option to AbortController and signal.",
      source: axiosEvidence,
    },
    {
      id: "arkts.axios-named-cancel-token",
      selector: { module: "axios", path: ["CancelToken"], kind: "any", pathMatch: "prefix" },
      profile: { releaseRange: ">=6.0.0", runtime: "arkts", minApiLevel: 20 },
      classification: "incompatible",
      severity: "high",
      priority: 100,
      rationale: "Verified on axios@1.21.1 (>=1.0.0 <2.0.0) -> @ohos/axios@2.2.15 (^2.2.15): named CancelToken / CancelToken.source() conflicts with target AxiosRequestConfig types lacking cancelToken (DevEco diagnostic 10505001).",
      recommendedAction: "Replace named CancelToken / new CancelToken(...) with AbortController and pass signal in AxiosRequestConfig.",
      source: axiosEvidence,
    },
    {
      id: "arkts.axios-cjs-cancel-token",
      selector: { module: "axios", path: ["*", "CancelToken"], kind: "any", pathMatch: "prefix" },
      profile: { releaseRange: ">=6.0.0", runtime: "arkts", minApiLevel: 20 },
      classification: "incompatible",
      severity: "high",
      priority: 100,
      rationale: "Verified on axios@1.21.1 (>=1.0.0 <2.0.0) -> @ohos/axios@2.2.15 (^2.2.15): CommonJS require(\"axios\").CancelToken / aliased CancelToken.source() conflicts with target AxiosRequestConfig types lacking cancelToken (DevEco diagnostic 10505001).",
      recommendedAction: "Replace CommonJS axios.CancelToken / CancelToken.source() with AbortController and signal.",
      source: axiosEvidence,
    },
    {
      id: "arkts.axios-default-get-conditional",
      selector: { module: "axios", path: ["default", "get"], kind: "call", pathMatch: "exact" },
      profile: { releaseRange: ">=6.0.0", runtime: "arkts", minApiLevel: 20 },
      classification: "conditional",
      severity: "low",
      priority: 90,
      rationale: "Applies to axios@1.21.1 (>=1.0.0 <2.0.0) -> @ohos/axios@2.2.15 (^2.2.15). 11/11 offline adapter events matched; live network/HTTPS/TLS and Node http.Agent remain unverified.",
      recommendedAction: "Keep direct axios.get call when not passing cancelToken/httpAgent/browser cookie options; verify live network transport.",
      source: axiosEvidence,
    },
    {
      id: "arkts.axios-default-post-conditional",
      selector: { module: "axios", path: ["default", "post"], kind: "call", pathMatch: "exact" },
      profile: { releaseRange: ">=6.0.0", runtime: "arkts", minApiLevel: 20 },
      classification: "conditional",
      severity: "low",
      priority: 90,
      rationale: "Applies to axios@1.21.1 (>=1.0.0 <2.0.0) -> @ohos/axios@2.2.15 (^2.2.15). 11/11 offline adapter events matched; live network/HTTPS/TLS and streaming remain unverified.",
      recommendedAction: "Keep direct axios.post call when not passing cancelToken/httpAgent/browser cookie options; verify live JSON/HTTPS POST.",
      source: axiosEvidence,
    },
  ];
  for (const r of verifiedAxios) pushRule(r);

  return {
    schemaVersion: "0.2.0",
    snapshotId: "harmonyos-api-rules",
    generatedAt,
    rules: rules.sort((a, b) => a.id.localeCompare(b.id)),
  };
}

async function main() {
  const args = process.argv.slice(2);
  let sdkRoot = DEFAULT_SDK_ROOT;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--sdk-root" && args[i + 1]) {
      sdkRoot = resolve(args[++i]);
    }
  }

  const generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const nodeIndex = extractNodeBuiltins();
  const domIndex = extractDomGlobals();
  const sdkIndex = extractSdkIndex(sdkRoot);
  const rules = buildRulesV3(nodeIndex, domIndex, sdkIndex, generatedAt);

  await mkdir(resolve(ROOT, "data/catalog"), { recursive: true });
  await mkdir(resolve(ROOT, "data/rules"), { recursive: true });

  const outputs = [
    ["data/catalog/node-builtins-index.json", nodeIndex],
    ["data/catalog/web-dom-globals-index.json", domIndex],
    ["data/catalog/harmonyos-sdk-apis.json", sdkIndex],
    ["data/rules/harmonyos-api-rules.json", rules],
  ];

  for (const [relPath, data] of outputs) {
    const text = JSON.stringify(data, null, 2) + "\n";
    await writeFile(resolve(ROOT, relPath), text, "utf8");
    console.log(`${relPath}: ${Buffer.byteLength(text, "utf8")} bytes`);
  }

  // Emit tracked unambiguous DOM globals module for @arkcompat/core AST scanner.
  const trackedDomNames = rules.rules
    .filter((r) => r.id.startsWith("arkts.global.") && r.selector.module === "globalThis")
    .map((r) => r.selector.path[0])
    .filter(Boolean);
  const uniqueTrackedDom = [...new Set(trackedDomNames)].sort();
  const domTs =
    `// Auto-generated by scripts/extract-official-apis.mjs from TypeScript lib.dom.d.ts.\n` +
    `export const trackedDomGlobals = new Set<string>([\n` +
    uniqueTrackedDom.map((n) => `  ${JSON.stringify(n)},`).join("\n") +
    `\n]);\n`;
  await writeFile(
    resolve(ROOT, "packages/core/src/dom-globals.ts"),
    domTs,
    "utf8",
  );
  console.log(`packages/core/src/dom-globals.ts: ${uniqueTrackedDom.length} globals`);

  console.log(
    JSON.stringify(
      {
        nodeBuiltins: nodeIndex.counts,
        domGlobals: domIndex.counts.total,
        sdk: sdkIndex.counts,
        rules: rules.rules.length,
      },
      null,
      2,
    ),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}

export {
  OFFICIAL_API_VERSIONS,
  buildRulesV3,
  extractDomGlobals,
  extractNodeBuiltins,
  extractSdkIndex,
};
