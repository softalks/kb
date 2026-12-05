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
const SETUP_SH = path.join(HERE, "environment-setup.sh");

function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "wiki-config-"));
  const home = path.join(root, "home");
  const checkouts = path.join(root, "checkouts");
  fs.mkdirSync(home);
  fs.mkdirSync(checkouts);
  return { root, home, checkouts, config: path.join(home, ".config/llm-wiki/config.json"),
           claudeMd: path.join(home, ".claude/CLAUDE.md") };
}

function makeHub(dir, { withTool = false } = {}) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "_index.md"), "# Hub\n");
  fs.writeFileSync(path.join(dir, "wikis.json"), "{}\n");
  if (withTool) {
    const tool = path.join(dir, ".github/wiki-hub");
    fs.mkdirSync(tool, { recursive: true });
    for (const f of ["wiki-config.mjs", "user-claude.md"]) fs.copyFileSync(path.join(HERE, f), path.join(tool, f));
  }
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

// nullglob: simulates the block running after a script that sets `shopt -s nullglob`,
// as a cloud environment's setup script may do.
function runSetupSh(sb, remote = "true", { nullglob = false } = {}) {
  const env = { PATH: process.env.PATH, HOME: sb.home };
  if (remote !== null) env.CLAUDE_CODE_REMOTE = remote;
  let script = SETUP_SH;
  if (nullglob) {
    script = path.join(sb.root, "setup-nullglob.sh");
    fs.writeFileSync(script, "shopt -s nullglob\n" + fs.readFileSync(SETUP_SH, "utf8"));
  }
  const r = spawnSync("bash", [script], { env, cwd: sb.checkouts, encoding: "utf8" });
  return { ...r, last: r.stdout.trim().split("\n").at(-1) };
}

for (const nullglob of [false, true]) {
  const label = nullglob ? "with nullglob" : "without nullglob";
  test(`environment-setup.sh ${label}, with a hub: configures it`, () => {
    const sb = sandbox();
    const hub = makeHub(path.join(sb.checkouts, "wiki"), { withTool: true });
    fs.mkdirSync(path.join(sb.checkouts, "project"));
    const r = runSetupSh(sb, "true", { nullglob });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.last, /^OK: hub detected/);
    assert.deepEqual(readJson(sb.config), { hub_path: hub });
  });
  test(`environment-setup.sh ${label}, without a hub: configures without a hub`, () => {
    const sb = sandbox();
    fs.mkdirSync(path.join(sb.checkouts, "project"));
    const r = runSetupSh(sb, "true", { nullglob });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.last, /^OK:.*without a hub/);
    assert.ok(!/FAIL/.test(r.stdout), r.stdout);
    assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  });
  test(`environment-setup.sh ${label}, without checkouts: configures without a hub`, () => {
    const sb = sandbox();
    const r = runSetupSh(sb, "true", { nullglob });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.last, /^OK:.*without a hub/);
    assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  });
}

test("environment-setup.sh with the hub among the checkouts", () => {
  const sb = sandbox();
  const hub = makeHub(path.join(sb.checkouts, "wiki"), { withTool: true });
  fs.mkdirSync(path.join(sb.checkouts, "project"));
  const r = runSetupSh(sb);
  assert.equal(r.status, 0);
  assert.match(r.last, /^OK: hub detected/);
  assert.deepEqual(readJson(sb.config), { hub_path: hub });
  assert.ok(fs.existsSync(sb.claudeMd));
});

test("environment-setup.sh without a hub: configures without a hub and exits 0", () => {
  const sb = sandbox();
  fs.mkdirSync(path.join(sb.checkouts, "project"));
  const r = runSetupSh(sb);
  assert.equal(r.status, 0);
  assert.match(r.last, /^OK:.*without a hub/);
  assert.deepEqual(readJson(sb.config), { hub_path: "/dev/null/hub" });
  const again = runSetupSh(sb);                                    // does not overwrite
  assert.equal(again.status, 0);
});

test("environment-setup.sh with two hubs: FAIL but exit 0", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "a"), { withTool: true });
  makeHub(path.join(sb.checkouts, "b"), { withTool: true });
  const r = runSetupSh(sb);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /FAIL: found 2 hubs/);
});

test("environment-setup.sh outside the cloud does nothing", () => {
  const sb = sandbox();
  makeHub(path.join(sb.checkouts, "wiki"), { withTool: true });
  const r = runSetupSh(sb, null);
  assert.equal(r.status, 0);
  assert.deepEqual(fs.readdirSync(sb.home), []);
});
