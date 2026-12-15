---
name: run
description: Run a task on Gemini (Google Antigravity CLI, `agy`) directly, with no permission prompts (`--dangerously-skip-permissions`), in the background, and watch its progress from the log file. Use whenever work should go to Gemini / agy / Antigravity (code edits, file review, research, a second opinion from another model). Default model Gemini 4 Neon at medium effort; pass another model or effort only when the user names one.
---

# Gemini with full access (`agy --dangerously-skip-permissions`)

**Why this exists.** Gemini CLI no longer serves personal Google accounts (since 2026-06-18); its successor is the
Antigravity CLI, `agy`. This skill runs `agy` in print mode with every tool permission auto-approved, writing its
stream-json event log to a file you can read at any time, the same way `codex-yolo:run` runs Codex.

Scripts live next to this file: `${CLAUDE_PLUGIN_ROOT}/skills/run/scripts/`. Below, `$S` means that folder.

## Model and effort
- Default (fixed): **Gemini 4 Neon, effort `medium`** (`gemini-4-neon-medium`).
- When the user names a model or effort for a job, pass it: model as a family (`neon`, `hydrogen`, `carbon`) or a
  full id (`gemini-4-neon-xhigh`); effort `low|medium|high|xhigh`. `run.sh` builds `gemini-4-<family>-<effort>`.
- Neon needs Google AI Pro or Ultra. On Free / AI Plus only Hydrogen exists: the **default** then falls back to
  `gemini-4-hydrogen-<effort>` and the first log line says `WARNING: ... not available`. Tell the user. An
  **explicitly requested** model that the account lacks stops the job (exit 2) and lists the models it has.

## Run it
1. Write the task into a prompt file in the session scratchpad (never in the project).
2. Start it with the Bash tool, `run_in_background: true`. The command must OPEN with `gemini_job="<short job name>"`
   followed by `bash` and the full script path: the task panel labels the job by the start of the command, and both
   the hook and `run.sh` refuse a job without it. One call per parallel job (even a one-line test).
   Plugin hooks deny any agy job (`run.sh`, or `agy ... -p`) without `run_in_background: true`, and deny it unless
   this skill was loaded since the last context compaction.

```bash
gemini_job="<short job name>" bash "<scripts folder>/run.sh" <prompt-file> <log-file> [model] [effort] [workdir]
```

3. While it runs, check progress whenever useful (and when the user asks):

```bash
bash "$S/status.sh" <log-file> [lines]
```

   It prints log size, seconds since the last write, and the last steps as `[tool] run_command: ...`,
   `[text] ...` lines. A log that has not grown for many minutes with no `agy.exe` process means the job died.
4. When the background notification arrives, `run.sh` has printed the last steps and the **final answer** (after
   `----- final answer -----`). Check what agy actually changed (`git status`, the files it was told to write)
   before trusting its report.

The log is raw stream-json (one event per line). Read it through `node "$S/format-log.js" <log> [--tail N] [--final]`,
not with cat: tool events carry whole file contents.

## The prompt must carry the safety rules
Permissions are off, so the rules live in the prompt. Always state: which folders it may write, what it must never
do (start/stop servers, run git commands, touch config, etc. — adapt per task), and ask for a short final report in
the user's language. State premises it should VERIFY instead of inherit, and point it at the files/tools to use.
agy cannot see Claude's context: write the prompt as for a stranger. Parallel jobs must not share output files.

## Quota
`bash "$S/usage.sh"` prints the weekly quota left and the reset time (UTC). Quota is small on lower plans: one
short read-only task at Hydrogen xhigh took 5% of a week on AI Plus (2026-12-16). Check it before big jobs.

## Traps
- agy has no stdin prompt mode (`-p -` sends the literal "-"). `run.sh` passes the prompt FILE PATH in `-p=` and
  tells agy to read it; never paste a long prompt into `-p`.
- `-p` must come last or be written `-p=...`: `-p --model x` takes `--model` as the prompt.
- agy runs in the current directory (no `-C` flag); `run.sh` `cd`s into `[workdir]`.
- agy lives in `%LOCALAPPDATA%\agy\bin`; a session started before the install has no `agy` on PATH. `run.sh` finds it
  there anyway.
- Test a new setup with a one-line prompt first. After every job, run `git status` and revert anything written
  outside the allowed folders.
