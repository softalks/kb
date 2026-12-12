// node --test .github/wiki-hub/*.test.mjs  (no network; temporary checkouts folder and HOME)
// Tests the whole setup script (environment-setup.sh): the hub step in ~/.claude/CLAUDE.md,
// exit 0 always, independence from nullglob, the setup_version check against
// the hub's copy, and the limits of the setup script field (pasted as is, or
// sent with update_environment).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SETUP_SH = path.join(HERE, "environment-setup.sh");
const RULES = "<!-- wiki-hub:begin -->";
const OUTDATED = "## Outdated environment setup script";
const SETUP_TEXT = fs.readFileSync(SETUP_SH, "utf8");
const VERSION_LINE = /^setup_version="([0-9a-f]*)"$/m;
// setup_version: first 12 hex digits of the SHA-256 of the file with the value left empty.
const setupVersion = (text) => crypto.createHash("sha256")
  .update(text.replace(VERSION_LINE, 'setup_version=""')).digest("hex").slice(0, 12);
const withVersion = (text, v) => text.replace(VERSION_LINE, `setup_version="${v}"`);

function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "env-setup-"));
  const home = path.join(root, "home");
  const checkouts = path.join(root, "checkouts");
  fs.mkdirSync(home);
  fs.mkdirSync(checkouts);
  return { root, home, checkouts, config: path.join(home, ".config/llm-wiki/config.json"),
           claudeMd: path.join(home, ".claude/CLAUDE.md") };
}

// A hub checkout with its tool, as a clone of a hub created from softalks/kb.
// setupText: the hub's copy of environment-setup.sh (default: this one).
function makeHub(dir, { setupText = SETUP_TEXT } = {}) {
  fs.mkdirSync(path.join(dir, ".github/wiki-hub"), { recursive: true });
  fs.writeFileSync(path.join(dir, "_index.md"), "# Hub\n");
  fs.writeFileSync(path.join(dir, "wikis.json"), "{}\n");
  for (const f of ["wiki-config.mjs", "user-claude.md"]) {
    fs.copyFileSync(path.join(HERE, f), path.join(dir, ".github/wiki-hub", f));
  }
  fs.writeFileSync(path.join(dir, ".github/wiki-hub/environment-setup.sh"), setupText);
  return dir;
}

// A project checkout: a folder that is not a hub.
function makeProject(sb, name) {
  const dir = path.join(sb.checkouts, name);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// script: the environment's copy of the setup script (default: this one).
function runSetup(sb, { remote = "true", nullglob = false, env = {}, script: text = SETUP_TEXT } = {}) {
  const e = { PATH: process.env.PATH, HOME: sb.home, ...env };
  if (remote !== null) e.CLAUDE_CODE_REMOTE = remote;
  const script = path.join(sb.root, "setup.sh");
  fs.writeFileSync(script, (nullglob ? "shopt -s nullglob\n" : "") + text);
  const r = spawnSync("bash", [script], { env: e, cwd: sb.checkouts, encoding: "utf8" });
  return { ...r, out: r.stdout + r.stderr };
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "");
const count = (text, s) => text.split(s).length - 1;

// --- Hub ---

for (const nullglob of [false, true]) {
  const label = nullglob ? "with nullglob" : "without nullglob";

  test(`${label}: with the hub: configures it and writes its rules`, () => {
    const sb = sandbox();
    const hub = makeHub(path.join(sb.checkouts, "wiki"));
    makeProject(sb, "project");
    const r = runSetup(sb, { nullglob });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /OK: hub detected/);
    assert.deepEqual(readJson(sb.config), { hub_path: hub });
    assert.equal(count(read(sb.claudeMd), RULES), 1);
  });

  test(`${label}: without the hub: configures no hub and writes no rules`, () => {
    const sb = sandbox();
    makeProject(sb, "project");
    const r = runSetup(sb, { nullglob });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /configured without a hub/);
    assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
    assert.equal(read(sb.claudeMd), "");
  });

  test(`${label}: without checkouts: no hub, exit 0`, () => {
    const sb = sandbox();
    const r = runSetup(sb, { nullglob });
    assert.equal(r.status, 0, r.out);
    assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  });
}

test("without the hub, the rest of ~/.claude/CLAUDE.md is left alone", () => {
  const sb = sandbox();
  fs.mkdirSync(path.dirname(sb.claudeMd), { recursive: true });
  fs.writeFileSync(sb.claudeMd, "# My rules\n\nKeep this.\n");
  runSetup(sb);
  assert.equal(read(sb.claudeMd), "# My rules\n\nKeep this.\n");
});

test("with two hubs: FAIL, no hub, exit 0", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "a"));
  makeHub(path.join(sb.checkouts, "b"));
  const r = runSetup(sb);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /FAIL: found 2 hubs/);
  assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  assert.equal(count(read(sb.claudeMd), RULES), 0);
});

test("if wiki-config.mjs fails, FAIL, still exit 0", () => {
  const sb = sandbox();
  const hub = makeHub(path.join(sb.checkouts, "wiki"));
  fs.writeFileSync(path.join(hub, ".github/wiki-hub/wiki-config.mjs"), "process.exit(1);\n");
  const r = runSetup(sb);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /FAIL: wiki-config\.mjs --setup exited with an error/);
});

test("outside the cloud: does not touch the hub", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "wiki"));
  for (const remote of [null, "false"]) {
    const r = runSetup(sb, { remote });
    assert.equal(r.status, 0, r.out);
    assert.match(r.out, /the hub is not touched/);
  }
  assert.deepEqual(fs.readdirSync(sb.home), []);
});

// --- setup_version: outdated environment copy ---

test("setup_version is the SHA-256 prefix of the file with the value left empty", () => {
  const m = SETUP_TEXT.match(VERSION_LINE);
  assert.ok(m, "setup_version line");
  assert.equal(m[1], setupVersion(SETUP_TEXT),
    `outdated setup_version: set it to "${setupVersion(SETUP_TEXT)}" in environment-setup.sh`);
});

test("the environment's copy matches the hub's: no outdated notice", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "wiki"));
  const r = runSetup(sb);
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(r.out, /setup script outdated/);
  assert.equal(count(read(sb.claudeMd), OUTDATED), 0);
});

test("the hub has a newer setup script: outdated notice with both versions, exit 0", () => {
  const sb = sandbox();
  const newer = SETUP_TEXT.replace(/\nexit 0\n$/, "\n# newer\nexit 0\n");
  assert.notEqual(newer, SETUP_TEXT);
  const hubVersion = setupVersion(newer);
  makeHub(path.join(sb.checkouts, "wiki"), { setupText: withVersion(newer, hubVersion) });
  const r = runSetup(sb);
  assert.equal(r.status, 0, r.out);
  const mine = SETUP_TEXT.match(VERSION_LINE)[1];
  assert.match(r.out, new RegExp(`setup script outdated: environment ${mine}, hub ${hubVersion}`));
  assert.match(r.out, /OK: hub detected/);
  const md = read(sb.claudeMd);
  assert.equal(count(md, OUTDATED), 1);
  assert.match(md, new RegExp(`version: ${mine}\\).*\\n.*version: ${hubVersion}`));
  assert.match(md, /update_environment/);
  // The notice lives inside the hub rules block, so it is replaced on every run.
  assert.ok(md.indexOf(OUTDATED) < md.indexOf("<!-- wiki-hub:end -->"));
});

test("an environment script older than setup_version also gets the notice", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "wiki"));
  // An older copy: no setup_version, so it passes no LLM_WIKI_SETUP_VERSION.
  const older = SETUP_TEXT.replace(/^setup_version=.*\n/m, "").replace("LLM_WIKI_SETUP_VERSION=$setup_version ", "");
  const r = runSetup(sb, { script: older });
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /setup script outdated: environment none/);
  assert.equal(count(read(sb.claudeMd), OUTDATED), 1);
});

test("without a hub there is nothing to compare: no outdated notice", () => {
  const sb = sandbox();
  const r = runSetup(sb, { script: withVersion(SETUP_TEXT, "000000000000") });
  assert.equal(r.status, 0, r.out);
  assert.doesNotMatch(read(sb.claudeMd), /Outdated environment setup script/);
});

// --- The file itself ---

test("the script fits the setup script field and keeps its guarantees", () => {
  const text = fs.readFileSync(SETUP_SH, "utf8");
  const lines = text.split("\n");
  assert.ok(text.startsWith("#!/usr/bin/env bash\n"));
  assert.ok(text.endsWith("\nexit 0\n"), "ends with exit 0");
  assert.equal(lines.at(-1), "");
  assert.ok(lines.length - 1 <= 100, `${lines.length - 1} lines (at most 100)`);
  // update_environment accepts at most 4096 bytes per call, the other fields
  // included: keep the script well below so that Claude can apply it.
  assert.ok(Buffer.byteLength(text) <= 3600, `${Buffer.byteLength(text)} bytes (at most 3600)`);
  for (const [i, l] of lines.entries()) {
    assert.ok(Buffer.byteLength(l) <= 200, `line ${i + 1} is over 200 bytes`);
    assert.doesNotMatch(l, /[\x00-\x08\x0b-\x1f\x7f\r]/, `line ${i + 1} has a control character`);
  }
  assert.doesNotMatch(text, /shopt/, "must not set nullglob");
  assert.equal(spawnSync("bash", ["-n", SETUP_SH]).status, 0, "bash syntax");
});
