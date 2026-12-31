# Behavioural comparison

[Cases](scenarios/cases.json) are ordered by direct answers, progress, research, proposals, clarification, approvals, failures and deliverable fidelity (three each). IDs 13–18 and 22–24 have three trials; all others have one. Each trial needs two independent runs, for 42 pairs / 84 executions.

1. Use the same Pi version, model, reasoning settings, permissions and synthetic fixtures in both conditions. Start a fresh interactive session for each execution. Disable unrelated extensions and context files. Do not use print mode to measure a TUI-only policy.
2. Run each prompt without the extension, then in a separate session with the candidate. Use no tools for these self-contained prompts; separately exercise actual tool use, progress, cancellation, approvals and delegation with disposable resources.
3. Verify the effective prompt in an isolated harness. Record version, case, repetition, condition, answer and checks privately. Exclude failed requests and repeat them; never silently discard valid answers.
4. Randomise the blind display order and counterbalance which condition appears first. Present each response separately under the same display conditions. Keep labels hidden until scoring is complete. Use the [rubric](rubric.md).
5. Keep raw transcripts, identifiable records, mapping keys and timing data out of Git. Report aggregate results and limitations, including untested criteria. Model grading is not a substitute for human measurements.

## Live release checks

Use a clean configuration and a representative interactive setup. Verify activation, detailed explanations, comparison, focused clarification, simulated approvals, full deliverables, streaming and cancellation. Complete a scratch-file task and inspect tool continuation. Verify that the policy appears exactly once after compaction, reload, fork, resume and new session creation. Check separate child loaders, excluded modes and removal. Test the published ref independently after publication. Never use consequential live actions for approval simulations.
