# @arkcompat/cli

Scan a JavaScript or TypeScript project locally for HarmonyOS migration work.
Use Node.js 22.13+ on the 22 line or Node.js 24. Scanning reads project files
without installing project dependencies or running their scripts.

## Scan a project

From a separate directory with a local npm installation of this package, set
`project` to the source directory. The examples use a POSIX shell.

```sh
project=/path/to/project
cli=./node_modules/.bin/arkcompat
"$cli" --version
"$cli" scan "$project" --runtime arkts --release 6.0.0 --api-level 20 > scan.json
```

Use `--format markdown` or `--format sarif` to change the scan output.
Inventory findings report unknown compatibility. To inspect one finding, use
its full ID from scan.json and the same project and target.

```sh
id=$(node -p "require('./scan.json').findings[0]?.id || ''")
if [ -n "$id" ]; then
  "$cli" explain "$project" --finding-id "$id" --runtime arkts --release 6.0.0 --api-level 20
fi
```

## Assess with the included data

The npm package includes static API rules (`data/rules/harmonyos-api-rules.json`),
a compatibility knowledge snapshot (`data/knowledge/package-compatibility.json`),
and the OHPM registry index (`data/catalog/ohpm-registry-index.json`).
`arkcompat assess` auto-loads them by default (enabling unreviewed structural
`advisoryTriage` in reports); you can also pass snapshot files explicitly to pin
a repeatable UTC decision time:

```sh
pkg=./node_modules/@arkcompat/cli
rules="$pkg/data/rules/harmonyos-api-rules.json"
knowledge="$pkg/data/knowledge/package-compatibility.json"
as_of=$(node -p "require(process.argv[1]).generatedAt" "$knowledge")
"$cli" assess "$project" --runtime arkts --release 6.0.0 --api-level 20 \
  --rules "$rules" --knowledge "$knowledge" --as-of "$as_of" --format markdown > assessment.md
```

Omit `--format markdown` for JSON with snapshot identities, counts and source
locations. Review matched rules and recommended actions against your SDK.
Unreviewed candidates cannot yield replacement recommendations. An unknown
result needs further investigation. Keep project reports private until you
have reviewed paths and dependency names.

See the [source and license register](https://github.com/hu-qi/arkcompat/blob/main/docs/DATA-PROVENANCE-REGISTER.md)
and [CLI packaging instructions](https://github.com/hu-qi/arkcompat/blob/main/docs/CLI-PACKAGE-REHEARSAL.md).
