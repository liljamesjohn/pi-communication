import test from "node:test";
import assert from "node:assert/strict";
import register from "../src/index.ts";

let beforeStart;
register({ on(_, handler) { beforeStart = handler; } });

function run(mode, sections, forceSystemPrompt) {
  beforeStart({ systemPromptOptions: { sections, forceSystemPrompt } }, { mode });
}

test("skip excluded modes and forced prompts", () => {
  const sections = {};
  for (const mode of ["print", "json", "rpc", "other", undefined]) {
    run(mode, sections);
    assert.deepEqual(sections, {});
  }
  run("tui", sections, "Exact prompt");
  assert.deepEqual(sections, {});
});

test("preserve existing guidance and tolerate unavailable sections", () => {
  const sections = { other: "Independent guidance" };
  run("tui", sections);
  const policy = sections.pi_communication;
  assert.ok(policy);
  run("tui", sections);
  assert.deepEqual(sections, { other: "Independent guidance", pi_communication: policy });

  const foreign = { pi_communication: "Already claimed" };
  run("tui", foreign);
  assert.equal(foreign.pi_communication, "Already claimed");
  run("tui", undefined);
  run("tui", Object.freeze({}));
});
