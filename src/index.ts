import { readFileSync } from "node:fs";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const section = "pi_communication";

export function loadPolicy(url = new URL("./policy.md", import.meta.url)): string {
  const text = readFileSync(url, "utf8").replace(/\r\n?/g, "\n").trim();
  if (!text || /<\/?pi_communication\b/i.test(text)) throw new Error("Invalid policy");
  return text;
}

export default function communication(pi: ExtensionAPI) {
  let enabled = true;
  let policy = "";
  let last = "";
  const warnings = new Set<string>();

  function warn(ctx: ExtensionContext, reason: string) {
    last = reason;
    if (warnings.has(reason)) return;
    warnings.add(reason);
    try {
      ctx.ui.notify("Communication: " + reason, "warning");
    } catch {
      // A missing notification surface must not interrupt the run.
    }
  }

  pi.on("session_start", (_, ctx) => {
    enabled = true;
    policy = last = "";
    warnings.clear();
    if (ctx.mode !== "tui") return;
    try {
      policy = loadPolicy();
    } catch {
      warn(ctx, "policy unavailable; check installation and reload.");
    }
  });

  pi.on("before_agent_start", (event, ctx) => {
    if (ctx.mode !== "tui" || !policy) return;
    if (!enabled) {
      last = "skipped while disabled.";
      return;
    }
    try {
      const options = event.systemPromptOptions;
      if (options?.forceSystemPrompt !== undefined) {
        last = "skipped because a forced system prompt was active.";
        return;
      }
      const sections = options?.sections;
      if (!sections || typeof sections !== "object" || Array.isArray(sections)) {
        warn(ctx, "structured sections unavailable; check Pi compatibility.");
        return;
      }
      if (Object.hasOwn(sections, section)) {
        if (sections[section] !== policy) {
          warn(ctx, "section conflict; check other extensions.");
          return;
        }
      } else {
        sections[section] = policy;
      }
      last = "policy contributed.";
    } catch {
      warn(ctx, "could not contribute policy; check Pi compatibility.");
    }
  });

  pi.registerCommand("communication", {
    description: "Show or change communication guidance for this session",
    async handler(args, ctx) {
      const action = args.trim().toLowerCase();
      if (action === "on" || action === "off") enabled = action === "on";
      else if (action && action !== "status") {
        ctx.ui.notify("Usage: /communication [on|off|status]", "info");
        return;
      }
      const state = enabled ? "enabled" : "disabled";
      const detail = ctx.mode !== "tui" ? " Unavailable outside the TUI."
        : !policy ? " Policy unavailable; check installation and reload."
        : last ? " Last run: " + last : "";
      ctx.ui.notify("Communication: " + state + "." + detail, "info");
    },
  });
}
