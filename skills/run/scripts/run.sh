#!/bin/bash
# Run one Antigravity CLI (agy) task with NO permission prompts (--dangerously-skip-permissions); the stream-json
# event log goes to a file you can read at any time with status.sh.
# usage: gemini_job="<name>" run.sh <prompt-file> <log-file> [model] [effort] [workdir]
#   model  default neon (Gemini 4 Neon); a family (neon, hydrogen, carbon) or a full id (gemini-4-neon-xhigh)
#   effort default medium (low|medium|high|xhigh)       workdir default: the current directory
# Start with the Bash tool's run_in_background. agy has the user's full access (any folder, network),
# so the PROMPT must state what it may touch.
set -u
here="$(cd "$(dirname "$0")" && pwd)"
# The task panel shows a background job by the start of its command: callers start it as gemini_job="<name>" bash run.sh ...
if [ -z "${gemini_job:-}" ]; then
  echo 'run.sh: set a job name first: gemini_job="<what this job does>" bash run.sh <prompt> <log> ...' >&2
  exit 2
fi
prompt="${1:?prompt file}"
log="${2:?log file}"
model="${3:-}"
effort="${4:-}"
dir="${5:-$PWD}"
[ -f "$prompt" ] || { echo "run.sh: no prompt file: $prompt" >&2; exit 2; }

# agy installs to %LOCALAPPDATA%\agy\bin, which a shell started before the install does not have on PATH.
agy="$(command -v agy 2>/dev/null || true)"
[ -z "$agy" ] && [ -x "${LOCALAPPDATA:-}/agy/bin/agy.exe" ] && agy="$LOCALAPPDATA/agy/bin/agy.exe"
[ -z "$agy" ] && { echo 'run.sh: agy not found; install: irm https://antigravity.google/cli/install.ps1 | iex' >&2; exit 2; }

id="$("$agy" models 2>/dev/null | node "$here/resolve-model.js" "$model" "$effort" 2>"$log.model")"
rc=$?
cat "$log.model" > "$log"; rm -f "$log.model"
if [ $rc -ne 0 ] || [ -z "$id" ]; then echo "exit=2 log=$log"; cat "$log"; exit 2; fi

# The prompt goes in by file path: agy has no stdin prompt mode, and a long -p argument breaks on Windows quoting.
win_prompt="$(cygpath -w "$(cd "$(dirname "$prompt")" && pwd)/$(basename "$prompt")" 2>/dev/null || echo "$prompt")"
cd "$dir" || { echo "run.sh: bad workdir: $dir" >&2; exit 2; }
"$agy" --model "$id" --output-format stream-json --dangerously-skip-permissions \
  -p="Read the task file $win_prompt and carry it out exactly as written. It is your whole task." >> "$log" 2>&1
code=$?
echo "exit=$code model=$id log=$log"
node "$here/format-log.js" "$log" --tail 25
echo "----- final answer -----"
node "$here/format-log.js" "$log" --final || echo "(no result event: the run ended early; read the log)"
