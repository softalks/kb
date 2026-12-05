// node --test .github/wiki-hub/*.test.mjs  (no network; every test uses a temporary HOME)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT = path.join(HERE, "wiki-config.mjs");

function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wiki-config-"));
  const home = path.join(root, "home");
  const checkouts = path.join(root, "checkouts");
  fs.mkdirSync(home);
  fs.mkdirSync(checkouts);
  return { root, home, checkouts, config: path.join(home, ".config/llm-wiki/config.json"),
           claudeMd: path.join(home, ".claude/CLAUDE.md") };
}

function makeHub(dir) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "_index.md"), "# Hub\n");
  fs.writeFileSync(path.join(dir, "wikis.json"), "{}\n");
  return dir;
}

function run(sb, args, { remote = "true", cwd = sb.root } = {}) {
  const env = { PATH: process.env.PATH, HOME: sb.home };
  if (remote !== null) env.CLAUDE_CODE_REMOTE = remote;
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { env, cwd, encoding: "utf8" });
  const lines = r.stdout.trim().split("\n");
  return { ...r, lines, last: lines.at(-1) };
}

const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));

test("no arguments: writes the no-hub convention", () => {
  const sb = sandbox();
  const r = run(sb, []);
  assert.equal(r.status, 0);
  assert.match(r.last, /^OK:/);
  assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
});

test("never overwrites config.json nor shows its content", () => {
  const sb = sandbox();
  fs.mkdirSync(path.dirname(sb.config), { recursive: true });
  fs.writeFileSync(sb.config, '{"hub_path": "PREVIOUS-SECRET"}\n');
  const hub = makeHub(path.join(sb.checkouts, "kb"));
  for (const args of [[], [hub], ["--setup", sb.checkouts]]) {
    const r = run(sb, args);
    assert.match(r.last, /^OK:/);
    assert.ok(!r.stdout.includes("PREVIOUS-SECRET"));
    assert.equal(fs.readFileSync(sb.config, "utf8"), '{"hub_path": "PREVIOUS-SECRET"}\n');
  }
});

test("<dir> that is a hub: writes its absolute path", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "any-name"));
  const r = run(sb, ["checkouts/any-name"], { cwd: sb.root });
  assert.equal(r.status, 0);
  assert.match(r.last, /^OK:/);
  assert.deepEqual(readJson(sb.config), { hub_path: path.join(sb.checkouts, "any-name") });
});

test("<dir> that is not a hub or does not exist: FAIL and writes nothing", () => {
  const sb = sandbox();
  const half = path.join(sb.checkouts, "half");
  fs.mkdirSync(half);
  fs.writeFileSync(path.join(half, "_index.md"), "x");
  for (const dir of [half, path.join(sb.checkouts, "missing")]) {
    const r = run(sb, [dir]);
    assert.equal(r.status, 1);
    assert.match(r.last, /^FAIL:/);
  }
  assert.ok(!fs.existsSync(sb.config));
});

test("invalid arguments: FAIL", () => {
  const sb = sandbox();
  for (const args of [["--list-hubs"], ["--setup"], ["--other"], ["a", "b"]]) {
    const r = run(sb, args);
    assert.equal(r.status, 1);
    assert.match(r.last, /^FAIL:/);
  }
});

test("--list-hubs only reads and lists direct subfolders that are hubs", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "b-hub"));
  makeHub(path.join(sb.checkouts, "a-hub"));
  makeHub(path.join(sb.checkouts, "project/nested"));            // not direct
  fs.mkdirSync(path.join(sb.checkouts, "only-wikis"));
  fs.writeFileSync(path.join(sb.checkouts, "only-wikis/wikis.json"), "{}");
  const r = run(sb, ["--list-hubs", sb.checkouts]);
  assert.equal(r.status, 0);
  assert.deepEqual(r.lines.slice(0, -1), [path.join(sb.checkouts, "a-hub"), path.join(sb.checkouts, "b-hub")]);
  assert.match(r.last, /^OK: 2 hub/);
  assert.ok(!fs.existsSync(path.join(sb.home, ".config")));
  assert.ok(!fs.existsSync(path.join(sb.home, ".claude")));
});

test("--setup outside the cloud touches nothing", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "kb"));
  for (const remote of [null, "false", "1"]) {
    const r = run(sb, ["--setup", sb.checkouts], { remote });
    assert.equal(r.status, 0);
    assert.match(r.last, /^OK:/);
  }
  assert.deepEqual(fs.readdirSync(sb.home), []);
});

test("--setup with one hub: configures it and writes the rules to ~/.claude/CLAUDE.md", () => {
  const sb = sandbox();
  const hub = makeHub(path.join(sb.checkouts, "my-kb"));
  fs.mkdirSync(path.join(sb.checkouts, "project"));
  fs.mkdirSync(path.dirname(sb.claudeMd), { recursive: true });
  fs.writeFileSync(sb.claudeMd, "# My rules\n");
  for (let i = 0; i < 2; i++) {
    const r = run(sb, ["--setup", sb.checkouts]);
    assert.equal(r.status, 0);
    assert.match(r.last, /^OK: hub detected/);
  }
  assert.deepEqual(readJson(sb.config), { hub_path: hub });
  const md = fs.readFileSync(sb.claudeMd, "utf8");
  assert.ok(md.startsWith("# My rules\n"));
  assert.equal(md.split("<!-- wiki-hub:begin -->").length, 2, "a single block even when run twice");
  assert.ok(md.includes(`${hub}/CLAUDE.md`));
  assert.ok(!md.includes("{{HUB}}"));
});

test("--setup without hubs: configures without a hub", () => {
  const sb = sandbox();
  fs.mkdirSync(path.join(sb.checkouts, "project"));
  const r = run(sb, ["--setup", sb.checkouts]);
  assert.equal(r.status, 0);
  assert.match(r.last, /^OK:.*without a hub/);
  assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  assert.ok(!fs.existsSync(sb.claudeMd));
});

test("--setup with two hubs: names them, FAIL and configures without a hub", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "one"));
  makeHub(path.join(sb.checkouts, "two"));
  const r = run(sb, ["--setup", sb.checkouts]);
  assert.equal(r.status, 1);
  assert.match(r.last, /^FAIL: found 2 hubs \(one, two\)/);
  assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  assert.ok(!fs.existsSync(sb.claudeMd));
});

// The environment's setup script passes its setup_version; the hub's copy of
// environment-setup.sh has the current one.
function hubWithSetupVersion(sb, version) {
  const hub = makeHub(path.join(sb.checkouts, "kb"));
  fs.mkdirSync(path.join(hub, ".github/wiki-hub"), { recursive: true });
  fs.writeFileSync(path.join(hub, ".github/wiki-hub/environment-setup.sh"),
    version === null ? "#!/usr/bin/env bash\nexit 0\n" : `#!/usr/bin/env bash\nsetup_version="${version}"\nexit 0\n`);
  return hub;
}

function runWithVersion(sb, envVersion) {
  const env = { PATH: process.env.PATH, HOME: sb.home, CLAUDE_CODE_REMOTE: "true" };
  if (envVersion !== null) env.LLM_WIKI_SETUP_VERSION = envVersion;
  const r = spawnSync(process.execPath, [SCRIPT, "--setup", sb.checkouts], { env, encoding: "utf8" });
  return { ...r, last: r.stdout.trim().split("\n").at(-1), md: fs.existsSync(sb.claudeMd) ? fs.readFileSync(sb.claudeMd, "utf8") : "" };
}

const OUTDATED = "## Outdated environment setup script";

test("--setup: same setup_version as the hub's copy: no outdated notice", () => {
  const sb = sandbox();
  hubWithSetupVersion(sb, "0123456789ab");
  const r = runWithVersion(sb, "0123456789ab");
  assert.equal(r.status, 0);
  assert.match(r.last, /^OK: hub detected/);
  assert.ok(!r.md.includes(OUTDATED));
});

test("--setup: different or missing setup_version: notice in the rules block, still OK", () => {
  for (const [envVersion, shown] of [["ba9876543210", "ba9876543210"], [null, "none"], ["", "none"]]) {
    const sb = sandbox();
    hubWithSetupVersion(sb, "0123456789ab");
    const r = runWithVersion(sb, envVersion);
    assert.equal(r.status, 0);
    assert.match(r.last, /^OK: hub detected/);
    assert.match(r.stdout, new RegExp(`setup script outdated: environment ${shown}.*, hub 0123456789ab`));
    assert.equal(r.md.split(OUTDATED).length, 2);
    assert.ok(r.md.indexOf(OUTDATED) < r.md.indexOf("<!-- wiki-hub:end -->"));
  }
});

test("--setup: a hub without a versioned setup script: nothing to compare", () => {
  const sb = sandbox();
  hubWithSetupVersion(sb, null);
  const r = runWithVersion(sb, null);
  assert.equal(r.status, 0);
  assert.ok(!r.md.includes(OUTDATED));
  assert.ok(!r.stdout.includes("outdated"));
});
