// Prints the approval stamp for one block of copy, to paste into the site config's `approvals`.
// Carlos runs it after Legal signs, with the reference of the signed paper:
//
//   npm run stamp -- rrtl "home.offer[1]" --by "Name" --ref "LEGAL-2026-12-01"
//   npm run stamp -- rrtl --list          every block and where it stands
//
// It hashes the text exactly as it is in sites/<site>.json now, using the same code the build
// and the public projection use (src/sites/approval.ts), and writes nothing: the stamp is
// printed, you paste it, and any later edit to the text voids it.
// `--file <path>` reads a config from elsewhere (the tests use it); `--at YYYY-MM-DD` sets the date.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { approvalOf, unitHash } from "../src/sites/approval.ts";

const here = dirname(fileURLToPath(import.meta.url));

function fail(message) {
  console.error(`stamp: ${message}`);
  process.exit(1);
}

const flags = {};
const positional = [];
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--list") flags.list = true;
  else if (arg === "--by" || arg === "--ref" || arg === "--at" || arg === "--file") {
    const value = args[++i];
    if (value === undefined || value.startsWith("--")) fail(`${arg} needs a value`);
    flags[arg.slice(2)] = value;
  } else if (arg.startsWith("--")) fail(`unknown option ${arg}`);
  else positional.push(arg);
}

let file;
if (flags.file) file = resolve(flags.file);
else {
  const key = positional.shift();
  if (!key || !/^[a-z][a-z0-9-]{1,30}$/.test(key)) fail("usage: npm run stamp -- <site> <block> --by <name> --ref <paper>   (or: <site> --list)");
  file = join(here, "..", "sites", `${key}.json`);
}

let site;
try {
  site = JSON.parse(readFileSync(file, "utf8"));
} catch (error) {
  fail(`cannot read ${file}: ${error.message}`);
}

const standing = approvalOf(site);

if (flags.list) {
  for (const [id, { status }] of standing) console.log(`${id.padEnd(42)} ${status}`);
  process.exit(0);
}

const [id, ...extra] = positional;
if (!id || extra.length) fail('name one block, for example "home.offer[1]" (see --list)');
const entry = standing.get(id);
if (!entry) fail(`no block of copy called ${id} (see --list)`);
if (!flags.by?.trim()) fail("--by is needed: who signed it off");
if (!flags.ref?.trim()) fail("--ref is needed: the signed paper or message that approves this wording");
const at = flags.at ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(at)) fail("--at must be YYYY-MM-DD");

console.log(JSON.stringify({ sha256: unitHash(entry.unit), by: flags.by.trim(), ref: flags.ref.trim(), at }, null, 2));
