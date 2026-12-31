import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { fauxProvider, fauxAssistantMessage, getCurrentSystemPrompt } from "@earendil-works/pi-ai";
import { createAgentSession, SessionManager, SettingsManager, DefaultResourceLoader, ModelRuntime } from "@earendil-works/pi-coding-agent";

test("Pi delivers the bundled policy exactly once on each interactive turn", async t => {
  const cwd = mkdtempSync(join(tmpdir(), "pi-session-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const settingsManager = SettingsManager.inMemory({ retry: { enabled: false } });
  const modelRuntime = await ModelRuntime.create({
    authPath: join(cwd, "auth.json"), modelsPath: null, modelsStorePath: join(cwd, "models")
  });
  const faux = fauxProvider();
  modelRuntime.registerNativeProvider(faux.provider);
  const resourceLoader = new DefaultResourceLoader({
    cwd, agentDir: cwd, settingsManager, noExtensions: true, noContextFiles: true,
    noSkills: true, noPromptTemplates: true, noThemes: true,
    additionalExtensionPaths: [fileURLToPath(new URL("../", import.meta.url))]
  });
  await resourceLoader.reload();
  assert.deepEqual(resourceLoader.getExtensions().errors, []);
  const { session } = await createAgentSession({
    cwd, agentDir: cwd, settingsManager, modelRuntime, model: faux.getModel(),
    sessionManager: SessionManager.inMemory(cwd), resourceLoader
  });
  t.after(() => session.dispose());
  const errors = [];
  await session.bindExtensions({ mode: "tui", onError: error => errors.push(error) });

  const policy = readFileSync(new URL("../src/policy.md", import.meta.url), "utf8").replace(/\r\n?/g, "\n").trim();
  for (const message of ["Hello", "Continue"]) {
    let prompt;
    faux.appendResponses([context => {
      prompt = getCurrentSystemPrompt(context.messages);
      return fauxAssistantMessage("OK");
    }]);
    await session.prompt(message);
    assert.deepEqual(errors, []);
    assert.equal(prompt.split("<pi_communication>").length, 2);
    assert.equal(prompt.split(policy).length, 2);
  }
});
