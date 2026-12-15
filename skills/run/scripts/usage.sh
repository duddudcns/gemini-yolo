#!/bin/bash
# Print the Antigravity weekly quota left and its reset time (UTC).
agy="$(command -v agy 2>/dev/null || echo "$LOCALAPPDATA/agy/bin/agy.exe")"
"$agy" usage
