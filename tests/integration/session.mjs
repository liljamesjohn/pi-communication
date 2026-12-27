import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fauxProvider, fauxAssistantMessage, fauxToolCall, getCurrentSystemPrompt } from "@earendil-works/pi-ai";
import { createAgentSession, SessionManager, SettingsManager, DefaultResourceLoader, ModelRuntime } from "@earendil-works/pi-coding-agent";

const root = fileURLToPath(new URL("../../", import.meta.url));

async function setup(t, mode, child = false, settings = {}, extra = []) {
  const cwd = mkdtempSync(join(tmpdir(), "pi session "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const settingsManager = SettingsManager.inMemory({retry: {enabled:false}, ...settings});
  const modelRuntime = await ModelRuntime.create({
    authPath: join(cwd, "auth.json"), modelsPath: null, modelsStorePath: join(cwd, "models")
  });
  const faux = fauxProvider({tokensPerSecond: 5000, tokenSize:{min:1,max:1}});
  modelRuntime.registerNativeProvider(faux.provider);
  const resourceLoader = new DefaultResourceLoader({
    cwd, agentDir: cwd, settingsManager, noExtensions:true, noContextFiles:true,
    noSkills:true, noPromptTemplates:true, noThemes:true,
    additionalExtensionPaths: child ? [] : [root],
    extensionFactories: [...extra, pi => {
      pi.on("before_agent_start", e => {
        e.systemPromptOptions.sections.fixture = "Independent guidance";
      });
    }]
  });
  await resourceLoader.reload();
  assert.deepEqual(resourceLoader.getExtensions().errors, []);
  const {session} = await createAgentSession({
    cwd, agentDir: cwd, settingsManager, modelRuntime, model: faux.getModel(),
    sessionManager: SessionManager.inMemory(cwd), resourceLoader
  });
  t.after(() => session.dispose());
  const errors = [], events = [], requests = [];
  await session.bindExtensions({ mode, onError: e => errors.push(e) });
  session.subscribe(e => events.push(e.type));
  const respond = (content = "Hello world", stopReason = "stop") => context => {
    requests.push(getCurrentSystemPrompt(context.messages));
    return fauxAssistantMessage(content, {stopReason});
  };
  async function ask(active) {
    faux.appendResponses([respond()]);
    const before = requests.length;
    await session.prompt("Hello");
    assert.deepEqual(errors, []);
    assert.equal(requests.length, before + 1, session.messages.at(-1)?.errorMessage);
    const prompt = requests.at(-1);
    assert.match(prompt, /Independent guidance/);
    assert.equal(prompt.split("<pi_communication>").length - 1, Number(active));
  }
  return {session, faux, requests, events, ask, respond};
}

test("effective prompt across turns, streaming, controls and tool continuation", async t => {
  const {session, faux, requests, events, ask, respond} = await setup(t, "tui");
  const tools = session.getActiveToolNames();
  for (let i=0; i<10; i++) await ask(true);
  assert.ok(events.filter(type => type === "message_update").length > 10);
  await session.prompt("/communication off");
  await ask(false);
  await session.prompt("/communication on");
  await ask(true);
  faux.appendResponses([respond([fauxToolCall("read",{path:"missing.txt"})],"toolUse"), respond()]);
  await session.prompt("Read missing.txt");
  assert.ok(events.includes("tool_execution_end"));
  assert.equal(requests.length, 14);
  for (const p of requests.slice(-2)) assert.equal(p.split("<pi_communication>").length, 2);
  assert.deepEqual(session.getActiveToolNames(), tools);
});

test("forced prompt is respected", async t => {
  const {session, faux, requests, respond} = await setup(t, "tui", false, {}, [pi => {
    pi.on("before_agent_start", () => ({systemPrompt:"Exact prompt"}));
  }]);
  faux.appendResponses([respond()]);
  await session.prompt("Hello");
  assert.deepEqual(requests,["Exact prompt"]);
});

test("compaction preserves disabled state and reload restores default", async t => {
  const {session, faux, ask} = await setup(t, "tui", false, {compaction:{keepRecentTokens: 1}});
  await ask(true);
  await session.prompt("/communication off");
  await ask(false);
  faux.appendResponses([fauxAssistantMessage("Summary"), fauxAssistantMessage("Turn prefix")]);
  await session.compact();
  await ask(false);
  await session.reload();
  await ask(true);
});

test("retry after a transient provider failure does not duplicate policy", async t => {
  const {session, faux, requests, respond} = await setup(t, "tui", false, {
    retry: {enabled:true, maxRetries:1, baseDelayMs:1}
  });
  faux.appendResponses([fauxAssistantMessage("", {stopReason:"error",errorMessage:"503 Service Unavailable"}), respond()]);
  await session.prompt("Hello");
  assert.equal(requests.length,1);
  assert.equal(requests[0].split("<pi_communication>").length,2);
});

for (const mode of ["print","json","rpc","tui"]) {
  test(mode === "tui" ? "isolated child loader" : mode, async t => {
    const {ask} = await setup(t, mode, mode === "tui");
    await ask(false);
  });
}
