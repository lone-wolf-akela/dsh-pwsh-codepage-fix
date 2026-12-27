import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const readText = (relativePath) => readFileSync(join(root, relativePath), "utf8");

test("manifest is ready for public npm publication", () => {
  assert.equal(manifest.name, "@lone-wolf-akela/dsh-pwsh-codepage-fix");
  assert.match(manifest.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?$/u);
  assert.notEqual(manifest.private, true, "a private package is refused by npm publish");
  assert.equal(manifest.publishConfig?.access, "public", "scoped packages default to restricted access");
  assert.equal(manifest.license, "MIT");
  assert.ok(existsSync(join(root, "LICENSE")), "the SPDX license must ship as LICENSE");
  assert.equal(manifest.main, "lib/index.js");
  assert.equal(manifest.dsh?.bundle?.patch, "./cordis.patch.yml");
  assert.equal(manifest.scripts?.prepublishOnly, "npm test", "npm publish must run the test suite first");
});

test("the declared DSH requirement matches the supported release", () => {
  assert.equal(manifest.engines?.dsh, "^0.4.0-rc.1");
  assert.equal(manifest.peerDependencies?.["@deepseek-ai/dsh-pwsh-sandbox"], "^0.4.0-rc.1");
});

test("every runtime entry point and shipped metadata file exists", () => {
  for (const relativePath of [
    "lib/index.js",
    "lib/plan.js",
    "lib/core.js",
    "cordis.patch.yml",
    "locale/en.json",
    "locale/zh.json",
    "icon.svg",
    "README.md",
    "README.zh.md",
    "LICENSE",
    "package.json",
  ]) {
    assert.ok(existsSync(join(root, relativePath)), relativePath + " is missing");
  }
  for (const [subpath, target] of Object.entries(manifest.exports)) {
    if (subpath.includes("*")) continue;
    assert.ok(existsSync(join(root, target)), "export " + subpath + " points at a missing file: " + target);
  }
});

test("tests and probe artefacts stay out of the npm tarball", () => {
  const files = manifest.files ?? [];
  for (const required of ["lib", "cordis.patch.yml", "locale/*.json", "icon.svg", "README.md", "README.zh.md", "LICENSE"]) {
    assert.ok(files.includes(required), "files must publish " + required);
  }
  assert.ok(!files.some((entry) => /^(test|probe)(\/|$)/u.test(entry)), "tests and probe artefacts are not runtime files");
  assert.deepEqual(JSON.parse(readText("locale/en.json")).meta.title, "PowerShell encoding fix");
  assert.equal(JSON.parse(readText("locale/zh.json")).meta.title, "PowerShell 编码修复");
});

test("both READMEs document installation from the npm package name", () => {
  for (const relativePath of ["README.md", "README.zh.md"]) {
    const text = readText(relativePath);
    assert.ok(
      text.includes('plugin_manager install_bundle target "@lone-wolf-akela/dsh-pwsh-codepage-fix"'),
      relativePath + " must show the npm package name in the plugin_manager install command",
    );
    assert.ok(
      text.includes('dsh plugin --profile <profile> add "@lone-wolf-akela/dsh-pwsh-codepage-fix"'),
      relativePath + " must show the npm package name in the CLI install command",
    );
    assert.ok(text.includes("^0.4.0-rc.1"), relativePath + " must state the required DSH version");
  }
});
