/**
 * Nightly CI repair report (2026-10-06).
 *
 * No sandbox runs a type check or a unit test any more (CHIPPD-3214: one file
 * can import most of the repo and starve a shared sandbox). A nightly GitHub
 * Actions job runs the whole type check and test suite instead, and this
 * script turns its raw logs into ONE structured repair list:
 *
 *   - type errors (file, line, column, TS code, message), from `deno check`
 *     (directly or through `scripts/check-project.ts`) and `svelte-check
 *     --output machine`;
 *   - failing tests (file, test name, line, first error line), from
 *     `deno test` output, including tests that failed and then passed on a
 *     retry, which are reported as flaky instead of failing.
 *
 * It writes the report as JSON (read by Alchemist, which pulls the artifact
 * with the project's read-only `actions: read` GitHub App token, so no secret
 * lives in any repo) and as markdown (the job summary).
 *
 * ZERO IMPORTS ON PURPOSE: the platform commits this exact file into every
 * customer repo as `.github/nightly-ci/nightly-ci-report.ts`
 * (`src/alchemist/services/nightly-ci-provisioning.service.ts`), where no
 * import map or vendored dependency exists.
 *
 * Usage:
 *   deno run --allow-read --allow-write --allow-env scripts/nightly-ci-report.ts \
 *     --log typecheck:typecheck.log --log tests:tests-1.log --log svelte:svelte.log \
 *     --step "typecheck:Type check:failure" --step "tests:Tests shard 1:success" \
 *     --out-json nightly-ci-report.json --out-md nightly-ci-report.md
 *
 * `--step kind:name:outcome` records each CI step's own outcome. A step that
 * failed but yielded no parseable item becomes an `unparsed` entry with the
 * log tail, so a crashed checker never reads as green.
 *
 * `NIGHTLY_CI_SHA` (env), when set, is recorded as the report's `sha`: the
 * commit the run actually checked out and verified. The platform promotion
 * gate compares it to the release sha.
 */

export const NIGHTLY_CI_REPORT_SCHEMA_VERSION = 1;
/** The artifact name Alchemist looks for on a nightly run. */
export const NIGHTLY_CI_REPORT_ARTIFACT = "nightly-ci-report";
/** The JSON file inside that artifact. */
export const NIGHTLY_CI_REPORT_FILE = "nightly-ci-report.json";

/** Caps: a broken nightly can produce thousands of items; the report stays readable. */
export const MAX_TYPE_ERRORS = 300;
export const MAX_TEST_FAILURES = 200;
export const MAX_MESSAGE_CHARS = 400;
export const MAX_UNPARSED_TAIL_CHARS = 2_000;

export type LogKind = "typecheck" | "tests" | "svelte";
export type StepOutcome = "success" | "failure" | "cancelled" | "skipped";

export interface TypeError {
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
  source: "deno" | "svelte";
}

export interface TestFailure {
  file: string;
  name: string;
  line: number | null;
  message: string;
  /** Failed, then passed on a retry in the same run. */
  flaky: boolean;
}

export interface NightlyCiStep {
  kind: LogKind;
  name: string;
  outcome: StepOutcome;
}

export interface NightlyCiUnparsed {
  kind: LogKind;
  name: string;
  tail: string;
}

export interface NightlyCiReport {
  schemaVersion: number;
  repo: string | null;
  sha: string | null;
  branch: string | null;
  runId: number | null;
  runUrl: string | null;
  generatedAt: string;
  status: "green" | "red";
  typecheck: {
    ok: boolean;
    errorCount: number;
    omitted: number;
    files: { file: string; errors: Omit<TypeError, "file">[] }[];
  };
  tests: {
    ok: boolean;
    failureCount: number;
    flakyCount: number;
    omitted: number;
    files: { file: string; failures: Omit<TestFailure, "file">[] }[];
  };
  steps: NightlyCiStep[];
  unparsed: NightlyCiUnparsed[];
}

// deno-lint-ignore no-control-regex -- strips ANSI color escapes from CI logs
const ANSI = /\x1b\[[0-9;]*m/g;

function stripAnsi(text: string): string {
  return text.replace(ANSI, "");
}

function clip(text: string, max = MAX_MESSAGE_CHARS): string {
  const t = text.trim();
  if (t.length <= max) return t;
  // Never leave a lone high surrogate at the cut.
  let cut = max;
  const code = t.charCodeAt(cut - 1);
  if (code >= 0xd800 && code <= 0xdbff) cut--;
  return `${t.slice(0, cut)}...`;
}

/**
 * A repo-relative path from a `file:///...` URL or an absolute path. CI
 * checkouts live at `/home/runner/work/<repo>/<repo>/`; `root` (when given)
 * is stripped first, then that runner prefix.
 */
export function relativizePath(raw: string, root: string | null = null): string {
  let p = raw.replace(/^file:\/\//, "");
  try {
    p = decodeURIComponent(p);
  } catch { /* keep as is */ }
  if (root) {
    const r = root.endsWith("/") ? root : `${root}/`;
    if (p.startsWith(r)) return p.slice(r.length);
  }
  const runner = p.match(/^\/home\/runner\/work\/[^/]+\/[^/]+\/(.+)$/);
  if (runner) return runner[1];
  return p.replace(/^\.\//, "");
}

/** `TS2322 [ERROR]: message` ... `    at file:///x.ts:1:7` blocks from `deno check`. */
export function parseDenoCheckOutput(text: string, root: string | null = null): TypeError[] {
  const lines = stripAnsi(text).split("\n");
  const out: TypeError[] = [];
  for (let i = 0; i < lines.length; i++) {
    const head = lines[i].match(/^(TS\d+) \[ERROR\]: (.*)$/);
    if (!head) continue;
    // The location is the first `at <url>:<line>:<col>` within the block.
    for (let j = i + 1; j < Math.min(lines.length, i + 40); j++) {
      if (/^TS\d+ \[ERROR\]: /.test(lines[j])) break;
      const at = lines[j].match(/^\s+at (\S+?):(\d+):(\d+)\s*$/);
      if (at) {
        out.push({
          file: relativizePath(at[1], root),
          line: Number(at[2]),
          column: Number(at[3]),
          code: head[1],
          message: clip(head[2]),
          source: "deno",
        });
        break;
      }
    }
  }
  return out;
}

/** `<ts> ERROR "file" line:col "message"` lines from `svelte-check --output machine`. */
export function parseSvelteCheckMachineOutput(text: string): TypeError[] {
  const out: TypeError[] = [];
  for (const line of stripAnsi(text).split("\n")) {
    const m = line.match(/^\d+ ERROR "([^"]+)" (\d+):(\d+) "(.*)"\s*$/);
    if (!m) continue;
    const message = m[4].replace(/\\n/g, " ").replace(/\\"/g, '"');
    const code = message.match(/\(ts\)$/) ? "svelte-ts" : "svelte";
    out.push({
      file: m[1].startsWith("web/") ? m[1] : `web/${m[1].replace(/^\.\//, "")}`,
      line: Number(m[2]),
      column: Number(m[3]),
      code,
      message: clip(message.replace(/\s*\((ts|js|css|svelte)\)$/, "")),
      source: "svelte",
    });
  }
  return out;
}

/** The deno banner lines, alone on their line (never a test name that contains the word). */
const ERRORS_BANNER = /^\s*ERRORS\s*$/;
const FAILURES_BANNER = /^\s*FAILURES\s*$/;
const RUN_SUMMARY = /^(?:ok|FAILED) \| \d+ passed/;

/** One `name => ./path:line:col` or `./path (uncaught error)` failure line. */
function parseFailureLine(line: string): { name: string; file: string; line: number | null } | null {
  const loc = line.match(/^(.*) => (\S+?):(\d+):\d+\s*$/);
  if (loc) return { name: loc[1].trim(), file: loc[2], line: Number(loc[3]) };
  const uncaught = line.match(/^(\S+) \(uncaught error\)\s*$/);
  if (uncaught) return { name: "(uncaught error at module load)", file: uncaught[1], line: null };
  return null;
}

/**
 * Failing tests from `deno test` output. A log can hold several deno runs
 * (the suite runner retries failures serially); every `FAILURES` block is
 * read and deduped by file + name. The first `error:` line under the matching
 * `ERRORS` entry is the message.
 */
export function parseDenoTestOutput(text: string, root: string | null = null): TestFailure[] {
  const lines = stripAnsi(text).split("\n");
  const messages = new Map<string, string>();
  const found = new Map<string, TestFailure>();
  let section: "none" | "errors" | "failures" = "none";
  let currentHeader: string | null = null;
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (ERRORS_BANNER.test(line)) {
      section = "errors";
      currentHeader = null;
      continue;
    }
    if (FAILURES_BANNER.test(line)) {
      section = "failures";
      continue;
    }
    if (RUN_SUMMARY.test(line)) {
      section = "none";
      continue;
    }
    if (section === "errors") {
      if (parseFailureLine(line)) {
        currentHeader = line.trim();
      } else if (currentHeader && !messages.has(currentHeader)) {
        const err = line.match(/^error: (.*)$/);
        if (err) messages.set(currentHeader, err[1]);
      }
    } else if (section === "failures") {
      const f = parseFailureLine(line);
      if (!f) continue;
      const file = relativizePath(f.file, root);
      const key = `${file}::${f.name}`;
      if (found.has(key)) continue;
      found.set(key, {
        file,
        name: f.name,
        line: f.line,
        message: clip(messages.get(line.trim()) ?? ""),
        flaky: false,
      });
    }
  }
  return [...found.values()];
}

/** `scripts/run-tests.ts` prints this when its retries recovered every failure. */
const SUITE_PASS_MARKER = "===== RESULT: PASS";

function tail(text: string, max = MAX_UNPARSED_TAIL_CHARS): string {
  const t = stripAnsi(text).trimEnd();
  return t.length <= max ? t : t.slice(t.length - max);
}

export interface NightlyCiInput {
  logs: { kind: LogKind; name: string; text: string }[];
  steps: NightlyCiStep[];
  repo?: string | null;
  sha?: string | null;
  branch?: string | null;
  runId?: number | null;
  runUrl?: string | null;
  root?: string | null;
  generatedAt: string;
}

function groupByFile<T extends { file: string }>(items: T[]): { file: string; items: Omit<T, "file">[] }[] {
  const map = new Map<string, Omit<T, "file">[]>();
  for (const { file, ...rest } of items) {
    const list = map.get(file) ?? [];
    list.push(rest);
    map.set(file, list);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([file, list]) => ({ file, items: list }));
}

/** Build the report from raw logs and step outcomes. Pure. */
export function buildNightlyCiReport(input: NightlyCiInput): NightlyCiReport {
  const root = input.root ?? null;
  const typeErrors = new Map<string, TypeError>();
  const failures = new Map<string, TestFailure>();
  const unparsed: NightlyCiUnparsed[] = [];

  for (const log of input.logs) {
    const step = input.steps.find((s) => s.kind === log.kind && s.name === log.name);
    let parsed = 0;
    if (log.kind === "typecheck" || log.kind === "svelte") {
      const errors = log.kind === "svelte"
        ? parseSvelteCheckMachineOutput(log.text)
        : parseDenoCheckOutput(log.text, root);
      for (const e of errors) typeErrors.set(`${e.file}:${e.line}:${e.column}:${e.code}`, e);
      parsed = errors.length;
    } else {
      const recovered = log.text.includes(SUITE_PASS_MARKER);
      const tests = parseDenoTestOutput(log.text, root);
      for (const t of tests) {
        const key = `${t.file}::${t.name}`;
        const prior = failures.get(key);
        // A real failure anywhere beats a flaky sighting elsewhere.
        const flaky = recovered && (prior ? prior.flaky : true);
        failures.set(key, { ...t, flaky });
      }
      parsed = tests.length;
    }
    if (step?.outcome === "failure" && parsed === 0) {
      unparsed.push({ kind: log.kind, name: log.name, tail: tail(log.text) });
    }
  }
  // A failed step with no log at all is unparsed too.
  for (const step of input.steps) {
    if (step.outcome !== "failure") continue;
    if (input.logs.some((l) => l.kind === step.kind && l.name === step.name)) continue;
    unparsed.push({ kind: step.kind, name: step.name, tail: "(no log captured)" });
  }

  const errorList = [...typeErrors.values()];
  const keptErrors = errorList.slice(0, MAX_TYPE_ERRORS);
  const failureList = [...failures.values()].sort((a, b) => Number(a.flaky) - Number(b.flaky));
  const keptFailures = failureList.slice(0, MAX_TEST_FAILURES);
  const realFailures = failureList.filter((f) => !f.flaky).length;
  const typecheckOk = errorList.length === 0 &&
    !unparsed.some((u) => u.kind === "typecheck" || u.kind === "svelte");
  const testsOk = realFailures === 0 && !unparsed.some((u) => u.kind === "tests");

  return {
    schemaVersion: NIGHTLY_CI_REPORT_SCHEMA_VERSION,
    repo: input.repo ?? null,
    sha: input.sha ?? null,
    branch: input.branch ?? null,
    runId: input.runId ?? null,
    runUrl: input.runUrl ?? null,
    generatedAt: input.generatedAt,
    status: typecheckOk && testsOk ? "green" : "red",
    typecheck: {
      ok: typecheckOk,
      errorCount: errorList.length,
      omitted: errorList.length - keptErrors.length,
      files: groupByFile(keptErrors).map(({ file, items }) => ({ file, errors: items })),
    },
    tests: {
      ok: testsOk,
      failureCount: realFailures,
      flakyCount: failureList.length - realFailures,
      omitted: failureList.length - keptFailures.length,
      files: groupByFile(keptFailures).map(({ file, items }) => ({ file, failures: items })),
    },
    steps: input.steps,
    unparsed,
  };
}

/** The job-summary markdown. Pure. */
export function renderNightlyCiMarkdown(report: NightlyCiReport): string {
  const out: string[] = [];
  const sha = report.sha ? ` at \`${report.sha.slice(0, 12)}\`` : "";
  out.push(`# Nightly CI: ${report.status === "green" ? "green" : "repairs needed"}${sha}`);
  out.push("");
  out.push(
    `- Type errors: ${report.typecheck.errorCount}` +
      (report.typecheck.omitted ? ` (${report.typecheck.omitted} more not listed)` : ""),
  );
  out.push(
    `- Failing tests: ${report.tests.failureCount}` +
      (report.tests.flakyCount ? `, plus ${report.tests.flakyCount} flaky (passed on retry)` : "") +
      (report.tests.omitted ? ` (${report.tests.omitted} more not listed)` : ""),
  );
  if (report.unparsed.length) out.push(`- Steps that failed without a parseable result: ${report.unparsed.length}`);
  if (report.runUrl) out.push(`- Run: ${report.runUrl}`);
  if (report.typecheck.files.length) {
    out.push("", "## Type errors", "");
    for (const f of report.typecheck.files) {
      out.push(`### \`${f.file}\``);
      for (const e of f.errors) out.push(`- line ${e.line}:${e.column} \`${e.code}\` ${e.message}`);
    }
  }
  if (report.tests.files.length) {
    out.push("", "## Failing tests", "");
    for (const f of report.tests.files) {
      out.push(`### \`${f.file}\``);
      for (const t of f.failures) {
        const where = t.line ? ` (line ${t.line})` : "";
        const flaky = t.flaky ? " [flaky: passed on retry]" : "";
        out.push(`- ${t.name}${where}${flaky}${t.message ? `: ${t.message}` : ""}`);
      }
    }
  }
  if (report.unparsed.length) {
    out.push("", "## Failed steps with no parseable result", "");
    for (const u of report.unparsed) {
      out.push(`### ${u.name} (${u.kind})`, "", "```", u.tail, "```");
    }
  }
  return `${out.join("\n")}\n`;
}

function parseKind(value: string): LogKind {
  if (value === "typecheck" || value === "tests" || value === "svelte") return value;
  throw new Error(`unknown log kind: ${value}`);
}

function parseOutcome(value: string): StepOutcome {
  if (value === "success" || value === "failure" || value === "cancelled" || value === "skipped") return value;
  return "failure"; // fail closed: an unknown outcome is never green
}

async function main(args: string[]): Promise<number> {
  const logs: NightlyCiInput["logs"] = [];
  const steps: NightlyCiStep[] = [];
  let outJson = NIGHTLY_CI_REPORT_FILE;
  let outMd = "nightly-ci-report.md";
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const v = args[i + 1];
    if (a === "--log" && v) {
      const [kind, ...rest] = v.split(":");
      const path = rest.join(":");
      let text = "";
      try {
        text = await Deno.readTextFile(path);
      } catch {
        text = "";
      }
      logs.push({ kind: parseKind(kind), name: path.replace(/^.*\//, "").replace(/\.log$/, ""), text });
      i++;
    } else if (a === "--step" && v) {
      const parts = v.split(":");
      const outcome = parts.pop() ?? "failure";
      const kind = parseKind(parts.shift() ?? "");
      steps.push({ kind, name: parts.join(":"), outcome: parseOutcome(outcome) });
      i++;
    } else if (a === "--out-json" && v) {
      outJson = v;
      i++;
    } else if (a === "--out-md" && v) {
      outMd = v;
      i++;
    }
  }
  const env = (k: string) => Deno.env.get(k) ?? null;
  const server = env("GITHUB_SERVER_URL");
  const repo = env("GITHUB_REPOSITORY");
  const runIdRaw = env("GITHUB_RUN_ID");
  const runId = runIdRaw && /^\d+$/.test(runIdRaw) ? Number(runIdRaw) : null;
  const report = buildNightlyCiReport({
    logs,
    steps,
    repo,
    // NIGHTLY_CI_SHA is the sha the run verified (a dispatch can check out a
    // sha other than the ref tip); GITHUB_SHA is the fallback.
    sha: env("NIGHTLY_CI_SHA") || env("GITHUB_SHA"),
    branch: env("GITHUB_REF_NAME"),
    runId,
    runUrl: server && repo && runId ? `${server}/${repo}/actions/runs/${runId}` : null,
    root: env("GITHUB_WORKSPACE"),
    generatedAt: new Date().toISOString(),
  });
  await Deno.writeTextFile(outJson, `${JSON.stringify(report, null, 2)}\n`);
  await Deno.writeTextFile(outMd, renderNightlyCiMarkdown(report));
  console.log(
    `nightly-ci-report: ${report.status}, ${report.typecheck.errorCount} type errors, ` +
      `${report.tests.failureCount} failing tests, ${report.tests.flakyCount} flaky, ${report.unparsed.length} unparsed`,
  );
  return 0;
}

if (import.meta.main) {
  Deno.exit(await main(Deno.args));
}
