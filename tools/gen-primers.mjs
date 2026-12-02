// gen-primers.mjs - item 145 build session 1.
// Generates md-scripts/mermaid/mermaid-type-primers.js from
// docs/mermaid-type-primers-2026-11-03.md (VERSION 1, FROZEN).
//
// Usage (from the repository root):
//   node .claude/mermaid-harness/scratch/item145-build-1/gen-primers.mjs          write the file, print its sha256
//   node .claude/mermaid-harness/scratch/item145-build-1/gen-primers.mjs --check  regenerate to a temp path; exit 1 if it differs from the tree file
// Options --doc <path> (source document) and --out <path> (generated primer file)
// take paths as given, relative to the current directory. With --out, the type-key
// module mermaid-diagram-detection.js is read from the folder that holds --out.
// Layouts:
//   private repo:  node .claude/mermaid-harness/scratch/item145-build-1/gen-primers.mjs --check
//   public library: node tools/gen-primers.mjs --check --doc tools/mermaid-type-primers-2026-11-03.md --out src/mermaid/mermaid-type-primers.js
// Exit codes: 0 clean, 1 assertion failure / differs, 2 setup failure.

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

const DETECTION_FILE = "mermaid-diagram-detection.js";

function optionValue(name) {
  const at = process.argv.indexOf(name);
  if (at < 0) return null;
  const value = process.argv[at + 1];
  if (!value || value.startsWith("--")) {
    console.error(`SETUP FAILURE: ${name} needs a path`);
    process.exit(2);
  }
  return path.resolve(value);
}

const DOC_OPTION = optionValue("--doc");
const OUT_OPTION = optionValue("--out");

// Defaults for the private repo, used only for an option that is absent.
const REPO = path.resolve(import.meta.dirname, "..", "..", "..", "..");
const DOC = DOC_OPTION || path.join(REPO, "docs", "mermaid-type-primers-2026-11-03.md");
const OUT = OUT_OPTION || path.join(REPO, "md-scripts", "mermaid", "mermaid-type-primers.js");
const DETECTION = OUT_OPTION
  ? path.join(path.dirname(OUT_OPTION), DETECTION_FILE)
  : path.join(REPO, "md-scripts", "mermaid", DETECTION_FILE);

const EXPECTED_KEYS = 28;
const CLOSING = "It does not add advice or interpretation.";
const CLOSING_NO_STOP = "It does not add advice or interpretation";
// Documented exceptions: state ends without a full stop (kept, recorded);
// info is kept as written in VERSION 0.1 and has no closing pair.
const EXCEPTION_STATE = "stateDiagram";
const EXCEPTION_INFO = "info";
const JOURNEY_KEY = "userJourney";

function fail(code, message) {
  console.error(message);
  process.exit(code);
}

function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

function readText(file) {
  try {
    return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  } catch (error) {
    return fail(2, `SETUP FAILURE: cannot read ${file}: ${error.message}`);
  }
}

// The real map, read from the detection module's own literal.
function readTypeKeys() {
  const src = readText(DETECTION);
  const start = src.indexOf("const MERMAID_TYPE_TO_KEY = Object.freeze({");
  if (start < 0) fail(2, "SETUP FAILURE: MERMAID_TYPE_TO_KEY literal not found");
  const open = src.indexOf("{", start);
  const close = src.indexOf("\n  });", open);
  const literal = src
    .slice(open, close + 4)
    .replace(/^\s*\/\/.*$/gm, "");
  const map = new Function(`return (${literal});`)();
  return new Set(Object.values(map));
}

function parseDoc(text) {
  if (!/^Register item 145\. VERSION 1, FROZEN /m.test(text)) {
    fail(2, 'SETUP FAILURE: the version line does not read "VERSION 1, FROZEN"');
  }

  // Heading-to-key table.
  const toKey = new Map();
  const tableStart = text.indexOf("Heading to key");
  const tableEnd = text.indexOf("\n## ", tableStart);
  for (const line of text.slice(tableStart, tableEnd).split("\n")) {
    const m = /^\| (\S+) \| (\S+) \|$/.exec(line);
    if (m && m[1] !== "Heading" && !/^-+$/.test(m[1])) toKey.set(m[1], m[2]);
  }
  if (toKey.size !== 8) fail(1, `heading-to-key table has ${toKey.size} rows, expected 8`);

  // The texts.
  // The texts end at the first level-2 heading after "## The texts", whatever it says.
  const textsStart = text.indexOf("\n## The texts");
  const textsEnd = text.indexOf("\n## ", textsStart + 1);
  const body = text.slice(textsStart, textsEnd < 0 ? undefined : textsEnd);
  const blocks = body.split(/^### /m).slice(1);
  const primers = [];
  for (const block of blocks) {
    const lines = block.split("\n");
    const heading = lines[0].trim();
    let summary = null;
    const paragraphs = [];
    for (const line of lines.slice(1)) {
      if (!line.trim()) continue;
      const s = /^Summary: (.+)$/.exec(line);
      if (s) {
        summary = s[1].trim();
        continue;
      }
      const p = /^(\d+)\. (.+)$/.exec(line);
      if (p) {
        if (Number(p[1]) !== paragraphs.length + 1) {
          fail(1, `${heading}: paragraph number ${p[1]} out of order`);
        }
        paragraphs.push(p[2].trim());
        continue;
      }
      if (/^ {3}\S/.test(line) && paragraphs.length) {
        paragraphs[paragraphs.length - 1] += " " + line.trim();
        continue;
      }
      fail(1, `${heading}: unparsed line: ${line}`);
    }
    if (!summary) fail(1, `${heading}: no Summary line`);
    primers.push({ heading, key: toKey.get(heading) || heading, summary, paragraphs });
  }
  return primers;
}

function assertPrimers(primers) {
  const realKeys = readTypeKeys();
  if (primers.length !== EXPECTED_KEYS) {
    fail(1, `${primers.length} primers parsed, expected ${EXPECTED_KEYS}`);
  }
  const seen = new Set();
  const exceptions = [];
  for (const p of primers) {
    if (seen.has(p.key)) fail(1, `duplicate key ${p.key}`);
    seen.add(p.key);
    if (!realKeys.has(p.key)) {
      fail(1, `MISMATCH: "${p.key}" (heading "${p.heading}") is not a value of MERMAID_TYPE_TO_KEY`);
    }
    const want = p.key === JOURNEY_KEY ? 4 : 3;
    if (p.paragraphs.length !== want) {
      fail(1, `${p.key}: ${p.paragraphs.length} paragraphs, expected ${want}`);
    }
    const last = p.paragraphs[p.paragraphs.length - 1];
    if (!last.endsWith(CLOSING)) {
      if (p.key === EXCEPTION_STATE && last.endsWith(CLOSING_NO_STOP)) {
        exceptions.push(`${p.key}: closing sentence has no final full stop (kept as written)`);
      } else if (p.key === EXCEPTION_INFO) {
        exceptions.push(`${p.key}: no closing pair (kept as written in VERSION 0.1)`);
      } else {
        fail(1, `${p.key}: last paragraph does not end with the closing sentence`);
      }
    }
  }
  for (const k of realKeys) {
    if (!seen.has(k)) fail(1, `real key "${k}" has no primer`);
  }
  return exceptions;
}

function render(primers) {
  const lines = [];
  lines.push(`/**
 * Mermaid type primers: "About <type> diagrams"
 *
 * GENERATED from docs/mermaid-type-primers-2026-11-03.md VERSION 1 by
 * .claude/mermaid-harness/scratch/item145-build-1/gen-primers.mjs.
 * NEVER EDIT BY HAND. Change the document, then regenerate; run the
 * generator with --check to prove this file still matches the document.
 *
 * Register item 145. The panel shell reads window.MermaidTypePrimers at
 * call time, keyed by the generator key MERMAID_TYPE_TO_KEY returns.
 */
(function () {
  // Logging configuration (inside module scope)
  const LOG_LEVELS = {
    ERROR: 0,
    WARN: 1,
    INFO: 2,
    DEBUG: 3,
  };

  const DEFAULT_LOG_LEVEL = LOG_LEVELS.WARN;
  const ENABLE_ALL_LOGGING = false;
  const DISABLE_ALL_LOGGING = false;

  // Helper functions for logging
  function shouldLog(level) {
    if (DISABLE_ALL_LOGGING) return false;
    if (ENABLE_ALL_LOGGING) return true;
    return level <= DEFAULT_LOG_LEVEL;
  }

  function logError(message) {
    if (shouldLog(LOG_LEVELS.ERROR)) {
      console.error(message);
    }
  }

  function logWarn(message) {
    if (shouldLog(LOG_LEVELS.WARN)) {
      console.warn(message);
    }
  }

  function logInfo(message) {
    if (shouldLog(LOG_LEVELS.INFO)) {
      console.log(message);
    }
  }

  function logDebug(message) {
    if (shouldLog(LOG_LEVELS.DEBUG)) {
      console.log(message);
    }
  }
`);
  lines.push("  window.MermaidTypePrimers = Object.freeze({");
  for (const p of primers) {
    lines.push(`    ${JSON.stringify(p.key)}: {`);
    lines.push(`      summary: ${JSON.stringify(p.summary)},`);
    lines.push("      paragraphs: [");
    for (const para of p.paragraphs) lines.push(`        ${JSON.stringify(para)},`);
    lines.push("      ],");
    lines.push("    },");
  }
  lines.push("  });");
  lines.push("");
  lines.push(
    `  logInfo("[Mermaid Accessibility] Type primers loaded: ${primers.length} keys");`
  );
  lines.push("})();");
  return lines.join("\n") + "\n";
}

console.log(`INFO: doc ${DOC}; out ${OUT}; detection ${DETECTION}`);
const primers = parseDoc(readText(DOC));
const exceptions = assertPrimers(primers);
const output = render(primers);

if (process.argv.includes("--check")) {
  const tmp = path.join(
    os.tmpdir(),
    `mermaid-type-primers-check-${process.pid}-${Date.now()}.js`
  );
  fs.writeFileSync(tmp, output);
  let tree = "";
  try {
    tree = fs.readFileSync(OUT, "utf8");
  } catch (error) {
    fail(1, `CHECK FAILED: ${OUT} is missing`);
  }
  fs.unlinkSync(tmp);
  if (tree !== output) {
    fail(1, `CHECK FAILED: tree file ${sha256(tree)} differs from regenerated ${sha256(output)}`);
  }
  console.log(`CHECK OK: ${sha256(output)} (${primers.length} keys)`);
  process.exit(0);
}

fs.writeFileSync(OUT, output);
console.log(`keys: ${primers.length}`);
console.log(`journey paragraphs: ${primers.find((p) => p.key === JOURNEY_KEY).paragraphs.length}`);
console.log(`exceptions to the closing sentence: ${exceptions.length}`);
for (const e of exceptions) console.log(`  ${e}`);
console.log(`bytes: ${Buffer.byteLength(output)}`);
console.log(`sha256: ${sha256(output)}`);
