#!/bin/bash
# Print the models this account can use RIGHT NOW (live `agy models`), one line per family:
#   <family> <newest version>  [efforts]  (older versions)
# Show this to the user when they ask which models exist or before they pick one.
agy="$(command -v agy 2>/dev/null || echo "$LOCALAPPDATA/agy/bin/agy.exe")"
"$agy" models 2>/dev/null | node "$(dirname "$0")/resolve-model.js" --list
