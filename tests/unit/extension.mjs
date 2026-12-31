import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { getEncoding } from "js-tiktoken";
import register, { loadPolicy } from "../../src/index.ts";

function harness(factory = register) {
  const ctx = {mode: "tui"};
  let beforeStart;
  factory({
    on(name, fn) {
      assert.equal(name, "before_agent_start");
      beforeStart = fn;
    },
  });
  const run = (options = {sections:{}}) => {
    assert.equal(beforeStart({systemPromptOptions:options},ctx), undefined);
    return options.sections?.pi_communication;
  };
  return {run, ctx};
}

function folder(t) {
  const dir = mkdtempSync(join(tmpdir(),"policy "));
  t.after(() => rmSync(dir,{recursive:true,force:true}));
  return dir;
}

test("canonical module-relative policy and o200k_base budget", () => {
  const tokens = getEncoding("o200k_base").encode(loadPolicy()).length;
  assert.ok(tokens > 0 && tokens <= 600);
});

test("reject missing, unreadable, empty and nested policies; normalise CRLF", t => {
  const dir = folder(t);
  const url = pathToFileURL(join(dir,"policy.md"));
  assert.throws(() => loadPolicy(url));
  assert.throws(() => loadPolicy(pathToFileURL(dir)));
  for (const text of [" \n", "<pi_communication>", "</PI_COMMUNICATION>"]) {
    writeFileSync(url,text);
    assert.throws(() => loadPolicy(url));
  }
  writeFileSync(url," a\r\nb \n");
  assert.equal(loadPolicy(url),"a\nb");
});

test("missing resource: registration fails until the policy is restored", async t => {
  const dir = folder(t);
  const entry = join(dir,"index.mts");
  copyFileSync(new URL("../../src/index.ts", import.meta.url),entry);
  const factory = (await import(pathToFileURL(entry))).default;
  assert.throws(() => harness(factory), {code: "ENOENT"});
  writeFileSync(join(dir,"policy.md"),"Valid");
  assert.equal(harness(factory).run(),"Valid");
});

test("preserve all unrelated input; repeat contributions are idempotent", () => {
  const h = harness();
  const options = {sections:{other:"preserved"}, selectedTools:["read"], customPrompt:"test"};
  const expected = structuredClone(options);
  expected.sections.pi_communication = loadPolicy();
  h.run(options);
  h.run(options);
  assert.deepEqual(options,expected);
});

test("forced prompts and unknown modes are skipped", () => {
  const h = harness();
  assert.equal(h.run({sections:{},forceSystemPrompt:"fixed"}),undefined);
  for (const mode of ["print","json","rpc","other",undefined]) {
    h.ctx.mode = mode;
    assert.equal(h.run(),undefined);
  }
});

test("preserve foreign sections and tolerate unsupported hosts", () => {
  const h = harness();
  assert.equal(h.run({sections:{pi_communication:"foreign"}}),"foreign");
  assert.equal(h.run({}),undefined);
  assert.equal(h.run({sections:Object.freeze({})}),undefined);
  assert.equal(h.run(),loadPolicy());
});
