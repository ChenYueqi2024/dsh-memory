# 🐳 dsh-memory

[![test](https://github.com/ChenYueqi2024/dsh-memory/actions/workflows/test.yml/badge.svg)](https://github.com/ChenYueqi2024/dsh-memory/actions/workflows/test.yml)

**Cross-session project memory for [DeepSeek Harness (dsh)](https://github.com/deepseek-ai/deepseek-harness)** — a native Cordis plugin (MIT).

Current version: **v0.5.3**, adding symmetric deduplication guards, script-boundary tokenization for mixed CJK/Latin text, complete approval-batch cleanup, non-throttled retry after failed turn-end extractions, empty-buffer cooldown isolation, balanced JSON extraction with retry on non-JSON replies, pinned/relevant extraction context prioritization, decay/disambiguation tool feedback, and strict TypeScript typechecking. It retains the v0.5.2 transcript bounds and v0.5.1 hot-install fixes. See the [v0.5.3 release](https://github.com/ChenYueqi2024/dsh-memory/releases/tag/v0.5.3). The paid-model study belongs to **v0.4.1**; it does not evaluate these fixes. See [hot-install validation](docs/hot-install-validation.md).

On Monday, tell dsh that your project uses pnpm. On Friday, open a new chat in the same workspace and ask which package manager to use. A saved convention can carry over, and the memory ID lets you find the record. You can also save a test command or the team's preference for change notes.

- **Auto-sedimentation** — at eligible turn boundaries (`agent/turn-stopping`), an auxiliary LLM call extracts durable facts/decisions/conventions/preferences from the conversation (JSON output, with additional token usage and possible turn-end latency).
- **Semantic dedupe + conflict adjudication** — rephrased duplicates reinforce the original row without letting short legacy entries swallow longer distinct rules; when new information overturns an old memory, the LLM emits `supersede` and the stale row is retired (kept for audit, never injected again).
- **Workspace scoping** — injection and management tools see the current workspace plus globals; extraction modifies only the current workspace. Missing-session and subagent tool calls are rejected.
- **Relevance-ranked injection** — ordinary memories use per-kind half-life decay (facts 14d, decisions/conventions 30d, preferences 45d) + keyword overlap (with script-boundary CJK/Latin tokenization), bounded by a character budget. These durations are engineering heuristics, not calibrated optima.
- **User-selected persistence** — `memory_pin({id, pinned: true})` exempts one approved, active row from time decay; `false` resumes decay using its original age, possibly immediately excluding it. Use list/extract to identify the row first. Dedupe and reinforcement preserve the flag, but replacement rows do not inherit it. Pins still obey scope, approval, retirement, relevance and prompt budgets; they can be deleted. Extraction cannot nominate pins. Explicit user intent is followed through a model-callable tool, not a separate authentication boundary. Five tools: memory_list / memory_forget / memory_extract / memory_approve / memory_pin.
- **Provenance & control** — injected references contain the memory row ID and its creation/latest-reinforcement date, not a session ID or immutable evidence timestamp. The stored row separately retains its initial `sourceSessionId`. Optional `requireApproval` holds replacements pending and retires conflicting old facts only after approval; explicit extraction can approve existing pending rows. Approval is a model-callable tool, not a separate human-authentication boundary.

> The plugin ships **no API key**: extraction runs through the host dsh instance's own model route and credentials — you consume your own tokens. Override `provider`/`model` in the patch config to match your setup.

## 🚀 Quick start in the web app

Start a DeepSeek Harness web profile with a working model route and make sure pnpm is on the PATH used by dsh. Host compatibility verification uses **dsh 0.2.0-rc.2**.

1. **Install.** Download [dsh-memory-0.5.3.tgz](https://github.com/ChenYueqi2024/dsh-memory/releases/download/v0.5.3/dsh-memory-0.5.3.tgz) to the machine running dsh. In the web app, open **Plugins**, choose **Add plugin**, and enter the absolute path to the archive.
2. **Enable.** Enable dsh-memory after the installation completes, then select your project workspace.
3. **Save.** Send “Save this project convention: we use pnpm to manage dependencies. Then list the saved record and its memory ID.” Confirm that the entry appears in the list.
4. **Verify in a new chat.** Stay in the same workspace and profile. Ask “Which package manager does this project use? Answer using the project memory in your context, cite its memory ID, and do not call tools.” Check that the answer cites the saved entry.
5. **Manage.** Ask to keep the convention persistently, using the ID from the list. You can also ask to cancel persistent retention while keeping the entry, or explicitly delete it by ID.

For terminal installation into an existing profile, replace `web` with your profile name:

```bash
dsh plugin --profile web add "github:ChenYueqi2024/dsh-memory#v0.5.3"
```

More examples, troubleshooting, and configuration are available in the [Chinese README](README.md).

Git installs build through `prepare`. If pnpm reports `ERR_PNPM_GIT_DEP_PREPARE_NOT_ALLOWED`, add only its exact package-and-commit key to the profile's `allowBuilds`, preserving existing settings, then retry. Runtime peers come from dsh 0.2.0-rc.2 (Cordis itself is 4.0.4).

Failed extraction preserves the transcript cursor and does not consume the per-session throttle interval; empty-buffer calls do not trip the global cooldown. Retired rows never absorb returning facts. Schema v6 reads v1–v5; missing pinned fields remain ordinary. Rolling back requires an older data backup. Run `node scripts/verify-host.mjs <isolated-profile> <dsh-install-directory> <fresh-test-storage> [legacy-version]` for real Loader/schema/JSON-storage verification across four boots, including pin/unpin at age 365 days. Deterministic LLM output and time tests are separate from paid-model quality evaluation and full CLI/Web/TUI testing. See [v0.5.0 validation](docs/persistent-memory-validation.md).

Conflict outputs do not pair each new fact with an old row, so retirement waits for every replacement in the batch to remain present and approved. Deleting one candidate keeps the old facts active; explicitly re-extract or clean them up when appropriate.

## Controlled evaluation

The [evaluation protocol](evaluation/README.md) compares no persistence, a frozen curated AGENTS.md, and dsh-memory on 20 shared cases, with four separate approval/deletion diagnostics. Run `npm run test:eval` for offline evaluator checks and `node evaluation/run.mjs --mode plan` for the request budget.

The [2026-11-14 full report](evaluation/reports/2026-11-14-full-evaluation.md) records three repetitions of 20 fixed synthetic cases: **15/60, 51/60, and 60/60** correct answers respectively. All nine gains over the frozen file concern changed conventions; memory also used **5.73 times** the static group's tokens, including extraction. Separate governance diagnostics passed 12/12. This controlled-context study does not establish general real-world accuracy or superiority to continuously maintained AGENTS.md files; costs, evidence hashes, and limitations are included in the report.

## License

MIT

## v0.5.3 reliability & engineering updates

- **Deduplication & tokenization**: guarded rephrase dedupe (`DEDUPE_DICE_SIMILARITY = 0.55`, minimum 3 tokens) prevents short records from absorbing longer distinct rules; `tokenize` splits across CJK/Latin script boundaries so no-space mixed text matches spaced queries.
- **Approval & extraction resilience**: cleans `supersedes`/`replacementIds` across all siblings upon batch approval and retires stacked pending conflicts; preserves retry eligibility after failed turn-end extractions; isolates empty-buffer calls from global cooldown; parses fenced/balanced JSON safely and retries non-JSON outputs; prioritizes `pinned` and transcript-relevant rows in the 50-row extraction context; sanitizes multiline memory text to single-line bullets; guards unload cleanup and multi-slash/root workspace paths.
- **Tooling & engineering**: `memory_list` surfaces decay/paused-injection status; management tools report disambiguated errors; `rankForInjection` filters in a single pass; added strict `tsconfig.json` + `npm run typecheck` in CI. See [v0.5.3 notes](docs/reliability-v0.5.3.md) and [v0.5.2 notes](docs/reliability-v0.5.2.md). There are 82 plugin regression tests and 19 evaluator checks. The controlled evaluation remains v0.4.1; no new paid-model accuracy or token-saving claim is made.
