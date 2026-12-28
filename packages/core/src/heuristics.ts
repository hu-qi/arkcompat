import { existsSync, lstatSync, readFileSync, realpathSync } from "node:fs";
import { isAbsolute, join, relative, sep } from "node:path";
import type {
  AdvisoryTriage,
  ApiAssessment,
  ApiModuleHeuristicTriage,
  DependencyAssessment,
  DependencyGraph,
  DependencyHeuristicTriage,
  HeuristicCategory,
  HeuristicTier,
  ScanReport,
} from "@arkcompat/contracts";

const maxManifestBytes = 512 * 1024;
const maxEntryBytes = 128 * 1024;
const maxManifestLookups = 400;
const maxGraphDepth = 8;

const disclaimer =
  "Unreviewed structural advisory triage (transitive lockfile graph taint, offline manifest signals, namespace/scope patterns, and devDependencies section scope). Does NOT override verified rules/knowledge or establish compatibility or OHPM replacement correctness.";

const categoryPriority: Record<HeuristicCategory, number> = {
  "native-addon": 100,
  "desktop-electron": 95,
  "node-builtin": 90,
  "bun-deno-builtin": 90,
  "rn-expo-bridge": 85,
  "cross-platform-miniapp": 80,
  "browser-extension": 78,
  "node-server": 75,
  "browser-dom": 65,
  "web-ui-framework": 60,
  "ui-heavy-widget": 50,
  "harmonyos-legacy-system": 45,
  "i18n-library": 40,
  "dev-tooling": 30,
  "harmonyos-sdk": 25,
  "pure-js-candidate": 10,
};

const nodeBuiltinNames = new Set([
  "assert",
  "async_hooks",
  "buffer",
  "child_process",
  "cluster",
  "console",
  "constants",
  "crypto",
  "dgram",
  "diagnostics_channel",
  "dns",
  "domain",
  "events",
  "fs",
  "http",
  "http2",
  "https",
  "inspector",
  "module",
  "net",
  "os",
  "path",
  "perf_hooks",
  "process",
  "punycode",
  "querystring",
  "readline",
  "repl",
  "sea",
  "sqlite",
  "stream",
  "string_decoder",
  "sys",
  "test",
  "timers",
  "tls",
  "trace_events",
  "tty",
  "url",
  "util",
  "v8",
  "vm",
  "wasi",
  "worker_threads",
  "zlib",
]);

const nativeSeedPackages = new Set([
  "bindings",
  "node-gyp",
  "node-gyp-build",
  "prebuild-install",
  "node-pre-gyp",
  "@mapbox/node-pre-gyp",
  "node-addon-api",
  "nan",
  "cmake-js",
  "ffi-napi",
  "ref-napi",
  "koffi",
  "sharp",
  "better-sqlite3",
  "sqlite3",
  "canvas",
  "bcrypt",
  "argon2",
  "re2",
  "node-pty",
  "@lydell/node-pty",
  "robotjs",
  "usb",
  "serialport",
  "leveldown",
  "rocksdb",
  "duckdb",
  "node-sass",
  "sodium-native",
  "keytar",
  "tree-sitter",
]);

const electronSeedPackages = new Set([
  "electron",
  "electron-builder",
  "electron-updater",
  "electron-store",
  "electron-better-ipc",
  "electron-util",
  "electron-debug",
  "electron-log",
  "electron-context-menu",
  "electron-dl",
  "electron-window-state",
  "@electron/remote",
  "@electron/asar",
]);

const rnSeedPackages = new Set([
  "react-native",
  "expo",
  "expo-modules-core",
  "@nozbe/watermelondb",
]);

const nodeServerSeedPackages = new Set([
  "express",
  "fastify",
  "koa",
  "hono",
  "nestjs",
  "@nestjs/core",
  "@nestjs/common",
  "pg",
  "mysql",
  "mysql2",
  "mongodb",
  "mongoose",
  "redis",
  "ioredis",
  "knex",
  "typeorm",
  "sequelize",
  "prisma",
  "@prisma/client",
  "nodemailer",
  "multer",
  "socket.io",
  "ws",
  "chokidar",
  "execa",
  "ssh2",
  "dockerode",
  "puppeteer",
  "puppeteer-core",
  "playwright",
  "playwright-core",
  "testcontainers",
  "node-cron",
  "dotenv",
  "socks-proxy-agent",
  "https-proxy-agent",
  "http-proxy-agent",
  "proxy-agent",
  "pacote",
  "fs-extra",
  "mkdirp",
  "glob",
  "tar",
  "archiver",
  "unzipper",
  "undici",
  "cors",
  "winston",
  "ipaddr.js",
  "openid-client",
  "http-graceful-shutdown",
  "croner",
  "command-exists",
  "convict",
  "cheerio",
  "tough-cookie",
  "kafkajs",
  "node-fetch",
  "postmark",
  "posthog-node",
  "maxmind",
  "is-docker",
  "is-ci",
  "morgan",
  "@modelcontextprotocol/server",
]);

const browserDomSeedPackages = new Set([
  "jsdom",
  "happy-dom",
  "localforage",
  "dexie",
  "select-dom",
  "delegate-it",
  "element-ready",
  "text-field-edit",
  "html2canvas",
  "dompurify",
  "quill",
  "codemirror",
  "idb-keyval",
  "browser-fs-access",
  "sortablejs",
  "clipboard",
  "copy-to-clipboard",
  "swiper",
  "@sentry/browser",
  "alpinejs",
  "y-indexeddb",
  "sse.js",
  "@azure/msal-browser",
  "@astral-sh/ruff-wasm-web",
  "@contentauth/c2pa-wasm",
  "workbox-window",
  "detect-browser",
  "ua-parser-js",
  "chartjs-adapter-date-fns",
  "polished",
  "body-scroll-lock",
]);

const devToolSeedPackages = new Set([
  "typescript",
  "eslint",
  "prettier",
  "vitest",
  "jest",
  "mocha",
  "chai",
  "sinon",
  "nock",
  "supertest",
  "msw",
  "detox",
  "vite",
  "webpack",
  "rollup",
  "tsup",
  "tsdown",
  "tsx",
  "ts-node",
  "turbo",
  "tailwindcss",
  "postcss",
  "autoprefixer",
  "unocss",
  "stylelint",
  "husky",
  "lint-staged",
  "gulp",
  "grunt",
  "storybook",
  "oxlint",
  "oxfmt",
  "biome",
  "cspell",
  "lefthook",
  "cross-env",
  "concurrently",
  "npm-run-all",
  "rimraf",
  "esbuild",
  "lightningcss",
  "parcel",
  "fsevents",
  "sass",
  "chokidar",
  "unplugin",
  "typed-css-modules",
  "c12",
  "fake-indexeddb",
  "pretty-quick",
  "tstyche",
  "benchmark",
  "mitata",
]);

/** Build-tool/watcher/ORM hubs that must not propagate transitive taint onto runtime libraries. */
const taintBridgeStopPackages = new Set([
  "unplugin",
  "vite",
  "rollup",
  "webpack",
  "esbuild",
  "lightningcss",
  "parcel",
  "vitest",
  "jest",
  "mocha",
  "eslint",
  "prettier",
  "typescript",
  "vue-tsc",
  "chokidar",
  "fsevents",
  "prisma",
  "@prisma/client",
  "c12",
  "tailwindcss",
  "unocss",
  "storybook",
  "tsx",
  "ts-node",
  "tsup",
  "tsdown",
  "sass",
]);

interface HeuristicHit {
  tier: HeuristicTier;
  category: HeuristicCategory;
  confidence: "high" | "medium" | "low";
  evidence: string;
  via?: string[];
  recommendedAction: string;
}

const categoryActions: Record<HeuristicCategory, string> = {
  "native-addon":
    "Advisory (native C++/NAPI addon): cannot run directly in ArkTS; replace with a HarmonyOS Kit, OHPM NAPI port, or move server-side.",
  "node-builtin":
    "Advisory (Node.js built-in): unavailable in ArkTS; migrate to HarmonyOS @kit.* / @ohos.* equivalents (e.g. CoreFileKit, CryptoArchitectureKit, NetworkKit).",
  "bun-deno-builtin":
    "Advisory (Bun/Deno runtime built-in): unavailable in HarmonyOS ArkTS; exclude test/runtime code or replace with HarmonyOS Kits.",
  "node-server":
    "Advisory (Node.js server/network/DB dependency): keep on backend services and call via @ohos.net.http / @ohos/axios from HarmonyOS.",
  "desktop-electron":
    "Advisory (Electron desktop API): unavailable in HarmonyOS; replace window/IPC/storage/updater calls with @kit.ArkUI, @kit.ArkWeb, @kit.ArkData, and AppGallery update APIs.",
  "rn-expo-bridge":
    "Advisory (React Native / Expo bridge): requires OpenHarmony RNOH adapter or rewriting affected UI/native modules with ArkUI / HarmonyOS Kits.",
  "cross-platform-miniapp":
    "Advisory (cross-platform mini-app framework): verify HarmonyOS/ArkUI platform plugin support (e.g. Taro/uni-app Harmony adapter) before migrating.",
  "browser-extension":
    "Advisory (browser WebExtension API): unavailable in native HarmonyOS ArkTS; replace storage/messaging with @kit.ArkData / @kit.ArkWeb.",
  "web-ui-framework":
    "Advisory (Web UI framework ecosystem): host inside @kit.ArkWeb or migrate views and state management to ArkUI.",
  "browser-dom":
    "Advisory (browser DOM/Web API): unavailable in pure ArkTS; host inside @kit.ArkWeb or rewrite with ArkUI / HarmonyOS Kits.",
  "i18n-library":
    "Advisory (i18n library): verify pure-JS compatibility and Intl support in ArkTS, or migrate copy to HarmonyOS resource manager ($r).",
  "ui-heavy-widget":
    "Advisory (heavy UI/canvas/WebGL widget): often depends on Canvas/WebGL/DOM; host inside @kit.ArkWeb or use ArkUI Canvas/XComponent.",
  "dev-tooling":
    "Advisory (build/test/lint tooling): exclude from HarmonyOS release HAP bundle; use @ohos/hypium for HarmonyOS tests.",
  "harmonyos-sdk":
    "Advisory (HarmonyOS SDK module): native platform API; verify target API level, SysCap, and required permissions.",
  "harmonyos-legacy-system":
    "Advisory (legacy FA-model @system.* module): deprecated in HarmonyOS 6.0+; migrate to corresponding Stage-model @ohos.* / @kit.* APIs.",
  "pure-js-candidate":
    "Advisory (unreviewed pure-JS candidate): zero declared runtime deps and no static native/Node/DOM imports detected in local entry; verify edge APIs and ArkTS strict typing before adopting.",
};

/** Normalize a module specifier to its npm package root (preserving built-in schemes and HarmonyOS SDK namespaces). */
export function normalizePackageRoot(specifier: string): string {
  if (
    specifier.startsWith("node:") ||
    specifier.startsWith("bun:") ||
    specifier.startsWith("deno:") ||
    specifier.startsWith("@kit.") ||
    specifier.startsWith("@ohos.") ||
    specifier.startsWith("@arkts.") ||
    specifier.startsWith("@hms.") ||
    specifier.startsWith("@system.")
  ) {
    return specifier;
  }
  if (specifier.startsWith("@")) {
    const parts = specifier.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : specifier;
  }
  const slash = specifier.indexOf("/");
  return slash >= 0 ? specifier.slice(0, slash) : specifier;
}

function classifySeedPackage(
  name: string,
  reviewedMissingPorts: ReadonlySet<string>,
): HeuristicCategory | null {
  // Type-only DefinitelyTyped packages must not taint runtime dependencies via graph-taint.
  if (name.startsWith("@types/")) return null;
  if (nativeSeedPackages.has(name)) return "native-addon";
  if (electronSeedPackages.has(name)) return "desktop-electron";
  if (rnSeedPackages.has(name)) return "rn-expo-bridge";
  if (nodeServerSeedPackages.has(name)) return "node-server";
  if (browserDomSeedPackages.has(name)) return "browser-dom";
  if (devToolSeedPackages.has(name)) return "dev-tooling";
  if (reviewedMissingPorts.has(name)) {
    const ns = classifyNamespacePattern(name);
    return ns ? ns.category : "node-server";
  }
  return null;
}

function classifyNamespacePattern(specifier: string): {
  category: HeuristicCategory;
  confidence: "high" | "medium";
  rule: string;
} | null {
  if (/^@(?:kit|ohos|arkts|hms)\.[a-zA-Z0-9._-]+$/.test(specifier)) {
    return {
      category: "harmonyos-sdk",
      confidence: "high",
      rule: "HarmonyOS SDK namespace (@kit.* / @ohos.* / @arkts.* / @hms.*)",
    };
  }
  if (/^@system\.[a-zA-Z0-9._-]+$/.test(specifier)) {
    return {
      category: "harmonyos-legacy-system",
      confidence: "high",
      rule: "Legacy OpenHarmony FA-model namespace (@system.*)",
    };
  }
  if (specifier.startsWith("node:")) {
    return {
      category: "node-builtin",
      confidence: "high",
      rule: "Node.js built-in module prefix (node:)",
    };
  }
  if (
    specifier.startsWith("bun:") ||
    specifier.startsWith("deno:") ||
    specifier.startsWith("cloudflare:") ||
    specifier.startsWith("npm:")
  ) {
    return {
      category: "bun-deno-builtin",
      confidence: "high",
      rule: "Bun/Deno/Cloudflare runtime built-in or npm: specifier prefix",
    };
  }
  const root = normalizePackageRoot(specifier);
  if (root.startsWith("@tauri-apps/") || /-wasm32-/.test(root)) {
    return {
      category: "native-addon",
      confidence: "high",
      rule: `Native desktop/WASM bridge namespace '${root}'`,
    };
  }
  if (nodeBuiltinNames.has(root)) {
    return {
      category: "node-builtin",
      confidence: "medium",
      rule: `Unprefixed Node.js built-in module name '${root}'`,
    };
  }
  if (
    root === "electron" ||
    root.startsWith("electron-") ||
    root.startsWith("@electron/") ||
    root.startsWith("@electron-forge/") ||
    root.startsWith("@electron-toolkit/") ||
    root.startsWith("@electron-builder/")
  ) {
    return {
      category: "desktop-electron",
      confidence: "high",
      rule: `Electron ecosystem namespace '${root}'`,
    };
  }
  if (
    root === "react-native" ||
    root.startsWith("react-native-") ||
    root.startsWith("@react-native/") ||
    root.startsWith("@react-native-community/") ||
    root.startsWith("@react-native-async-storage/") ||
    root === "expo" ||
    root.startsWith("expo-") ||
    root.startsWith("@expo/") ||
    root.startsWith("@react-navigation/") ||
    root.startsWith("@shopify/react-native-") ||
    root.startsWith("@gorhom/")
  ) {
    return {
      category: "rn-expo-bridge",
      confidence: "high",
      rule: `React Native / Expo ecosystem namespace '${root}'`,
    };
  }
  if (
    root.startsWith("@tarojs/") ||
    root.startsWith("taro-") ||
    root.startsWith("@dcloudio/") ||
    root.startsWith("uni-")
  ) {
    return {
      category: "cross-platform-miniapp",
      confidence: "medium",
      rule: `Mini-app cross-platform namespace '${root}'`,
    };
  }
  if (
    root.startsWith("webext-") ||
    root === "wxt" ||
    root.startsWith("@wxt-dev/") ||
    root === "webextension-polyfill"
  ) {
    return {
      category: "browser-extension",
      confidence: "high",
      rule: `Browser WebExtension namespace '${root}'`,
    };
  }
  if (
    specifier === "preact/test-utils" ||
    root === "jscodeshift" ||
    root === "@solidjs/testing-library" ||
    root.startsWith("@types/") ||
    root.startsWith("@babel/") ||
    root.startsWith("@eslint/") ||
    root === "eslint" ||
    root.startsWith("eslint-") ||
    root.startsWith("@typescript-eslint/") ||
    root.startsWith("@vitest/") ||
    root === "vitest" ||
    root.startsWith("@jest/") ||
    root === "jest" ||
    root.startsWith("jest-") ||
    root === "ts-jest" ||
    root.startsWith("@testing-library/") ||
    root.startsWith("@playwright/") ||
    root === "playwright" ||
    root.startsWith("@cypress/") ||
    root === "cypress" ||
    root === "detox" ||
    root === "mocha" ||
    root === "chai" ||
    root === "sinon" ||
    root === "nock" ||
    root === "supertest" ||
    root === "msw" ||
    root.startsWith("@mswjs/") ||
    root === "vite" ||
    root.startsWith("vite-") ||
    root.startsWith("@vitejs/") ||
    root === "rollup" ||
    root.startsWith("rollup-") ||
    root.startsWith("@rollup/") ||
    root === "unplugin" ||
    root.startsWith("unplugin-") ||
    root === "vue-eslint-parser" ||
    root === "@vue/test-utils" ||
    root.startsWith("@vue/devtools") ||
    root.startsWith("@faker-js/") ||
    root === "faker" ||
    root === "lightningcss" ||
    root === "parcel" ||
    root === "fsevents" ||
    root === "sass" ||
    root === "chokidar" ||
    root === "typed-css-modules" ||
    root === "c12" ||
    root === "fake-indexeddb" ||
    root === "pretty-quick" ||
    root === "webpack" ||
    root.startsWith("webpack-") ||
    root.startsWith("@webpack-cli/") ||
    root === "esbuild" ||
    root.startsWith("@esbuild/") ||
    root.startsWith("@swc/") ||
    root === "tsup" ||
    root === "tsdown" ||
    root === "tsx" ||
    root === "ts-node" ||
    root === "turbo" ||
    root === "tailwindcss" ||
    root.startsWith("@tailwindcss/") ||
    root === "postcss" ||
    root.startsWith("postcss-") ||
    root === "autoprefixer" ||
    root === "unocss" ||
    root.startsWith("@unocss/") ||
    root === "stylelint" ||
    root.startsWith("stylelint-") ||
    root === "prettier" ||
    root.startsWith("prettier-") ||
    root.startsWith("@commitlint/") ||
    root === "husky" ||
    root === "lint-staged" ||
    root === "oxlint" ||
    root === "oxfmt" ||
    root.startsWith("@biomejs/") ||
    root.startsWith("@dprint/") ||
    root.startsWith("@changesets/") ||
    root === "semantic-release" ||
    root === "size-limit" ||
    root === "cross-env" ||
    root === "gulp" ||
    root.startsWith("gulp-") ||
    root === "grunt" ||
    root.startsWith("grunt-") ||
    root === "storybook" ||
    root.startsWith("@storybook/") ||
    root === "vitepress" ||
    root.startsWith("vitepress-") ||
    root.startsWith("@docusaurus/") ||
    root.startsWith("@rsbuild/") ||
    root.startsWith("@rspack/") ||
    root.startsWith("@tsdown/") ||
    root.startsWith("@tsconfig/") ||
    root.startsWith("@sindresorhus/tsconfig") ||
    root === "rimraf" ||
    root === "npm-run-all" ||
    root === "concurrently" ||
    root === "cspell" ||
    root === "lefthook" ||
    root === "typescript" ||
    root === "vue-tsc" ||
    root === "tstyche" ||
    root === "benchmark" ||
    root === "mitata" ||
    root === "oxlint" ||
    root === "oxfmt" ||
    root === "wrangler"
  ) {
    return {
      category: "dev-tooling",
      confidence: "high",
      rule: `Build/test/lint tooling pattern '${root}'`,
    };
  }
  if (
    nodeServerSeedPackages.has(root) ||
    root.startsWith("@nestjs/") ||
    root === "express" ||
    root.startsWith("express-") ||
    root === "fastify" ||
    root.startsWith("@fastify/") ||
    root === "koa" ||
    root.startsWith("koa-") ||
    root === "hono" ||
    root.startsWith("@hono/") ||
    root === "h3" ||
    root.startsWith("@grpc/") ||
    root === "prisma" ||
    root.startsWith("@prisma/") ||
    root === "typeorm" ||
    root === "sequelize" ||
    root === "mongoose" ||
    root === "mongodb" ||
    root === "redis" ||
    root === "ioredis" ||
    root === "mysql" ||
    root === "mysql2" ||
    root === "pg" ||
    root === "better-sqlite3" ||
    root === "sqlite3" ||
    root === "passport" ||
    root.startsWith("passport-") ||
    root === "better-auth" ||
    root.startsWith("@better-auth/") ||
    root === "nodemailer" ||
    root === "socket.io" ||
    root === "multer" ||
    root === "ws" ||
    root === "knex" ||
    root === "ssh2" ||
    root === "dotenv" ||
    root === "fs-extra" ||
    root === "mkdirp" ||
    root === "glob" ||
    root === "tar" ||
    root === "minimist" ||
    root === "chalk" ||
    root === "prom-client" ||
    root === "undici" ||
    root === "cors" ||
    root === "winston" ||
    root === "ipaddr.js" ||
    root === "openid-client" ||
    root === "http-graceful-shutdown" ||
    root === "croner" ||
    root === "command-exists" ||
    root === "convict" ||
    root === "cheerio" ||
    root === "tough-cookie" ||
    root.endsWith("-proxy-agent") ||
    root.startsWith("@opentelemetry/") ||
    root.startsWith("@clickhouse/") ||
    root === "kafkajs" ||
    root === "node-fetch" ||
    root === "postmark" ||
    root === "posthog-node" ||
    root === "maxmind" ||
    root === "is-docker" ||
    root === "is-ci" ||
    root === "morgan" ||
    root === "drizzle-orm" ||
    root === "kysely" ||
    root === "@trpc/server" ||
    root === "resend" ||
    root === "stripe" ||
    root === "@hocuspocus/server" ||
    root.startsWith("@aws-sdk/") ||
    root === "iconv-lite" ||
    root === "imapflow" ||
    root === "rss-parser" ||
    root === "rate-limiter-flexible" ||
    root === "@notionhq/client" ||
    root === "@honeybadger-io/js" ||
    root === "srvx" ||
    root === "crossws"
  ) {
    return {
      category: "node-server",
      confidence: "high",
      rule: `Node.js server/network/DB namespace '${root}'`,
    };
  }
  if (
    root === "vue" ||
    root.startsWith("@vue/") ||
    root.startsWith("@vueuse/") ||
    root.startsWith("vue-") ||
    root === "pinia" ||
    root.startsWith("@pinia/") ||
    root === "element-plus" ||
    root.startsWith("@element-plus/") ||
    root === "naive-ui" ||
    root === "antd" ||
    root.startsWith("@ant-design/") ||
    root.startsWith("@mui/") ||
    root.startsWith("@radix-ui/") ||
    root.startsWith("@headlessui/") ||
    root === "svelte" ||
    root.startsWith("@sveltejs/") ||
    root === "next" ||
    root.startsWith("@next/") ||
    root === "nuxt" ||
    root.startsWith("@nuxt/") ||
    root.startsWith("@angular/") ||
    root === "solid-js" ||
    root === "react" ||
    root === "react-dom" ||
    root === "react-redux" ||
    root === "react-router" ||
    root === "react-router-dom" ||
    root.startsWith("@remix-run/") ||
    root === "astro" ||
    root.startsWith("astro:") ||
    root.startsWith("@astrojs/") ||
    root === "nprogress" ||
    root.startsWith("@tanstack/") ||
    root.startsWith("@umijs/") ||
    root.startsWith("@iconify/") ||
    root === "lucide-react" ||
    root === "lucide-vue-next" ||
    root.startsWith("@heroicons/") ||
    root.startsWith("@emotion/") ||
    root === "react-aria" ||
    root === "react-aria-components" ||
    root === "tippy.js" ||
    root === "class-variance-authority" ||
    root === "contentlayer" ||
    root === "next-auth" ||
    root.startsWith("@next-auth/") ||
    root === "next-themes" ||
    root === "next-contentlayer" ||
    root === "react-hook-form" ||
    root === "react-day-picker" ||
    root === "react-editor-js" ||
    root === "radix-ui" ||
    root === "react-error-boundary" ||
    root === "react-email" ||
    root === "@trpc/client" ||
    root.startsWith("@mantine/") ||
    root === "prop-types" ||
    root === "preact" ||
    root === "lit" ||
    root.startsWith("@dnd-kit/") ||
    root === "hoist-non-react-statics"
  ) {
    return {
      category: "web-ui-framework",
      confidence: "medium",
      rule: `Web UI framework ecosystem pattern '${root}'`,
    };
  }
  if (
    root.startsWith("@formatjs/") ||
    root.startsWith("@lingui/") ||
    root === "i18next" ||
    root === "react-i18next" ||
    root === "react-intl"
  ) {
    return {
      category: "i18n-library",
      confidence: "medium",
      rule: `Internationalization library namespace '${root}'`,
    };
  }
  if (
    root.startsWith("@codemirror/") ||
    root.startsWith("@tiptap/") ||
    root.startsWith("prosemirror-") ||
    root === "monaco-editor" ||
    root === "ace-builds" ||
    root === "echarts" ||
    root === "chart.js" ||
    root === "d3" ||
    root.startsWith("d3-") ||
    root === "three" ||
    root.startsWith("@react-three/") ||
    root === "pixi.js" ||
    root === "konva" ||
    root.startsWith("@editorjs/") ||
    root.startsWith("@lezer/") ||
    root.startsWith("@xterm/") ||
    root.startsWith("@xyflow/") ||
    root.startsWith("@dagrejs/") ||
    root === "@pixiv/three-vrm" ||
    root === "@pixiv/three-vrm-animation" ||
    root === "@novnc/novnc" ||
    root.startsWith("codemirror-lang-") ||
    root === "docx-preview"
  ) {
    return {
      category: "ui-heavy-widget",
      confidence: "medium",
      rule: `Heavy canvas/editor/WebGL UI library '${root}'`,
    };
  }
  if (
    browserDomSeedPackages.has(root) ||
    root.startsWith("@fontsource/") ||
    root.startsWith("@fontsource-variable/") ||
    root.startsWith("@floating-ui/")
  ) {
    return {
      category: "browser-dom",
      confidence: "medium",
      rule: `Browser DOM/CSS library '${root}'`,
    };
  }
  if (
    root.startsWith("@ohos/") ||
    root.startsWith("@ohos-rs/") ||
    root.startsWith("@nutpi/")
  ) {
    return {
      category: "harmonyos-sdk",
      confidence: "medium",
      rule: `OHPM/OpenHarmony ecosystem scope '${root}'`,
    };
  }
  return null;
}

interface GraphIndex {
  /** package name -> sorted list of transitive dependency package names */
  edgesByPkgName: Map<string, Set<string>>;
  /** package name -> best taint hit discovered via BFS */
  taintByPkgName: Map<string, HeuristicHit>;
}

function buildGraphTaintIndex(
  graphs: readonly DependencyGraph[],
  reviewedMissingPorts: ReadonlySet<string>,
): GraphIndex {
  const edgesByPkgName = new Map<string, Set<string>>();
  const reverseSets = new Map<string, Set<string>>();
  for (const graph of graphs) {
    const nodeNameById = new Map<string, string>();
    for (const node of graph.nodes) {
      nodeNameById.set(node.id, node.name);
      if (!edgesByPkgName.has(node.name)) {
        edgesByPkgName.set(node.name, new Set());
      }
      if (!reverseSets.has(node.name)) {
        reverseSets.set(node.name, new Set());
      }
    }
    for (const edge of graph.edges) {
      if (edge.resolution !== "locked" || !edge.from || !edge.to) continue;
      const fromName = nodeNameById.get(edge.from);
      const toName = nodeNameById.get(edge.to);
      if (!fromName || !toName || fromName === toName) continue;
      let fwd = edgesByPkgName.get(fromName);
      if (!fwd) {
        fwd = new Set();
        edgesByPkgName.set(fromName, fwd);
      }
      fwd.add(toName);
      let rev = reverseSets.get(toName);
      if (!rev) {
        rev = new Set();
        reverseSets.set(toName, rev);
      }
      rev.add(fromName);
    }
  }

  // Sort adjacency lists once for deterministic shortest-path tie-breaking.
  const reverseAdj = new Map<string, string[]>();
  for (const [to, froms] of reverseSets) {
    reverseAdj.set(
      to,
      [...froms].sort((a, b) => a.localeCompare(b)),
    );
  }

  // Group all taint seeds by category.
  const seedsByCategory = new Map<HeuristicCategory, string[]>();
  const allNames = [...edgesByPkgName.keys()].sort((a, b) =>
    a.localeCompare(b),
  );
  for (const name of allNames) {
    const cat = classifySeedPackage(name, reviewedMissingPorts);
    if (!cat) continue;
    let list = seedsByCategory.get(cat);
    if (!list) {
      list = [];
      seedsByCategory.set(cat, list);
    }
    list.push(name);
  }

  // Multi-source reverse BFS ordered by descending category priority: O(C * (V + E)) instead of O(V * (V + E)).
  const categories = [...seedsByCategory.keys()].sort(
    (a, b) => categoryPriority[b] - categoryPriority[a] || a.localeCompare(b),
  );
  const taintByPkgName = new Map<string, HeuristicHit>();

  for (const category of categories) {
    const seeds = seedsByCategory.get(category)!;
    const dist = new Map<string, number>();
    const nextHop = new Map<string, string>();
    const queue: string[] = [];

    // Seed distance 0 with all nodes of this category (skip self-taint; only propagate to callers at dist >= 1).
    for (const seed of seeds) {
      dist.set(seed, 0);
      queue.push(seed);
    }

    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++]!;
      const d = dist.get(curr)!;
      if (d >= maxGraphDepth) continue;
      // Stop taint propagation through build-tool/watcher/ORM hubs so optional dev tooling does not falsely taint runtime libraries.
      if (d >= 1 && taintBridgeStopPackages.has(curr)) continue;
      const parents = reverseAdj.get(curr);
      if (!parents) continue;
      for (const parent of parents) {
        if (dist.has(parent)) continue;
        dist.set(parent, d + 1);
        nextHop.set(parent, curr);
        queue.push(parent);
      }
    }

    for (const [node, d] of dist) {
      if (d < 1 || taintByPkgName.has(node)) continue;
      const via: string[] = [node];
      let cursor = node;
      while (via.length <= maxGraphDepth + 1) {
        const hop = nextHop.get(cursor);
        if (!hop) break;
        via.push(hop);
        cursor = hop;
      }
      taintByPkgName.set(node, {
        tier: "graph-taint",
        category,
        confidence: d <= 2 ? "high" : "medium",
        via,
        evidence: `Transitive lockfile dependency reaches '${via[via.length - 1]}' (${category}) at depth ${d}: ${via.join(" -> ")}`,
        recommendedAction: categoryActions[category],
      });
    }
  }

  return { edgesByPkgName, taintByPkgName };
}

function inspectInstalledManifest(
  projectRootReal: string,
  pkgName: string,
): HeuristicHit | null {
  if (
    !pkgName ||
    pkgName.includes("..") ||
    pkgName.includes("\\") ||
    isAbsolute(pkgName)
  ) {
    return null;
  }
  const parts = pkgName.split("/");
  if (parts.length > 2 || parts.some((p) => !p || p === "." || p === "..")) {
    return null;
  }
  const pkgDir = join(projectRootReal, "node_modules", ...parts);
  const manifestPath = join(pkgDir, "package.json");
  try {
    if (!existsSync(manifestPath)) return null;
    const lst = lstatSync(manifestPath);
    if (!lst.isFile() || lst.isSymbolicLink() || lst.size > maxManifestBytes) {
      return null;
    }
    const realManifest = realpathSync(manifestPath);
    const rel = relative(projectRootReal, realManifest);
    if (isAbsolute(rel) || rel === ".." || rel.startsWith(`..${sep}`)) {
      return null;
    }
    const parsed = JSON.parse(readFileSync(realManifest, "utf8")) as Record<
      string,
      unknown
    >;
    if (!parsed || typeof parsed !== "object") return null;

    // 1. Strong native addon indicators.
    if (
      parsed.gypfile === true ||
      Boolean(parsed.binary) ||
      Boolean(parsed.napi) ||
      existsSync(join(pkgDir, "binding.gyp"))
    ) {
      return {
        tier: "manifest-static",
        category: "native-addon",
        confidence: "high",
        evidence:
          "Installed package manifest/directory indicates a native C++/NAPI addon (gypfile/binding.gyp/binary/napi).",
        recommendedAction: categoryActions["native-addon"],
      };
    }

    // 2. Declared runtime dependencies / peerDependencies.
    const deps =
      parsed.dependencies && typeof parsed.dependencies === "object"
        ? (parsed.dependencies as Record<string, unknown>)
        : {};
    const peers =
      parsed.peerDependencies && typeof parsed.peerDependencies === "object"
        ? (parsed.peerDependencies as Record<string, unknown>)
        : {};
    const depNames = Object.keys(deps).sort((a, b) => a.localeCompare(b));
    const peerNames = Object.keys(peers).sort((a, b) => a.localeCompare(b));

    for (const d of depNames) {
      if (nativeSeedPackages.has(d)) {
        return {
          tier: "manifest-static",
          category: "native-addon",
          confidence: "high",
          evidence: `Installed package.json declares native addon dependency '${d}'.`,
          via: [pkgName, d],
          recommendedAction: categoryActions["native-addon"],
        };
      }
      if (d.startsWith("node:")) {
        return {
          tier: "manifest-static",
          category: "node-builtin",
          confidence: "high",
          evidence: `Installed package.json declares '${d}' dependency.`,
          via: [pkgName, d],
          recommendedAction: categoryActions["node-builtin"],
        };
      }
    }

    for (const p of peerNames) {
      if (p === "electron") {
        return {
          tier: "manifest-static",
          category: "desktop-electron",
          confidence: "high",
          evidence:
            "Installed package.json declares peerDependency 'electron'.",
          via: [pkgName, p],
          recommendedAction: categoryActions["desktop-electron"],
        };
      }
      if (p === "react-native" || p === "expo") {
        return {
          tier: "manifest-static",
          category: "rn-expo-bridge",
          confidence: "high",
          evidence: `Installed package.json declares peerDependency '${p}'.`,
          via: [pkgName, p],
          recommendedAction: categoryActions["rn-expo-bridge"],
        };
      }
      if (p === "@tarojs/taro") {
        return {
          tier: "manifest-static",
          category: "cross-platform-miniapp",
          confidence: "medium",
          evidence:
            "Installed package.json declares peerDependency '@tarojs/taro'.",
          via: [pkgName, p],
          recommendedAction: categoryActions["cross-platform-miniapp"],
        };
      }
      if (
        p === "vue" ||
        p === "svelte" ||
        p === "next" ||
        p === "nuxt" ||
        p === "react-dom" ||
        p === "@angular/core"
      ) {
        return {
          tier: "manifest-static",
          category: "web-ui-framework",
          confidence: "medium",
          evidence: `Installed package.json declares peerDependency '${p}'.`,
          via: [pkgName, p],
          recommendedAction: categoryActions["web-ui-framework"],
        };
      }
      if (
        p === "webpack" ||
        p === "vite" ||
        p === "rollup" ||
        p === "eslint" ||
        p === "vitest" ||
        p === "jest" ||
        p === "typescript"
      ) {
        return {
          tier: "manifest-static",
          category: "dev-tooling",
          confidence: "high",
          evidence: `Installed package.json declares tooling peerDependency '${p}'.`,
          via: [pkgName, p],
          recommendedAction: categoryActions["dev-tooling"],
        };
      }
    }

    // 3. Static entry-file check when dependencies are empty (pure-JS candidate vs Node/DOM imports).
    if (depNames.length === 0 && !parsed.os && !parsed.cpu) {
      const mainRel =
        typeof parsed.module === "string"
          ? parsed.module
          : typeof parsed.main === "string"
            ? parsed.main
            : null;
      if (
        mainRel &&
        !isAbsolute(mainRel) &&
        !mainRel.includes("..") &&
        /\.[cm]?js$/i.test(mainRel)
      ) {
        const entryPath = join(pkgDir, mainRel);
        if (existsSync(entryPath)) {
          const est = lstatSync(entryPath);
          if (
            est.isFile() &&
            !est.isSymbolicLink() &&
            est.size <= maxEntryBytes
          ) {
            const realEntry = realpathSync(entryPath);
            const entryRel = relative(projectRootReal, realEntry);
            if (
              !isAbsolute(entryRel) &&
              entryRel !== ".." &&
              !entryRel.startsWith(`..${sep}`)
            ) {
              const code = readFileSync(realEntry, "utf8");
              const nodeMatch =
                /(?:from|require\()\s*['"](node:[a-z_/-]+|(?:fs|net|tls|dgram|dns|child_process|worker_threads|cluster|http|http2|https|os|crypto|zlib|readline|vm|v8|inspector))['"]/.exec(
                  code,
                );
              if (nodeMatch) {
                return {
                  tier: "manifest-static",
                  category: "node-builtin",
                  confidence: "medium",
                  evidence: `Zero-dep installed entry references Node built-in '${nodeMatch[1]}'.`,
                  recommendedAction: categoryActions["node-builtin"],
                };
              }
              const domMatch =
                /\b(?:window|document|localStorage|sessionStorage|XMLHttpRequest|indexedDB)\s*[.(]/.exec(
                  code,
                );
              if (domMatch) {
                return {
                  tier: "manifest-static",
                  category: "browser-dom",
                  confidence: "medium",
                  evidence: `Zero-dep installed entry references browser global '${domMatch[0].trim()}'.`,
                  recommendedAction: categoryActions["browser-dom"],
                };
              }
              return {
                tier: "manifest-static",
                category: "pure-js-candidate",
                confidence: "low",
                evidence:
                  "Zero declared dependencies and no Node/DOM references found in local entry file (unreviewed).",
                recommendedAction: categoryActions["pure-js-candidate"],
              };
            }
          }
        }
      }
      return {
        tier: "manifest-static",
        category: "pure-js-candidate",
        confidence: "low",
        evidence:
          "Installed package.json declares zero runtime dependencies and no native addon indicators (unreviewed).",
        recommendedAction: categoryActions["pure-js-candidate"],
      };
    }

    return null;
  } catch {
    return null;
  }
}

export interface BuildAdvisoryTriageOptions {
  report: ScanReport;
  dependencies: readonly DependencyAssessment[];
  apiAssessments: readonly ApiAssessment[];
  projectDir?: string;
}

/**
 * Deterministic, unreviewed structural advisory triage engine.
 * Combines transitive lockfile graph taint propagation, offline installed manifest signals,
 * ecosystem namespace patterns, and devDependencies section scoping.
 * Never overrides verified rule or knowledge classifications.
 */
export function buildAdvisoryTriage(
  options: BuildAdvisoryTriageOptions,
): AdvisoryTriage {
  const { report, dependencies, apiAssessments, projectDir } = options;

  const reviewedMissingPorts = new Set(
    dependencies
      .filter((d) => d.classification === "missing-port")
      .map((d) => d.name),
  );

  // Track which packages appear in runtime sections vs devDependencies-only.
  const runtimeDeclaredPkgs = new Set<string>();
  const devOnlyDeclaredPkgs = new Set<string>();
  for (const d of dependencies) {
    if (d.section === "devDependencies") {
      devOnlyDeclaredPkgs.add(d.name);
    } else {
      runtimeDeclaredPkgs.add(d.name);
    }
  }
  for (const pkg of runtimeDeclaredPkgs) {
    devOnlyDeclaredPkgs.delete(pkg);
  }

  // Build transitive graph taint index across root + all workspace modules.
  const graphs: DependencyGraph[] = [
    report.dependencyGraph,
    ...(report.modules ?? []).map((m) => m.dependencyGraph),
  ];
  const graphIndex = buildGraphTaintIndex(graphs, reviewedMissingPorts);

  // Cache safe offline node_modules manifest checks (bounded count).
  let projectRootReal: string | null = null;
  if (projectDir) {
    try {
      const candidate = realpathSync(projectDir);
      if (existsSync(join(candidate, "node_modules"))) {
        projectRootReal = candidate;
      }
    } catch {
      projectRootReal = null;
    }
  }
  const manifestCache = new Map<string, HeuristicHit | null>();
  let manifestLookups = 0;
  function getManifestHint(pkgName: string): HeuristicHit | null {
    if (!projectRootReal) return null;
    if (manifestCache.has(pkgName)) return manifestCache.get(pkgName)!;
    if (manifestLookups >= maxManifestLookups) return null;
    manifestLookups++;
    const hit = inspectInstalledManifest(projectRootReal, pkgName);
    manifestCache.set(pkgName, hit);
    return hit;
  }

  function isInternalDependency(dep: DependencyAssessment): boolean {
    return (
      dep.specifier === "[local-reference]" ||
      dep.specifier.startsWith("workspace:") ||
      dep.specifier.startsWith("file:") ||
      dep.specifier.startsWith("link:") ||
      dep.excludedRecordReasons.some(
        (r) =>
          r.reasons.includes("ohpm-source") ||
          r.reasons.includes("workspace-protocol"),
      )
    );
  }

  function triagePackage(
    pkgName: string,
    section?: DependencyAssessment["section"],
  ): HeuristicHit | null {
    const manifestHit = getManifestHint(pkgName);
    if (manifestHit && manifestHit.confidence === "high") return manifestHit;

    const taintHit = graphIndex.taintByPkgName.get(pkgName);
    const nsHit = classifyNamespacePattern(pkgName);
    if (nsHit) {
      // Dev-tooling and cross-platform/mini-app packages keep their primary category instead of being mislabeled via transitive build/watcher deps.
      if (
        nsHit.category === "dev-tooling" ||
        nsHit.category === "cross-platform-miniapp" ||
        nsHit.category === "harmonyos-sdk" ||
        nsHit.category === "harmonyos-legacy-system" ||
        nsHit.category === "node-builtin" ||
        nsHit.category === "bun-deno-builtin"
      ) {
        return {
          tier: "namespace-pattern",
          category: nsHit.category,
          confidence: nsHit.confidence,
          evidence: nsHit.rule,
          recommendedAction: categoryActions[nsHit.category],
        };
      }
      // For known web/node/ui ecosystems, only override with taintHit if it is a genuine runtime native/Electron/RN bridge.
      if (
        !taintHit ||
        (taintHit.category !== "native-addon" &&
          taintHit.category !== "desktop-electron" &&
          taintHit.category !== "rn-expo-bridge")
      ) {
        return {
          tier: "namespace-pattern",
          category: nsHit.category,
          confidence: nsHit.confidence,
          evidence: nsHit.rule,
          recommendedAction: categoryActions[nsHit.category],
        };
      }
    }
    if (taintHit) return taintHit;

    if (manifestHit) return manifestHit;

    if (section === "devDependencies" || devOnlyDeclaredPkgs.has(pkgName)) {
      return {
        tier: "section-scope",
        category: "dev-tooling",
        confidence: "medium",
        evidence: "Declared only in devDependencies (non-runtime scope).",
        recommendedAction: categoryActions["dev-tooling"],
      };
    }

    return null;
  }

  // 1. Triage unknown external dependencies (preserving exact report order semantics).
  const triagedDependencies: DependencyHeuristicTriage[] = [];
  let totalUnknownRuntimeDeps = 0;
  let triagedRuntimeDeps = 0;

  for (const dep of dependencies) {
    if (dep.classification !== "unknown") continue;
    if (isInternalDependency(dep)) continue;
    const isRuntime = dep.section !== "devDependencies";
    if (isRuntime) totalUnknownRuntimeDeps++;
    const hit = triagePackage(dep.name, dep.section);
    if (hit) {
      if (isRuntime) triagedRuntimeDeps++;
      triagedDependencies.push({
        modulePath: dep.modulePath,
        name: dep.name,
        section: dep.section,
        tier: hit.tier,
        category: hit.category,
        confidence: hit.confidence,
        evidence: hit.evidence,
        ...(hit.via ? { via: hit.via } : {}),
        recommendedAction: hit.recommendedAction,
      });
    }
  }

  // 2. Triage unknown external API modules (skip relative paths and local-internal-module).
  const apiCounts = new Map<string, number>();
  let totalUnknownExternalApiCalls = 0;
  for (const api of apiAssessments) {
    if (api.status !== "unknown") continue;
    if (api.reason === "local-internal-module") continue;
    if (api.module.startsWith(".") || api.module.startsWith("/")) continue;
    totalUnknownExternalApiCalls++;
    apiCounts.set(api.module, (apiCounts.get(api.module) ?? 0) + 1);
  }

  const triagedApiModules: ApiModuleHeuristicTriage[] = [];
  let triagedExternalApiCalls = 0;
  const byCategory = new Map<string, number>();
  const byTier = new Map<string, number>();

  for (const [mod, callCount] of [...apiCounts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
  )) {
    const packageRoot = normalizePackageRoot(mod);
    const nsExact = classifyNamespacePattern(mod);
    const hit = nsExact
      ? {
          tier: "namespace-pattern" as const,
          category: nsExact.category,
          confidence: nsExact.confidence,
          evidence: nsExact.rule,
          recommendedAction: categoryActions[nsExact.category],
        }
      : triagePackage(packageRoot);
    if (hit) {
      triagedExternalApiCalls += callCount;
      byCategory.set(
        hit.category,
        (byCategory.get(hit.category) ?? 0) + callCount,
      );
      byTier.set(hit.tier, (byTier.get(hit.tier) ?? 0) + callCount);
      triagedApiModules.push({
        module: mod,
        packageRoot,
        callCount,
        tier: hit.tier,
        category: hit.category,
        confidence: hit.confidence,
        evidence: hit.evidence,
        ...(hit.via ? { via: hit.via } : {}),
        recommendedAction: hit.recommendedAction,
      });
    }
  }

  const sortCounts = (map: Map<string, number>) =>
    [...map.entries()]
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));

  return {
    disclaimer,
    dependencies: triagedDependencies,
    apiModules: triagedApiModules,
    summary: {
      totalUnknownRuntimeDeps,
      triagedRuntimeDeps,
      unclassifiedRuntimeDeps: totalUnknownRuntimeDeps - triagedRuntimeDeps,
      totalUnknownExternalApiCalls,
      triagedExternalApiCalls,
      unclassifiedExternalApiCalls:
        totalUnknownExternalApiCalls - triagedExternalApiCalls,
      byCategory: sortCounts(byCategory),
      byTier: sortCounts(byTier),
    },
  };
}
