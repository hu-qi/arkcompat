import type {
  DeclaredDependency,
  DependencyEdge,
  DependencyGraph,
  DependencySection,
  Limitation,
  LockedPackage,
  ModuleInventory,
} from "@arkcompat/contracts";
import {
  dependencies,
  effectiveDependencies,
  packageName,
  publicSpecifier,
  record,
} from "./declarations.js";
import { npmAliasTarget, registryRangeStatus } from "./registry-range.js";
import {
  discoverWorkspaceManifests,
  workspaceSelections,
} from "./workspace-discovery.js";

const source = "bun.lock";
const maxLines = 200000;
const maxLineLength = 16384;
const maxEntries = 10000;
const maxEdges = 20000;
const NON_REGISTRY_SPEC_RE =
  /^(workspace:|file:|link:|patch:|portal:|exec:|virtual:|catalog:|git\+|git:|git@|github:|gitlab:|bitbucket:|https?:|ssh:|ftp:|\.\.?([\\/]|$)|~([\\/]|$)|\/|[A-Za-z]:\\)/;

export interface BunWorkspaceRecord {
  path: string;
  entries: Map<string, DeclaredDependency>;
}

function fail(detail: string): never {
  throw new Error(`${source}: ${detail}`);
}

function isNonRegistrySpecifier(specifier: string): boolean {
  return NON_REGISTRY_SPEC_RE.test(specifier) || /:\/\//.test(specifier);
}

/** Strip JSONC comments and trailing commas without evaluating code or modifying string literals. */
function parseJsonc(text: string): unknown {
  const lines = text.split(/\r?\n/);
  if (lines.length > maxLines) fail(`line count limit exceeded (${maxLines})`);
  for (const line of lines) {
    if (line.length > maxLineLength)
      fail(`line length limit exceeded (${maxLineLength})`);
  }
  const stripped = text
    .replace(
      /("(?:\\.|[^"\\])*")|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
      (match, str: string | undefined) => str ?? "",
    )
    .replace(/,(\s*[}\]])/g, "$1");
  try {
    return JSON.parse(stripped);
  } catch {
    return fail("Invalid or unsupported JSONC");
  }
}

interface BunDescriptor {
  name: string;
  version: string;
}

function parseRegistryDescriptor(value: string): BunDescriptor | null {
  if (value.length > 2048) return null;
  const match =
    /^((?:@[a-zA-Z0-9._~-]+\/)?[a-zA-Z0-9._~-]+)@(\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?(?:\+[a-zA-Z0-9.-]+)?)$/.exec(
      value,
    );
  if (!match || !packageName(match[1]!)) return null;
  return { name: match[1]!, version: match[2]! };
}

function parseWorkspaceDescriptor(
  value: string,
): { name: string; path: string } | null {
  if (value.length > 2048) return null;
  const match =
    /^((?:@[a-zA-Z0-9._~-]+\/)?[a-zA-Z0-9._~-]+)@workspace:(.+)$/.exec(value);
  if (!match || !packageName(match[1]!)) return null;
  const wsPath = match[2]!;
  if (
    wsPath.length > 1024 ||
    wsPath.includes("\\") ||
    wsPath.includes("\0") ||
    wsPath.includes(":") ||
    wsPath.startsWith("/") ||
    (wsPath !== "." &&
      wsPath
        .split("/")
        .some(
          (p) =>
            !p ||
            p === "." ||
            p === ".." ||
            !/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(p),
        ))
  )
    return null;
  return { name: match[1]!, path: wsPath };
}

function installNameFromKey(key: string): string | null {
  const parts = key.split("/");
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1]!;
  const prev = parts.length >= 2 ? parts[parts.length - 2]! : "";
  const candidate = prev.startsWith("@") ? `${prev}/${last}` : last;
  return packageName(candidate) ? candidate : null;
}

function safeWorkspacePath(path: string): boolean {
  if (path === "") return true;
  if (path.length > 1024) return false;
  return path
    .split("/")
    .every(
      (p) => p && p !== "." && p !== ".." && /^[a-zA-Z0-9@._~ -]+$/.test(p),
    );
}

function lookupPackageKey(
  keyMap: ReadonlySet<string>,
  fromKey: string,
  depName: string,
): string | null {
  if (!fromKey) {
    return keyMap.has(depName) ? depName : null;
  }
  let prefix = fromKey;
  while (prefix) {
    const nested = `${prefix}/${depName}`;
    if (keyMap.has(nested)) return nested;
    const slash = prefix.lastIndexOf("/");
    if (slash < 0) break;
    const parent = prefix.slice(0, slash);
    const parentSlash = parent.lastIndexOf("/");
    const tail = parentSlash < 0 ? parent : parent.slice(parentSlash + 1);
    prefix = tail.startsWith("@")
      ? parentSlash < 0
        ? ""
        : parent.slice(0, parentSlash)
      : parent;
  }
  return keyMap.has(depName) ? depName : null;
}

function workspaceDeclarationMap(
  entry: Record<string, unknown>,
): Map<string, DeclaredDependency> {
  const map = new Map<string, DeclaredDependency>();
  for (const dep of dependencies(entry, source)) {
    map.set(JSON.stringify([dep.section, dep.name]), dep);
  }
  return map;
}

/** Bun text lockfile (`bun.lock`, `lockfileVersion: 1`) graph parser. Never executes scripts or leaks URLs. */
export function bunGraph(text: string, declared: DeclaredDependency[]) {
  const graph: DependencyGraph = {
    source,
    lockfileVersion: null,
    nodes: [],
    edges: [],
  };
  const limitations: Limitation[] = [];
  const workspaces: BunWorkspaceRecord[] = [];
  const raw = parseJsonc(text);
  if (!record(raw)) return fail("expected a JSONC object");
  if (
    typeof raw.lockfileVersion !== "number" ||
    !Number.isSafeInteger(raw.lockfileVersion) ||
    raw.lockfileVersion < 1
  )
    return fail("expected a positive integer lockfileVersion");
  graph.lockfileVersion = raw.lockfileVersion;
  if (graph.lockfileVersion !== 1) {
    return {
      graph,
      parsed: false,
      workspaces,
      limitations: [
        { code: "unsupported-bun-lockfile-version", path: source },
        { code: "transitive-dependencies-not-analyzed" },
      ],
    };
  }
  const rawWorkspaces = raw.workspaces === undefined ? {} : raw.workspaces;
  if (!record(rawWorkspaces)) return fail("workspaces must be an object");
  if (Object.keys(rawWorkspaces).length > maxEntries)
    return fail(`workspace count limit exceeded (${maxEntries})`);
  let rootWorkspace: Map<string, DeclaredDependency> = new Map();
  for (const wsPath of Object.keys(rawWorkspaces).sort()) {
    if (!safeWorkspacePath(wsPath)) return fail("unsafe workspace path");
    const entry = rawWorkspaces[wsPath];
    if (!record(entry)) return fail("workspace entry must be an object");
    const depMap = workspaceDeclarationMap(entry);
    if (wsPath === "") rootWorkspace = depMap;
    else workspaces.push({ path: wsPath, entries: depMap });
  }
  const rawPackages = raw.packages === undefined ? {} : raw.packages;
  if (!record(rawPackages)) return fail("packages must be an object");
  const pkgKeys = Object.keys(rawPackages).sort();
  if (pkgKeys.length > maxEntries)
    return fail(`package count limit exceeded (${maxEntries})`);

  const nodeByKey = new Map<string, LockedPackage>();
  const metaByKey = new Map<string, Record<string, unknown>>();
  const workspaceNodeByName = new Map<string, LockedPackage>();
  const unsupportedKeys = new Set<string>();
  const keySet = new Set<string>(pkgKeys);

  for (const key of pkgKeys) {
    const tuple = rawPackages[key];
    if (!Array.isArray(tuple) || typeof tuple[0] !== "string")
      return fail("package entry must be a tuple starting with a descriptor");
    if (tuple.length > 4)
      return fail("package entry tuple exceeds expected length");
    const descriptorText = tuple[0];
    const installName = installNameFromKey(key);
    if (!installName) return fail("invalid package key");
    const ws = parseWorkspaceDescriptor(descriptorText);
    if (ws) {
      const node: LockedPackage = {
        id: `bun-workspace:${ws.path}`,
        installName,
        name: ws.name,
        version: null,
        link: true,
      };
      nodeByKey.set(key, node);
      workspaceNodeByName.set(ws.name, node);
      continue;
    }
    const reg = parseRegistryDescriptor(descriptorText);
    if (!reg) {
      unsupportedKeys.add(key);
      limitations.push({
        code: "bun-package-identity-unsupported",
        path: source,
      });
      continue;
    }
    const meta = tuple[2];
    if (meta !== undefined && !record(meta))
      return fail("package metadata must be an object");
    const node: LockedPackage = {
      id: `bun:${key}`,
      installName,
      name: reg.name,
      version: reg.version,
      link: false,
    };
    nodeByKey.set(key, node);
    graph.nodes.push(node);
    if (record(meta)) {
      dependencies(meta, source);
      metaByKey.set(key, meta);
    }
  }

  function addEdge(
    fromId: string,
    fromKey: string,
    declaration: Pick<DeclaredDependency, "name" | "specifier" | "section">,
  ) {
    if (graph.edges.length >= maxEdges)
      return fail(`edge count limit exceeded (${maxEdges})`);
    if (!packageName(declaration.name)) return fail("invalid dependency name");
    const isUnsupported =
      declaration.section === "peerDependencies" ||
      isNonRegistrySpecifier(declaration.specifier);
    const targetKey = lookupPackageKey(keySet, fromKey, declaration.name);
    const node =
      targetKey && !unsupportedKeys.has(targetKey)
        ? nodeByKey.get(targetKey)
        : undefined;
    const expectedName = declaration.specifier.startsWith("npm:")
      ? npmAliasTarget(declaration.specifier)
      : declaration.name;
    let resolution: DependencyEdge["resolution"];
    if (isUnsupported) {
      resolution = "unsupported";
    } else if (node && node.link) {
      resolution = "unsupported";
    } else if (!node) {
      resolution =
        targetKey && unsupportedKeys.has(targetKey) ? "unsupported" : "missing";
    } else if (
      expectedName === null ||
      node.name !== expectedName ||
      registryRangeStatus(declaration.specifier, node.version!) === "mismatch"
    ) {
      resolution = "mismatch";
    } else {
      resolution = "locked";
    }
    graph.edges.push({
      from: fromId,
      name: declaration.name,
      section: declaration.section,
      specifier: publicSpecifier(declaration.specifier),
      to: node?.id ?? null,
      resolution,
    });
    if (resolution !== "locked") {
      limitations.push({
        code:
          resolution === "mismatch"
            ? "dependency-range-mismatch"
            : resolution === "missing"
              ? "dependency-edge-missing"
              : "dependency-edge-unsupported",
        path: fromId || "package.json",
      });
    }
  }

  let mismatch = false;
  const consumed = new Set<string>();
  for (const dep of effectiveDependencies(declared)) {
    const key = JSON.stringify([dep.section, dep.name]);
    const wsDep = rootWorkspace.get(key);
    if (wsDep) {
      consumed.add(key);
      if (wsDep.specifier !== dep.specifier) mismatch = true;
    } else if (dep.section !== "peerDependencies") {
      mismatch = true;
    }
    addEdge("", "", dep);
  }
  for (const key of rootWorkspace.keys()) {
    if (!consumed.has(key)) mismatch = true;
  }
  if (mismatch) {
    limitations.push({ code: "manifest-lockfile-mismatch", path: source });
  }

  for (const [key, meta] of metaByKey) {
    const node = nodeByKey.get(key)!;
    const deps = effectiveDependencies(dependencies(meta, source)).filter(
      (d) => d.section !== "devDependencies",
    );
    for (const dep of deps) addEdge(node.id, key, dep);
  }

  limitations.push(
    { code: "dependency-ranges-partially-validated" },
    { code: "lockfile-install-state-not-verified" },
  );
  return { graph, parsed: true, workspaces, limitations };
}

export async function scanBunWorkspaces(options: {
  root: string;
  manifest: Record<string, unknown>;
  graph: DependencyGraph;
  workspaces: BunWorkspaceRecord[];
  parsed: boolean;
  excluded: ReadonlySet<string>;
  read: (path: string) => Promise<string>;
}): Promise<{
  modules: { inventory: ModuleInventory; manifestText: string }[];
  limitations: Limitation[];
}> {
  const selections = workspaceSelections(options.manifest, "bun-workspace");
  const limitations = [...selections.limitations];
  if (!selections.entries.length) return { modules: [], limitations };
  const discovery = await discoverWorkspaceManifests({
    root: options.root,
    entries: selections.entries,
    excluded: options.excluded,
    read: options.read,
    codePrefix: "bun-workspace",
  });
  limitations.push(...discovery.limitations);
  const wsByPath = new Map(options.workspaces.map((w) => [w.path, w]));
  const nodeById = new Map(options.graph.nodes.map((n) => [n.id, n]));
  const topNodeByName = new Map<string, LockedPackage>();
  for (const node of options.graph.nodes) {
    if (node.id.startsWith("bun:") && !node.id.slice(4).includes("/")) {
      topNodeByName.set(node.installName, node);
    } else if (
      node.id.startsWith("bun:@") &&
      node.id.slice(4).split("/").length === 2
    ) {
      topNodeByName.set(node.installName, node);
    }
  }
  const modules: { inventory: ModuleInventory; manifestText: string }[] = [];
  const edgesByFrom = new Map<string, DependencyEdge[]>();
  for (const e of options.graph.edges) {
    const arr = edgesByFrom.get(e.from) ?? [];
    arr.push(e);
    edgesByFrom.set(e.from, arr);
  }
  for (const ws of discovery.manifests) {
    const inventory: ModuleInventory = {
      kind: "bun",
      path: ws.path,
      dependencies: ws.dependencies.map((d) => ({
        ...d,
        specifier: publicSpecifier(d.specifier),
      })),
      dependencyGraph: {
        source: options.graph.source,
        lockfileVersion: options.graph.lockfileVersion,
        nodes: [],
        edges: [],
      },
      coverage: "declarations-only",
    };
    const lockWs = wsByPath.get(ws.path);
    if (!options.parsed || !lockWs) {
      limitations.push({
        code: !options.parsed
          ? "bun-workspace-lock-not-parsed"
          : "bun-workspace-lock-entry-missing",
        path: ws.manifestPath,
      });
      modules.push({ inventory, manifestText: ws.text });
      continue;
    }
    const reachable = new Set<string>();
    const modEdges: DependencyEdge[] = [];
    const queue: string[] = [];
    for (const dep of effectiveDependencies(ws.dependencies)) {
      const section: DependencySection = dep.section;
      const isUnsupported =
        section === "peerDependencies" || isNonRegistrySpecifier(dep.specifier);
      const node = topNodeByName.get(dep.name);
      const expectedName = dep.specifier.startsWith("npm:")
        ? npmAliasTarget(dep.specifier)
        : dep.name;
      const resolution: DependencyEdge["resolution"] = isUnsupported
        ? "unsupported"
        : !node
          ? "missing"
          : expectedName === null ||
              node.name !== expectedName ||
              registryRangeStatus(dep.specifier, node.version!) === "mismatch"
            ? "mismatch"
            : "locked";
      modEdges.push({
        from: "",
        name: dep.name,
        specifier: publicSpecifier(dep.specifier),
        section,
        to: node?.id ?? null,
        resolution,
      });
      if (node && (resolution === "locked" || resolution === "mismatch")) {
        if (!reachable.has(node.id)) {
          reachable.add(node.id);
          queue.push(node.id);
        }
      }
    }
    while (queue.length && modEdges.length < maxEdges) {
      const from = queue.shift()!;
      for (const edge of edgesByFrom.get(from) ?? []) {
        if (edge.section === "devDependencies") continue;
        modEdges.push(edge);
        if (edge.to && !reachable.has(edge.to) && nodeById.has(edge.to)) {
          reachable.add(edge.to);
          queue.push(edge.to);
        }
      }
    }
    inventory.dependencyGraph = {
      source: options.graph.source,
      lockfileVersion: options.graph.lockfileVersion,
      nodes: [...reachable]
        .sort()
        .map((id) => nodeById.get(id)!)
        .filter(Boolean),
      edges: modEdges,
    };
    inventory.coverage = "bun-lockfile-partial";
    modules.push({ inventory, manifestText: ws.text });
  }
  return { modules, limitations };
}
