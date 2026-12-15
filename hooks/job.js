// Shared test: is this Bash command an actual agy job (not a grep or cat that only mentions it)?
// A job is the plugin's run.sh, or agy itself started with a print-mode prompt (-p / --print / --prompt).
function isGeminiJob(cmd) {
  return /\bbash\s+["']?[^"'\s]*gemini-yolo[^"'\s]*run\.sh\b/.test(cmd)
    || /(^|[;&|(]\s*)["']?[^"'\s;&|]*\bagy(\.exe)?["']?\s(?:[^;&|]*\s)?(-p|--print|--prompt)([=\s]|$)/.test(cmd);
}
module.exports = { isGeminiJob };
