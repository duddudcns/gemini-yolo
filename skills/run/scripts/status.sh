#!/bin/bash
# Show what a running agy job is doing right now: size, last-write age, and its last steps in readable form.
# usage: status.sh <log-file> [lines]
log="${1:?log file}"; n="${2:-20}"
[ -f "$log" ] || { echo "no log yet: $log"; exit 1; }
age=$(( $(date +%s) - $(stat -c %Y "$log") ))
echo "log=$log bytes=$(stat -c %s "$log") last_write=${age}s ago agy_procs=$(ps -W 2>/dev/null | grep -ci 'agy.exe')"
node "$(dirname "$0")/format-log.js" "$log" --tail "$n"
