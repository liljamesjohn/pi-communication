# pi-communication

A [Pi](https://pi.dev) extension for clearer interactive replies. It asks the agent to lead with the result, evaluate alternatives, and explain consequential decisions without narrating routine work.

**Before:** “I’ve finished making the changes we discussed and have gone ahead and run the tests. Everything looks good so far, although there is one thing to keep in mind…”

**After:** “Fixed the expiry check. Unit tests pass. Integration tests are blocked by a missing database.”

These are illustrations, not a benchmark. This is communication guidance, not token compression.

## Try it

Requires Pi with structured system prompt sections. The development suite uses Pi 1.10.0; the live verification target is 1.11.0. No additional runtime packages or build step are required.

From a reviewed checkout:

```sh
pi -e .
```

For a published release, substitute the GitHub owner and an existing tag or commit. Review the source before loading any extension. A verified commit is preferable when immutability matters.

```sh
source_ref='git:github.com/<owner>/pi-communication@v0.1.0'
pi -e "$source_ref"       # temporary
pi install "$source_ref"  # lasting installation
pi list
```

Restart Pi or run `/reload`. Check `/communication` in an interactive session.

## Controls

| Command | Effect |
| --- | --- |
| `/communication` or `/communication status` | Show the requested state and last known outcome. |
| `/communication off` | Stop adding the policy on the next run. |
| `/communication on` | Resume adding it on the next run. |

On by default. New, resumed, forked and reloaded sessions reset to on. Compaction preserves the setting. There is no settings file. Ask for whatever depth or format you need.

## How it works

The extension contributes [one policy](src/policy.md) to Pi's structured prompt before eligible TUI runs. No rewriting, custom rendering, new tools or extra model calls. Print, JSON and RPC runs receive no guidance. A forced complete prompt can override the policy. Check status after a run for conflicts. If the policy is missing, check the installation and reload.

The policy explicitly excludes reasoning, tool use, sub-agent instructions and deliverables. These exclusions are instructions, not a guarantee: the model sees a shared prompt. Pi can retain earlier instructions and replies in session history. Turning guidance off does not erase history. Ordinary Pi prompt transmission and storage still apply.

TUI mode is not a parent-agent identifier. Use isolated resource loaders or exclude this extension when launching independent interactive children. Later extensions can override prompt content. Status reports contribution, not model compliance.

## Update, roll back or remove

Pinned refs do not advance automatically. Note the current source with `pi list`. Remove it with `pi remove "$source_ref"`, then install the desired new or previous pinned ref with `pi install`. Restart or reload and check status. To uninstall, omit reinstallation. Pi manages its own caches and historical sessions.

## Development

Use Node.js 24 or newer, Git and npm. Run `npm ci` and `npm run check`. See [contributing](CONTRIBUTING.md), [evaluation](evaluation/README.md), [security](SECURITY.md) and the [changelog](CHANGELOG.md).

[MIT licence](LICENSE).
