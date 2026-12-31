import { readFileSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const section = "pi_communication";

export function loadPolicy(url = new URL("./policy.md", import.meta.url)): string {
  const text = readFileSync(url, "utf8").replace(/\r\n?/g, "\n").trim();
  if (!text || /<\/?pi_communication\b/i.test(text)) throw new Error("Invalid policy");
  return text;
}

export default function communication(pi: ExtensionAPI) {
  const policy = loadPolicy();

  pi.on("before_agent_start", (event, ctx) => {
    const options = event.systemPromptOptions;
    if (ctx.mode !== "tui" || options?.forceSystemPrompt !== undefined) return;

    const sections = options?.sections;
    if (!sections || typeof sections !== "object" || Array.isArray(sections)) return;
    if (!Object.hasOwn(sections, section)) Reflect.set(sections, section, policy);
  });
}
