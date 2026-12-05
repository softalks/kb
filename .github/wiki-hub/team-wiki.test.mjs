// node --test .github/wiki-hub/*.test.mjs  (no network; temporary git repos and HOME)
// Tests the team-wiki/ template: the pre-push hook (for real, with git push),
// CI mode, .gitignore, .gitattributes, cloud.sh, the plugin's lint on a clean
// clone and the workflow's annotation script. Assertions on the text templates
// (README.md, CLAUDE.section.md) are language-neutral: hubs created from
// softalks/kb may translate them.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TPL = path.join(HERE, "team-wiki");
const HAS_LLM_WIKI = spawnSync("sh", ["-c", "command -v llm-wiki"]).status === 0;

function sandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "team-wiki-"));
  const home = path.join(root, "home");
  fs.mkdirSync(home);
  const env = {
    PATH: process.env.PATH, HOME: home, GIT_CONFIG_NOSYSTEM: "1",
    GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@example.com",
    GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@example.com",
  };
  return { root, env };
}

function sh(sb, cwd, cmd, args, extraEnv = {}) {
  const r = spawnSync(cmd, args, { cwd, env: { ...sb.env, ...extraEnv }, encoding: "utf8" });
  return { ...r, out: (r.stdout || "") + (r.stderr || "") };
}
const git = (sb, cwd, ...args) => sh(sb, cwd, "git", args);
const lastLine = (r) => r.stdout.trim().split("\n").at(-1);

function write(dir, rel, content) {
  const p = path.join(dir, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}

const raw = (extra = "", body = "Own notes.\n", source = "https://example.com/demo", type = "articles") =>
  `---\ntitle: "Demo"\nsource: "${source}"\ntype: ${type}\ningested: 2026-12-05\n` +
  `tags: [demo]\nsummary: "Demo"\n${extra}---\n\n${body}`;

// Directory indexes in the format `llm-wiki lint --fix` writes: raw/_index.md and
// wiki/_index.md link their subfolders (without those links lint warns).
const RAW_DIRS = ["articles", "papers", "repos", "notes", "data"];
const WIKI_DIRS = ["concepts", "topics", "references", "theses"];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const pointers = (dirs) => dirs.map((d) => `## ${cap(d)}\nSee [${d}/_index.md](${d}/_index.md)\n`).join("\n");
const leafIndex = (name) => `# ${cap(name)} Index\n\nLast updated: 2026-12-05\n\n## Contents\n\n` +
  "| File | Summary | Tags | Updated |\n|------|---------|------|---------|\n";

// Project repository with the team wiki created by the hub's procedure.
function teamRepo(sb, { audience = "team" } = {}) {
  const remote = path.join(sb.root, "remote.git");
  const proj = path.join(sb.root, "proj");
  git(sb, sb.root, "init", "-q", "--bare", remote);
  git(sb, sb.root, "init", "-q", "-b", "main", proj);
  git(sb, proj, "remote", "add", "origin", remote);
  const W = path.join(proj, ".wiki");
  write(W, "raw/_index.md", `# Raw Sources Index\n\n${pointers(RAW_DIRS)}\n## Stats\n- Total sources: 0\n- Last updated: 2026-12-05\n`);
  write(W, "wiki/_index.md", `# Wiki Articles\n\n${pointers(WIKI_DIRS)}`);
  for (const d of RAW_DIRS) write(W, `raw/${d}/_index.md`, leafIndex(d));
  for (const d of WIKI_DIRS) write(W, `wiki/${d}/_index.md`, leafIndex(d));
  write(W, "output/_index.md", "# Output Artifacts\n\n## Outputs\n\n| Output | Type | Date |\n|--------|------|------|\n");
  write(W, "config.md", `---\ntitle: "Test Wiki"\ndescription: "demo"\ncreated: 2026-12-05\naudience: ${audience}\n---\n\n# Wiki Configuration\n`);
  write(W, "_index.md", "---\ntitle: \"Test Wiki\"\n---\n\n# Test Wiki\n\n## Statistics\n\n- Sources: 0 raw documents\n");
  write(W, "log.md", "# Wiki Activity Log\n\n## [2026-12-05] init | Wiki initialized\n");
  write(W, "inbox/.gitkeep", "");
  fs.copyFileSync(path.join(TPL, "README.md"), path.join(W, "README.md"));
  write(W, ".sessions/config.json", fs.readFileSync(path.join(TPL, "sessions-config.json"), "utf8"));
  write(proj, ".gitignore", "node_modules/\n" + fs.readFileSync(path.join(TPL, "gitignore.section"), "utf8"));
  write(proj, ".gitattributes", fs.readFileSync(path.join(TPL, "gitattributes.section"), "utf8"));
  write(proj, "CLAUDE.md", "# Project\n\n" + fs.readFileSync(path.join(TPL, "CLAUDE.section.md"), "utf8"));
  fs.mkdirSync(path.join(proj, ".githooks"));
  fs.copyFileSync(path.join(TPL, "pre-push"), path.join(proj, ".githooks/pre-push"));
  fs.chmodSync(path.join(proj, ".githooks/pre-push"), 0o755);
  fs.mkdirSync(path.join(proj, "scripts"));
  fs.copyFileSync(path.join(TPL, "cloud.sh"), path.join(proj, "scripts/cloud.sh"));
  fs.chmodSync(path.join(proj, "scripts/cloud.sh"), 0o755);
  git(sb, proj, "config", "core.hooksPath", ".githooks");
  git(sb, proj, "add", "-A");
  git(sb, proj, "commit", "-qm", "team wiki");
  return { proj, remote, W };
}

function commitAndPush(sb, repo, files, { force = false, branch = "main" } = {}) {
  for (const [rel, content] of Object.entries(files)) write(repo.proj, rel, content);
  git(sb, repo.proj, "add", ...(force ? ["-f"] : []), "-A", ...Object.keys(files));
  git(sb, repo.proj, "commit", "-qm", "change");
  return git(sb, repo.proj, "push", "-q", "origin", `HEAD:${branch}`);
}

function lintClone(sb, repo) {
  const clone = path.join(sb.root, "clone");
  git(sb, sb.root, "clone", "-q", "-b", "main", repo.remote, clone);
  const r = sh(sb, clone, "llm-wiki", ["lint", "--local", "--json", "--fail-on", "critical"]);
  const report = JSON.parse(r.stdout);
  if (process.env.SHOW_LINT) console.error(JSON.stringify(report.issues, null, 2));
  return { r, report, clone };
}

// --- pre-push hook ---

test("clean push: the hook passes with OK", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const r = commitAndPush(sb, repo, { ".wiki/raw/articles/2026-12-05-a.md": raw("access: public\n") });
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /OK: team wiki: 0 errors, 0 warning/);
});

const blocked = [
  ["sessions path", { ".wiki/.sessions/queue/2026-12-05.jsonl": "{}\n" }, /personal or temporary path/],
  ["research state", { ".wiki/.research-session.json": "{}\n" }, /personal or temporary path/],
  ["inbox", { ".wiki/inbox/note.md": "x\n" }, /personal or temporary path/],
  ["downloaded assets", { ".wiki/output/assets/collect-x/a.png": "x" }, /personal or temporary path/],
  ["GitHub token", { ".wiki/raw/articles/b.md": raw("access: public\n", "ghp_" + "a".repeat(36) + "\n") }, /possible secret/],
  ["private key", { ".wiki/wiki/concepts/k.md": "-----BEGIN RSA PRIVATE KEY-----\n" }, /possible secret/],
  ["assigned credential", { ".wiki/wiki/concepts/c.md": "api_key = abcd1234efgh5678\n" }, /assigned credential/],
  ["access: private", { ".wiki/raw/articles/p.md": raw("access: private\n") }, /access: private/],
  ["large file", { ".wiki/raw/data/big.md": raw("access: public\n", "x".repeat(1100000)) }, /maximum 1048576/],
];
for (const [name, files, re] of blocked) {
  test(`the hook blocks: ${name}`, () => {
    const sb = sandbox();
    const repo = teamRepo(sb);
    const r = commitAndPush(sb, repo, files, { force: true });
    assert.notEqual(r.status, 0, r.out);
    assert.match(r.out, re);
    assert.match(r.out, /FAIL: team wiki/);
  });
}

test("redacted or placeholder values do not count as credentials", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const r = commitAndPush(sb, repo, {
    ".wiki/wiki/concepts/ok.md": "token: [REDACTED:api-key]\napi_key = <your-key>\n",
  });
  assert.equal(r.status, 0, r.out);
});

test("audience team: $HOME paths, emails, IPs and missing access are warnings, not blocks", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const r = commitAndPush(sb, repo, {
    ".wiki/raw/articles/h.md": raw("", "See /home/ana/notes and ana@company.com at 192.168.1.20\n"),
  });
  assert.equal(r.status, 0, r.out);
  for (const re of [/\$HOME/, /email/, /private IPs/, /without access/]) assert.match(r.out, re);
  assert.match(r.out, /OK: team wiki: 0 errors, 4 warning/);
});

test("audience public: warnings block, and so does access: team", () => {
  const sb = sandbox();
  const repo = teamRepo(sb, { audience: "public" });
  const r1 = commitAndPush(sb, repo, { ".wiki/raw/articles/h.md": raw("access: public\n", "/Users/ana/x\n") });
  assert.notEqual(r1.status, 0, r1.out);
  git(sb, repo.proj, "reset", "-q", "--hard", "HEAD~1");
  const r2 = commitAndPush(sb, repo, { ".wiki/raw/articles/t.md": raw("access: team\n") });
  assert.notEqual(r2.status, 0, r2.out);
  assert.match(r2.out, /access: team in a wiki with audience: public/);
});

test("noreply and example.com emails do not warn", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const r = commitAndPush(sb, repo, {
    ".wiki/wiki/concepts/e.md": "noreply@github.com 1+x@users.noreply.github.com demo@example.com\n",
  });
  assert.match(r.out, /0 errors, 0 warning/);
});

test("changes outside .wiki/ are not checked", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const r = commitAndPush(sb, repo, { "src/config.txt": "ghp_" + "a".repeat(36) + "\n" });
  assert.equal(r.status, 0, r.out);
});

test("on a branch already pushed, only the new commits are checked", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const r1 = commitAndPush(sb, repo, { ".wiki/raw/articles/h.md": raw("", "/home/ana/x\n") }, { branch: "topic" });
  assert.match(r1.out, /2 warning/);
  const r2 = commitAndPush(sb, repo, { ".wiki/wiki/concepts/n.md": "new\n" }, { branch: "topic" });
  assert.equal(r2.status, 0, r2.out);
  assert.match(r2.out, /0 errors, 0 warning/);
});

test("CI mode: GitHub annotations and exit 1 on errors", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const base = git(sb, repo.proj, "rev-parse", "HEAD").stdout.trim();
  write(repo.proj, ".wiki/raw/articles/p.md", raw("access: private\n", "/home/ana/x\n"));
  git(sb, repo.proj, "add", "-A");
  git(sb, repo.proj, "commit", "-qm", "pr");
  const head = git(sb, repo.proj, "rev-parse", "HEAD").stdout.trim();
  const r = sh(sb, repo.proj, "bash", [".githooks/pre-push", "--ci", base, head], { GITHUB_ACTIONS: "true" });
  assert.equal(r.status, 1, r.out);
  assert.match(r.out, /^::error file=\.wiki\/raw\/articles\/p\.md::access: private/m);
  assert.match(r.out, /^::warning file=\.wiki\/raw\/articles\/p\.md::path on a personal machine/m);
  const bad = sh(sb, repo.proj, "bash", [".githooks/pre-push", "--ci", base]);
  assert.equal(bad.status, 2);
  assert.match(bad.out, /^FAIL: usage/m);
});

// --- .gitignore and .gitattributes ---

test(".gitignore: ignores the personal or temporary parts and keeps the wiki", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  const ignored = [".wiki/.sessions/queue/x.jsonl", ".wiki/.sessions/digests/a.md", ".wiki/.research-session.json",
    ".wiki/.thesis-session.json", ".wiki/.librarian/checkpoint.json", ".wiki/.librarian/REPORT.md",
    ".wiki/.audit/REPORT.md", ".wiki/inbox/a.pdf", ".wiki/inbox/.processed/a.pdf", ".wiki/output/assets/c/a.png",
    ".wiki/.obsidian/workspace.json"];
  const kept = [".wiki/.sessions/config.json", ".wiki/config.md", ".wiki/raw/articles/x.md", ".wiki/log.md",
    ".wiki/.session-events.jsonl", ".wiki/.session-checkpoint.json", ".wiki/output/report.md",
    ".wiki/.obsidian/app.json", ".wiki/.obsidian/graph.json", ".wiki/README.md", ".wiki/inbox/.gitkeep"];
  for (const p of ignored) assert.equal(git(sb, repo.proj, "check-ignore", "-q", "--no-index", p).status, 0, `should be ignored: ${p}`);
  for (const p of kept) assert.equal(git(sb, repo.proj, "check-ignore", "-q", "--no-index", p).status, 1, `should not be ignored: ${p}`);
});

test(".gitattributes: log.md from two branches merges without conflict", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  git(sb, repo.proj, "checkout", "-q", "-b", "a");
  fs.appendFileSync(path.join(repo.W, "log.md"), "\n## [2026-12-06] ingest | A\n");
  git(sb, repo.proj, "commit", "-qam", "a");
  git(sb, repo.proj, "checkout", "-q", "main");
  fs.appendFileSync(path.join(repo.W, "log.md"), "\n## [2026-12-06] ingest | B\n");
  git(sb, repo.proj, "commit", "-qam", "b");
  const m = git(sb, repo.proj, "merge", "-q", "--no-edit", "a");
  assert.equal(m.status, 0, m.out);
  const log = fs.readFileSync(path.join(repo.W, "log.md"), "utf8");
  assert.match(log, /ingest \| A/);
  assert.match(log, /ingest \| B/);
});

// --- cloud.sh ---

function runCloud(sb, repo) {
  // Like the environment's setup script: from the folder that holds the checkouts.
  return sh(sb, sb.root, "bash", [path.join(path.basename(repo.proj), "scripts/cloud.sh")]);
}

test("cloud.sh enables the hook, is idempotent and exits 0", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  git(sb, repo.proj, "config", "--unset", "core.hooksPath");
  for (let i = 0; i < 2; i++) {
    const r = runCloud(sb, repo);
    assert.equal(r.status, 0, r.out);
    assert.match(lastLine(r), /^OK:/);
  }
  assert.equal(git(sb, repo.proj, "config", "--get", "core.hooksPath").stdout.trim(), ".githooks");
});

test("cloud.sh does not replace another core.hooksPath, and still exits 0", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  git(sb, repo.proj, "config", "core.hooksPath", ".husky");
  const r = runCloud(sb, repo);
  assert.equal(r.status, 0, r.out);
  assert.match(lastLine(r), /^FAIL:.*\.husky/);
  assert.equal(git(sb, repo.proj, "config", "--get", "core.hooksPath").stdout.trim(), ".husky");
});

test("cloud.sh without .githooks/pre-push or outside a git checkout: changes nothing, exits 0", () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  git(sb, repo.proj, "config", "--unset", "core.hooksPath");
  fs.rmSync(path.join(repo.proj, ".githooks"), { recursive: true });
  const r = runCloud(sb, repo);
  assert.equal(r.status, 0, r.out);
  assert.match(lastLine(r), /^OK:/);
  assert.equal(git(sb, repo.proj, "config", "--get", "core.hooksPath").status, 1);
  const plain = path.join(sb.root, "plain");
  write(plain, "scripts/cloud.sh", fs.readFileSync(path.join(TPL, "cloud.sh"), "utf8"));
  const r2 = sh(sb, sb.root, "bash", ["plain/scripts/cloud.sh"]);
  assert.equal(r2.status, 0, r2.out);
  assert.match(lastLine(r2), /^FAIL:/);
});

// --- the plugin's lint (skipped without llm-wiki on PATH) ---

const lintOpts = { skip: !HAS_LLM_WIKI && "llm-wiki is not on PATH" };

test("plugin lint on a clean clone of the fresh team wiki: no findings", lintOpts, () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  git(sb, repo.proj, "push", "-q", "--no-verify", "origin", "HEAD:main");
  const { r, report, clone } = lintClone(sb, repo);
  assert.equal(r.status, 0, r.out);
  for (const level of ["critical", "warning", "suggestion"]) {
    assert.equal(report.counts[level], 0, `${level}: ${JSON.stringify(report.issues)}`);
  }
  assert.equal(git(sb, clone, "status", "--porcelain").stdout, "", "lint in check mode must not write");
});

test("plugin lint on a clean clone with a source: no critical findings", lintOpts, () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  commitAndPush(sb, repo, { ".wiki/raw/articles/2026-12-05-a.md": raw("access: public\n") });
  const { r, report, clone } = lintClone(sb, repo);
  assert.equal(r.status, 0, r.out);
  assert.equal(report.counts.critical, 0);
  assert.ok(!report.issues.some((i) => /inbox\/ is missing/.test(i.message)), "inbox/.gitkeep must prevent the warning");
  // The template's additions produce no findings.
  for (const issue of report.issues) {
    assert.doesNotMatch(issue.path || "", /README\.md|\.sessions|config\.md/, JSON.stringify(issue));
  }
  assert.equal(git(sb, clone, "status", "--porcelain").stdout, "", "lint in check mode must not write");
});

test('plugin lint accepts source: "MANUAL" for own notes, not a missing path', lintOpts, () => {
  const sb = sandbox();
  const repo = teamRepo(sb);
  commitAndPush(sb, repo, {
    ".wiki/raw/notes/2026-12-05-own.md": raw("access: team\n", "Own note.\n", "MANUAL", "notes"),
    ".wiki/raw/notes/2026-12-05-bad.md": raw("access: team\n", "x\n", "docs/missing.md", "notes"),
  });
  const { report } = lintClone(sb, repo);
  const unresolved = report.issues.filter((i) => /does not resolve/.test(i.message)).map((i) => i.path);
  assert.deepEqual(unresolved, ["raw/notes/2026-12-05-bad.md"]);
});

// --- workflow and templates ---

test("CI workflow: pinned version and annotation script", () => {
  const yml = fs.readFileSync(path.join(TPL, "wiki-ci.yml"), "utf8");
  assert.match(yml, /LLM_WIKI_REF: [0-9a-f]{40}\n/);
  assert.match(yml, /LLM_WIKI_SHA256: [0-9a-f]{64}\n/);
  assert.match(yml, /raw\.githubusercontent\.com\/softalks\/llm-wiki\/\$LLM_WIKI_REF\/claude-plugin\/scripts\/llm-wiki/);
  assert.match(yml, /--fail-on critical/);
  assert.match(yml, /bash \.githooks\/pre-push --ci/);
  // Extracts the Python annotation script and runs it on a sample report.
  const lines = yml.split("\n");
  const start = lines.findIndex((l) => l.includes("<<'PY'"));
  const end = lines.findIndex((l, i) => i > start && l.trim() === "PY");
  const indent = lines[start + 1].match(/^ */)[0].length;
  const script = lines.slice(start + 1, end).map((l) => l.slice(indent)).join("\n");
  const sb = sandbox();
  const json = path.join(sb.root, "lint.json");
  fs.writeFileSync(json, JSON.stringify({ counts: { critical: 1, warning: 1 }, issues: [
    { severity: "critical", message: "Master _index.md is missing.", path: "_index.md" },
    { severity: "warning", message: "warning", path: null },
  ] }));
  const py = path.join(sb.root, "annotate.py");
  fs.writeFileSync(py, script);
  const r = spawnSync("python3", ["-I", py, json], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^::error file=\.wiki\/_index\.md::Master _index\.md is missing\.$/m);
  assert.match(r.stdout, /^::warning::warning$/m);
});

test("templates: section markers, MANUAL documented, valid JSON, sessions disabled", () => {
  const section = fs.readFileSync(path.join(TPL, "CLAUDE.section.md"), "utf8");
  assert.match(section, /^<!-- team-wiki:begin/);
  assert.match(section, /<!-- team-wiki:end -->\n$/);
  for (const f of ["CLAUDE.section.md", "README.md"]) {
    assert.match(fs.readFileSync(path.join(TPL, f), "utf8"), /`source: "MANUAL"`/, f);
  }
  assert.ok(fs.statSync(path.join(TPL, "pull_request_template.md")).size > 0);
  for (const f of ["pre-push", "cloud.sh"]) {
    assert.ok(fs.statSync(path.join(TPL, f)).mode & 0o100, `${f} must be executable`);
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(TPL, "sessions-config.json"), "utf8")).enabled, false);
  const hub = JSON.parse(fs.readFileSync(path.join(HERE, "../../.sessions/config.json"), "utf8"));
  assert.equal(hub.enabled, false);
  assert.equal(hub.feedback.enabled, false);
});
