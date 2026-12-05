// node --test .github/wiki-hub/*.test.mjs  (no network)
//
// The CODE in .github/wiki-hub/ is maintained in softalks/kb and copied byte for
// byte into every hub created from that template. The TEXTS (*.md: rules,
// guides, templates for CLAUDE.md and pull requests) belong to each hub and may
// be translated or adapted.
//
// upstream.json records the SHA-256 of every code file as published in
// softalks/kb. This test fails when:
//   - a code file differs from that record (it was edited here, not in kb), or
//   - a code file is not in the record (it was added here, not in kb).
// It cannot see newer versions in softalks/kb (no network): to update a hub,
// copy the code files and upstream.json from softalks/kb together.
//
// Only in softalks/kb, after changing code (it also refreshes setup_version in
// environment-setup.sh, see environment-setup.test.mjs):
//   UPDATE_UPSTREAM=1 node --test .github/wiki-hub/upstream.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = path.join(HERE, "upstream.json");
const UPSTREAM = "https://github.com/softalks/kb";

const isText = (rel) => rel.endsWith(".md");

function codeFiles(dir = HERE, prefix = "") {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefix + e.name;
    if (e.isDirectory()) return codeFiles(path.join(dir, e.name), rel + "/");
    return rel === "upstream.json" || isText(rel) ? [] : [rel];
  }).sort();
}

const sha256 = (rel) => crypto.createHash("sha256").update(fs.readFileSync(path.join(HERE, rel))).digest("hex");

// setup_version of environment-setup.sh: first 12 hex digits of the SHA-256 of
// the file with that value left empty.
export const blankVersion = (text) => text.replace(/^setup_version="[0-9a-f]*"$/m, 'setup_version=""');
export const setupVersion = (text) =>
  crypto.createHash("sha256").update(blankVersion(text)).digest("hex").slice(0, 12);

if (process.env.UPDATE_UPSTREAM === "1") {
  const setupSh = path.join(HERE, "environment-setup.sh");
  const text = fs.readFileSync(setupSh, "utf8");
  fs.writeFileSync(setupSh, blankVersion(text).replace(/^setup_version=""$/m, `setup_version="${setupVersion(text)}"`));
  const files = Object.fromEntries(codeFiles().map((rel) => [rel, sha256(rel)]));
  const manifest = {
    upstream: UPSTREAM,
    note: "SHA-256 of the code files in .github/wiki-hub/ as published in softalks/kb. Do not edit by hand; see upstream.test.mjs.",
    files,
  };
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
}

const manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
const howTo = `Code in .github/wiki-hub/ is maintained in ${UPSTREAM}: change it there, ` +
  "then copy the code files and upstream.json here together.";

test("upstream.json names softalks/kb and lists code files only", () => {
  assert.equal(manifest.upstream, UPSTREAM);
  for (const rel of Object.keys(manifest.files)) assert.ok(!isText(rel), `${rel} is a text file`);
});

test("every code file is recorded in upstream.json", () => {
  const extra = codeFiles().filter((rel) => !(rel in manifest.files));
  assert.deepEqual(extra, [], `code files not in softalks/kb's record: ${extra.join(", ")}. ${howTo}`);
});

test("code files match softalks/kb byte for byte", () => {
  const diverged = Object.entries(manifest.files)
    .filter(([rel, hash]) => !fs.existsSync(path.join(HERE, rel)) || sha256(rel) !== hash)
    .map(([rel]) => rel);
  assert.deepEqual(diverged, [], `code diverges from softalks/kb: ${diverged.join(", ")}. ${howTo}`);
});
