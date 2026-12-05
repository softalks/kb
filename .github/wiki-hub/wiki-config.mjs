#!/usr/bin/env node
// wiki-config.mjs: configures llm-wiki's hub path (~/.config/llm-wiki/config.json).
// No dependencies, no network.
//
//   node wiki-config.mjs                  -> writes {"hub_path": "/dev/null/hub"} (no hub)
//   node wiki-config.mjs <dir>            -> writes the absolute path of <dir>, only if <dir> is a hub
//   node wiki-config.mjs --list-hubs <dir> -> read-only: lists direct subfolders of <dir> that are hubs
//   node wiki-config.mjs --setup <dir>    -> cloud containers only (CLAUDE_CODE_REMOTE=true):
//                                            looks for the hub among the checkouts in <dir> and
//                                            configures it, then (re)writes the rules block in
//                                            ~/.claude/CLAUDE.md; if the environment's setup script
//                                            (LLM_WIKI_SETUP_VERSION) differs from the hub's copy of
//                                            environment-setup.sh, adds an "outdated" notice there
//
// A hub is a folder with _index.md and wikis.json at its root; its name doesn't matter.
// config.json is created only if it doesn't exist (flag wx): it is never overwritten
// and its contents are never shown. The last line of output always starts with OK: or FAIL:.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const NO_HUB = "/dev/null/hub";
const BEGIN = "<!-- wiki-hub:begin -->";
const END = "<!-- wiki-hub:end -->";
const HERE = path.dirname(fileURLToPath(import.meta.url));

const home = () => process.env.HOME || os.homedir();
const configFile = () => path.join(home(), ".config", "llm-wiki", "config.json");
const userClaudeMd = () => path.join(home(), ".claude", "CLAUDE.md");

function isFile(p) {
  try { return fs.statSync(p).isFile(); } catch { return false; }
}

export function isHub(dir) {
  return isFile(path.join(dir, "_index.md")) && isFile(path.join(dir, "wikis.json"));
}

export function listHubs(parent) {
  return fs.readdirSync(parent, { withFileTypes: true })
    .filter((e) => e.isDirectory() && isHub(path.join(parent, e.name)))
    .map((e) => path.join(path.resolve(parent), e.name))
    .sort();
}

// Creates config.json with the given hub_path. Never overwrites it or reads it back.
function writeConfig(hubPath) {
  const file = configFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, JSON.stringify({ hub_path: hubPath }, null, 2) + "\n", { flag: "wx" });
    return `${file} created (hub_path: ${hubPath})`;
  } catch (err) {
    if (err.code === "EEXIST") return `${file} already existed; left unchanged`;
    throw err;
  }
}

// Replaces (or removes, if block is null) our block in ~/.claude/CLAUDE.md, keeping the rest.
function writeUserRules(block) {
  const file = userClaudeMd();
  let text = "";
  try { text = fs.readFileSync(file, "utf8"); } catch {}
  const re = new RegExp(`\\n?${BEGIN}[\\s\\S]*?${END}\\n?`, "g");
  text = text.replace(re, "\n").trim();
  if (block) text = (text ? text + "\n\n" : "") + `${BEGIN}\n${block.trim()}\n${END}`;
  if (!text && !fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text ? text + "\n" : "");
}

function rulesFor(hub) {
  const template = fs.readFileSync(path.join(HERE, "user-claude.md"), "utf8");
  return template.replaceAll("{{HUB}}", hub);
}

// The environment's setup script passes its setup_version in LLM_WIKI_SETUP_VERSION
// (older scripts pass nothing). Returns the notice to add to the rules, or null when
// it matches the hub's environment-setup.sh or the hub has no versioned copy.
export function outdatedSetupNotice(hub, envVersion = process.env.LLM_WIKI_SETUP_VERSION || "") {
  let text;
  try { text = fs.readFileSync(path.join(hub, ".github/wiki-hub/environment-setup.sh"), "utf8"); } catch { return null; }
  const m = text.match(/^setup_version="([0-9a-f]{12})"$/m);
  if (!m || envVersion === m[1]) return null;
  const env = envVersion || "none, older than versioned setup scripts";
  return {
    log: `  setup script outdated: environment ${env}, hub ${m[1]}`,
    rules: [
      "## Outdated environment setup script",
      "",
      `The setup script of this session's environment (version: ${env}) differs from the`,
      `hub's \`.github/wiki-hub/environment-setup.sh\` (version: ${m[1]}). At the start of the`,
      "session, tell the user, once, that the environment's setup script is outdated and how",
      "to update it: paste the whole file `.github/wiki-hub/environment-setup.sh` of the hub",
      "repository into the environment's settings (Setup script), replacing the old one, or",
      "ask Claude to apply it with update_environment from a session that runs in that",
      "environment (it can only edit the environment of its own session). If the environment's",
      "copy is the newer one, update the hub's code from softalks/kb instead.",
    ].join("\n"),
  };
}

function setup(dir) {
  if (process.env.CLAUDE_CODE_REMOTE !== "true") {
    return ["OK: CLAUDE_CODE_REMOTE is not 'true'; nothing is touched outside a cloud container"];
  }
  const hubs = listHubs(dir);
  if (hubs.length === 1) {
    const out = [writeConfig(hubs[0])];
    const outdated = outdatedSetupNotice(hubs[0]);
    writeUserRules(rulesFor(hubs[0]).trim() + (outdated ? "\n\n" + outdated.rules : ""));
    if (outdated) out.push(outdated.log);
    out.push(`${userClaudeMd()}: hub rules written`);
    out.push(`OK: hub detected at ${hubs[0]}`);
    return out;
  }
  const out = [writeConfig(NO_HUB)];
  writeUserRules(null);
  if (hubs.length === 0) {
    out.push(`OK: no checkout in ${path.resolve(dir)} is a hub; configured without a hub`);
  } else {
    out.push(...hubs.map((h) => `  hub: ${h}`));
    out.push(`FAIL: found ${hubs.length} hubs (${hubs.map((h) => path.basename(h)).join(", ")}); there can be only one; configured without a hub`);
  }
  return out;
}

export function main(argv) {
  const [first, second] = argv;
  if (argv.length === 0) return ["OK: " + writeConfig(NO_HUB)];
  if (first === "--list-hubs" || first === "--setup") {
    if (!second || argv.length > 2) return [`FAIL: usage: ${first} <dir>`];
    if (!fs.existsSync(second)) return [`FAIL: ${second} does not exist`];
    if (first === "--setup") return setup(second);
    const hubs = listHubs(second);
    return [...hubs, `OK: ${hubs.length} hub(s) en ${path.resolve(second)}`];
  }
  if (argv.length > 1 || first.startsWith("--")) {
    return ["FAIL: usage: wiki-config.mjs [<dir> | --list-hubs <dir> | --setup <dir>]"];
  }
  if (!isHub(first)) return [`FAIL: ${path.resolve(first)} is not a hub (missing _index.md or wikis.json)`];
  return ["OK: " + writeConfig(path.resolve(first))];
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let lines;
  try { lines = main(process.argv.slice(2)); } catch (err) { lines = [`FAIL: ${err.message}`]; }
  console.log(lines.join("\n"));
  process.exitCode = lines.at(-1).startsWith("OK:") ? 0 : 1;
}
