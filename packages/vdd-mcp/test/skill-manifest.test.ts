import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { SKILLS } from '../src/generated/skills.js';
import { getSkill, listSkills } from '../src/skills.js';
import { PHASE_CONFIG, type CheckPhase } from '@simonmak-ascent/engine';

/**
 * The nine skills are the whole of 2.0.0's procedure surface: the tools judge,
 * the skills tell the agent what to write. They reach the wire through a
 * committed manifest, so the control that matters is that the manifest still
 * matches the files — a hand-edit to either side fails here rather than
 * shipping a skill whose digest and text disagree.
 */
const SKILLS_DIR = fileURLToPath(new URL('../../../skills/', import.meta.url));

const NAME = /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$/;

function frontmatter(text: string): { fields: Record<string, string>; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text);
  expect(match, 'SKILL.md has no frontmatter').not.toBeNull();
  const fields: Record<string, string> = {};
  for (const line of match![1].split(/\r?\n/)) {
    const field = /^([a-z][a-z-]*):\s*(.*)$/.exec(line);
    if (field) fields[field[1]] = field[2];
  }
  return { fields, body: text.slice(match![0].length).trim() };
}

const DIRECTORY_NAMES = readdirSync(SKILLS_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

describe('skill manifest', () => {
  it('ships exactly the nine skills the specification names', () => {
    expect(DIRECTORY_NAMES).toEqual([
      'vdd-constitution',
      'vdd-implement',
      'vdd-plan',
      'vdd-specs',
      'vdd-strategy',
      'vdd-tactics',
      'vdd-tasks',
      'vdd-validate',
      'vdd-vision',
    ]);
    expect(SKILLS).toHaveLength(9);
  });

  for (const name of DIRECTORY_NAMES) {
    it(`${name} has valid frontmatter and a non-empty body`, () => {
      const text = readFileSync(`${SKILLS_DIR}${name}/SKILL.md`, 'utf8');
      const { fields, body } = frontmatter(text);

      // The Agent Skills rules that a hand-written file can break.
      expect(fields.name, 'name must match the directory').toBe(name);
      expect(fields.name).toMatch(NAME);
      expect(fields.name).not.toContain('--');
      expect(fields.description.length).toBeGreaterThan(0);
      expect(fields.description.length).toBeLessThanOrEqual(1024);
      expect(body.length).toBeGreaterThan(0);
    });

    it(`${name}'s manifest entry matches the file on disk`, () => {
      const text = readFileSync(`${SKILLS_DIR}${name}/SKILL.md`, 'utf8');
      const entry = getSkill(name);
      expect(entry, `${name} is missing from the manifest`).not.toBeNull();
      expect(entry!.sha256).toBe(createHash('sha256').update(text).digest('hex'));
      expect(entry!.size).toBe(Buffer.byteLength(text));
      expect(entry!.uri).toBe(`skill://${name}/SKILL.md`);
      expect(entry!.text).toBe(text);
    });
  }

  // The skills teach the grammar the engine reads. A skill that names the wrong
  // junction field produces artifacts the engine marks as orphans at every
  // parent, and the frontmatter and digest cases cannot see it.
  const JUNCTION_SKILLS: Array<[string, CheckPhase]> = [
    ['vdd-strategy', 'strategy'],
    ['vdd-tactics', 'tactics'],
    ['vdd-specs', 'specs'],
    ['vdd-plan', 'plan'],
    ['vdd-tasks', 'tasks'],
  ];

  for (const [skill, phase] of JUNCTION_SKILLS) {
    it(`${skill} names exactly ${phase}'s junction field`, () => {
      const body = getSkill(skill)!.text;
      const fields = [...new Set(body.match(/serves_[a-z_]+/g) ?? [])];
      expect(fields).toEqual([PHASE_CONFIG[phase].servesField]);
      expect(body).toContain(`${PHASE_CONFIG[phase].childPrefix}-`);
    });
  }

  // The tactics phase's reference material says it MUST audit the codebase before
  // it writes an action item (references/anti-patterns.md:31-39), and the template
  // fixes the audit's shape (references/artifact-templates.md:299-327). The skill is
  // the procedure the agent reads at that phase and it named neither, so the order
  // is asserted here: discovery first, action items after.
  it('vdd-tactics discovers the codebase before it generates action items', () => {
    const body = getSkill('vdd-tactics')!.text;
    const discovery = body.search(/^## Step 0 — Deep discovery/m);
    const actions = body.search(/^## .*Generate one action per pillar/m);
    expect(discovery, 'no "Step 0 — Deep discovery" heading').toBeGreaterThan(-1);
    expect(actions, 'no action-generation step').toBeGreaterThan(-1);
    expect(discovery).toBeLessThan(actions);
    expect(body).toContain('Codebase Audit');
    expect(body).toContain('Gap Analysis');
  });

  // Anti-Pattern 2 makes research a MUST for this phase
  // (references/anti-patterns.md:19-27), and the template carries the result at
  // references/artifact-templates.md:202-255 plus a Key Research Finding per
  // pillar. The skill opened with the counts and never asked for the research.
  it('vdd-strategy researches before it writes pillars', () => {
    const body = getSkill('vdd-strategy')!.text;
    const research = body.search(/^## Step 0 — Research/m);
    const pillars = body.search(/^## .*Generate one pillar per goal/m);
    expect(research, 'no "Step 0 — Research" heading').toBeGreaterThan(-1);
    expect(pillars, 'no pillar-generation step').toBeGreaterThan(-1);
    expect(research).toBeLessThan(pillars);
    // Read from Step 0 alone. `Research Synthesis`, `Key Research Finding` and
    // `locator` also appear in Steps 2–3, so a whole-body `toContain` stays green
    // after Step 0 is hollowed out to "Do research.".
    const nextHeading = body.indexOf('\n## ', research + 1);
    const stepZero = body.slice(research, nextHeading === -1 ? undefined : nextHeading);
    for (const token of ['Research Synthesis', 'Key Research Finding', 'Domain Primers Loaded', 'locator']) {
      expect(stepZero, `Step 0 does not mention "${token}"`).toContain(token);
    }
  });

  // Anti-Pattern 6 fixes the form an action item must take so that the specs
  // phase, which has no other context, does not invent one
  // (references/anti-patterns.md:66-73). Step 2 generates the items and never
  // named the form. Sliced to Step 2: the form belongs where the item is
  // written, and a whole-body `toContain` would stay green if it were moved into
  // a later summary and hollowed out here.
  it('vdd-tactics writes action items a context-free agent can spec from', () => {
    const body = getSkill('vdd-tactics')!.text;
    const generate = body.search(/^## Step \d+ — Generate one action per pillar/m);
    expect(generate, 'no action-generation step').toBeGreaterThan(-1);
    const nextHeading = body.indexOf('\n## ', generate + 1);
    const step = body.slice(generate, nextHeading === -1 ? undefined : nextHeading);
    for (const token of [
      'anti-patterns.md:66-73',
      '<verb> <object> for <audience> to achieve <outcome>',
      'cart abandonment',
    ]) {
      expect(step, `the action-generation step does not carry "${token}"`).toContain(token);
    }
  });

  // Anti-Pattern 9 makes a fresh context per task a MUST
  // (references/anti-patterns.md:105-112). Steps 0–2 named the task, the
  // implementation and the commit, and never the context, so a long session
  // carried TK-002's decisions into TK-008. The repo already promised this in
  // its own summary (SKILL.md:130, "fresh context per task").
  it('vdd-implement starts a fresh context before it picks the task', () => {
    const body = getSkill('vdd-implement')!.text;
    const fresh = body.search(/^## Step \d+ — Start a fresh context/m);
    const pick = body.search(/^## Step \d+ — Pick the task/m);
    expect(fresh, 'no "Start a fresh context" step').toBeGreaterThan(-1);
    expect(pick, 'no task-picking step').toBeGreaterThan(-1);
    expect(fresh).toBeLessThan(pick);
    const nextHeading = body.indexOf('\n## ', fresh + 1);
    const step = body.slice(fresh, nextHeading === -1 ? undefined : nextHeading);
    for (const token of [
      'anti-patterns.md:105-112',
      'Include only what is relevant',
      'constitution.md',
    ]) {
      expect(step, `the fresh-context step does not carry "${token}"`).toContain(token);
    }
  });

  // Anti-Pattern 11 makes impact verification part of phase 8
  // (references/anti-patterns.md:127-134), and the template fixes the report
  // (references/artifact-templates.md:782-867). The skill collected six
  // artifacts and called vdd_chain_validate, which has nothing to say about
  // impact. `vdd_check{phase:'validate'}` fails closed (coverage.ts:82-90), so
  // this stays a procedure: the assertion is that the step and its content
  // exist, never that a tool enforces them.
  it('vdd-validate verifies impact, not just traceability', () => {
    const body = getSkill('vdd-validate')!.text;
    const impact = body.search(/^## Step \d+ — Verify impact against the vision/m);
    const submit = body.search(/^## Step \d+ — Submit the whole chain/m);
    expect(impact, 'no "Verify impact against the vision" step').toBeGreaterThan(-1);
    expect(submit, 'no chain-submission step').toBeGreaterThan(-1);
    // After the submission, not before: the report is a conclusion written with
    // the chain result in hand, and the human is handed both together.
    expect(impact).toBeGreaterThan(submit);
    const nextHeading = body.indexOf('\n## ', impact + 1);
    const step = body.slice(impact, nextHeading === -1 ? undefined : nextHeading);
    for (const token of [
      'Impact Metrics vs Targets',
      'leading indicator',
      'lagging indicator',
      'instrumentation',
      'coverage.ts:82-90',
    ]) {
      expect(step, `the impact step does not carry "${token}"`).toContain(token);
    }
  });

  it('lists every skill without its body', () => {
    const listed = listSkills();
    expect(listed.map((skill) => skill.name).sort()).toEqual(DIRECTORY_NAMES);
    for (const skill of listed) expect(skill).not.toHaveProperty('text');
  });

  it('is not stale: the committed manifest equals a fresh generation', () => {
    // The check the plan names (`gen && git diff --exit-code`) as a command,
    // expressed as an assertion so it runs in the suite rather than by hand.
    expect(() =>
      execFileSync('node', [fileURLToPath(new URL('../../../scripts/gen-skill-manifest.mjs', import.meta.url)), '--check'], {
        stdio: 'pipe',
      }),
    ).not.toThrow();
  });
});
