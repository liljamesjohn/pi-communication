import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { getEncoding } from "js-tiktoken";
import register, { loadPolicy } from "../../src/index.ts";

function harness(factory = register, mode = "tui") {
  const hooks = {}, notices = [];
  const ctx = {mode, ui: {notify(message) { notices.push(message); }}};
  let command;
  factory({
    on(name, fn) { hooks[name] = fn; },
    registerCommand(name, options) {
      assert.equal(name, "communication");
      command = args => options.handler(args, ctx);
    },
  });
  assert.deepEqual(Object.keys(hooks).sort(), ["before_agent_start","session_start"]);
  const start = reason => hooks.session_start({reason},ctx);
  const run = (options = {sections:{}}) => {
    assert.equal(hooks.before_agent_start({systemPromptOptions:options},ctx), undefined);
    return options.sections?.pi_communication;
  };
  start("startup");
  return {start, run, ctx, command, notices};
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

test("missing resource: one sanitised warning, no injection, reload recovery", async t => {
  const dir = folder(t);
  const entry = join(dir,"index.mts");
  copyFileSync(new URL("../../src/index.ts", import.meta.url),entry);
  const h = harness((await import(pathToFileURL(entry))).default);
  assert.equal(h.run(),undefined);
  assert.equal(h.notices.length,1);
  assert.ok(!h.notices[0].includes(dir));
  writeFileSync(join(dir,"policy.md"),"Valid");
  h.start("reload");
  assert.equal(h.run(),"Valid");
});

test("preserve all unrelated input; repeat contributions are idempotent", () => {
  const h = harness();
  const options = {sections:{other:"preserved"}, selectedTools:["read"], customPrompt:"test"};
  const expected = structuredClone(options);
  expected.sections.pi_communication = loadPolicy();
  h.run(options);
  h.run(options);
  assert.deepEqual(options,expected);
  assert.deepEqual(h.notices,[]);
});

test("forced prompts and unknown modes are skipped", () => {
  const h = harness();
  assert.equal(h.run({sections:{},forceSystemPrompt:"fixed"}),undefined);
  for (const mode of ["print","json","rpc","other",undefined]) {
    h.ctx.mode = mode;
    assert.equal(h.run(),undefined);
  }
});

test("conflicts and unsupported hosts warn once per cause and recover", () => {
  const h = harness();
  for (let i=0;i<2;i++) {
    assert.equal(h.run({sections:{pi_communication:"foreign"}}),"foreign");
    assert.equal(h.run({}),undefined);
    assert.equal(h.run({sections:Object.freeze({})}),undefined);
  }
  assert.equal(h.notices.length,3);
  assert.equal(h.run(),loadPolicy());
  h.start("reload");
  h.ctx.ui.notify = () => {throw Error("no UI");};
  assert.doesNotThrow(() => h.run({}));
});

test("controls, status, syntax, idempotence and lifecycle", async () => {
  const h = harness();
  for (const reason of ["new","resume","fork","reload"]) {
    await h.command("  OFF ");
    await h.command("off");
    await h.command("other");
    assert.match(h.notices.at(-1),/Usage/);
    assert.equal(h.run(),undefined);
    await h.command("status");
    assert.match(h.notices.at(-1),/disabled/);
    h.start(reason);
    assert.equal(h.run(),loadPolicy());
  }
  for (const arg of ["off","ON","on",""]) await h.command(arg);
  assert.match(h.notices.at(-1),/enabled/);
  assert.equal(h.run(),loadPolicy());
});
