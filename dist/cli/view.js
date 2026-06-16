#!/usr/bin/env node

// src/cli/view.ts
import { createReadStream } from "fs";
import { createInterface } from "readline";

// src/cli/render.ts
var ESC = "\x1B[";
var R = `${ESC}0m`;
var BOLD = `${ESC}1m`;
var DIM = `${ESC}2m`;
var RED = `${ESC}31m`;
var GREEN = `${ESC}32m`;
var YELLOW = `${ESC}33m`;
var BLUE = `${ESC}34m`;
var MAGENTA = `${ESC}35m`;
var CYAN = `${ESC}36m`;
var WHITE = `${ESC}37m`;
var BRIGHT_RED = `${ESC}91m`;
var BRIGHT_GREEN = `${ESC}92m`;
var BRIGHT_YELLOW = `${ESC}93m`;
var BRIGHT_CYAN = `${ESC}96m`;
var BG_DARK = `${ESC}48;5;235m`;
var c = (color, text) => `${color}${text}${R}`;
var bold = (text) => `${BOLD}${text}${R}`;
var dim = (text) => `${DIM}${text}${R}`;
var TRUNCATE_LEN = 120;
function truncate(text, full) {
  if (full || text.length <= TRUNCATE_LEN) return text;
  return text.slice(0, TRUNCATE_LEN) + c(DIM, "\u2026");
}
function fmtDuration(ms) {
  if (ms < 1e3) return `${ms}ms`;
  return `${(ms / 1e3).toFixed(2)}s`;
}
function fmtTokens(input, output) {
  return `${c(CYAN, String(input))}\u2191 ${c(BRIGHT_GREEN, String(output))}\u2193`;
}
function indent(text, spaces = 4) {
  return text.split("\n").map((l) => " ".repeat(spaces) + l).join("\n");
}
function renderJSON(value, full) {
  const str = JSON.stringify(value, null, 2);
  return truncate(str, full);
}
function renderLLMCall(event, full) {
  const { model, inputTokens, outputTokens, durationMs, prompt, response } = event.payload;
  const lines = [];
  lines.push(
    `${c(BRIGHT_CYAN, "\u25C6 LLM")} ${bold(model)}  ${c(YELLOW, fmtDuration(durationMs))}  tokens: ${fmtTokens(inputTokens, outputTokens)}`
  );
  lines.push(
    indent(`${dim("prompt:")} ${c(WHITE, truncate(prompt, full))}`, 2)
  );
  lines.push(
    indent(
      `${dim("response:")} ${c(BRIGHT_GREEN, truncate(response, full))}`,
      2
    )
  );
  return lines.join("\n");
}
function renderToolCall(event, full) {
  const { toolName, input, output, durationMs, error } = event.payload;
  const lines = [];
  const statusIcon = error ? c(BRIGHT_RED, "\u2717") : c(BRIGHT_GREEN, "\u2713");
  lines.push(
    `${c(MAGENTA, "\u2699 TOOL")} ${bold(toolName)}  ${c(YELLOW, fmtDuration(durationMs))}  ${statusIcon}`
  );
  lines.push(indent(`${dim("input:")} ${renderJSON(input, full)}`, 2));
  if (error) {
    lines.push(indent(`${c(BRIGHT_RED, "error:")} ${c(RED, error)}`, 2));
  } else {
    lines.push(indent(`${dim("output:")} ${renderJSON(output, full)}`, 2));
  }
  return lines.join("\n");
}
function renderReasoning(event, full) {
  const { text } = event.payload;
  return `${c(DIM, "\u25CE think")} ${c(DIM, truncate(text, full))}`;
}
function renderStepStart(event) {
  const label = event.payload.label;
  const bar = "\u2500".repeat(Math.min(60, process.stdout.columns ?? 80) - label.length - 10);
  return `
${c(BLUE, `\u250C\u2500 STEP: ${BOLD}${label}${R}${BLUE} ${bar}\u2500`)}${R}`;
}
function renderStepEnd(event) {
  const { label, durationMs } = event.payload;
  return `${c(BLUE, `\u2514\u2500 end ${label}`)} ${c(YELLOW, fmtDuration(durationMs))}
`;
}
function renderTimestamp(ts) {
  return dim(new Date(ts).toLocaleTimeString());
}
function renderEvent(event, full) {
  const ts = renderTimestamp(event.timestamp);
  let body;
  switch (event.type) {
    case "llm_call":
      body = renderLLMCall(event, full);
      break;
    case "tool_call":
      body = renderToolCall(event, full);
      break;
    case "reasoning":
      body = renderReasoning(event, full);
      break;
    case "step_start":
      return renderStepStart(event);
    case "step_end":
      return renderStepEnd(event);
  }
  return `${ts} ${body}`;
}
function buildSummary(events) {
  const summary = {
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalDurationMs: 0,
    toolCallCount: 0,
    llmCallCount: 0,
    errorCount: 0,
    sessionIds: /* @__PURE__ */ new Set()
  };
  for (const event of events) {
    summary.sessionIds.add(event.sessionId);
    if (event.type === "llm_call") {
      summary.totalInputTokens += event.payload.inputTokens;
      summary.totalOutputTokens += event.payload.outputTokens;
      summary.totalDurationMs += event.payload.durationMs;
      summary.llmCallCount++;
    } else if (event.type === "tool_call") {
      summary.totalDurationMs += event.payload.durationMs;
      summary.toolCallCount++;
      if (event.payload.error) summary.errorCount++;
    }
  }
  return summary;
}
function renderSummary(summary) {
  const divider = c(DIM, "\u2550".repeat(Math.min(60, process.stdout.columns ?? 80)));
  const lines = [
    "",
    divider,
    `${bold("SUMMARY")}`,
    `  ${dim("sessions:")}   ${[...summary.sessionIds].join(", ")}`,
    `  ${dim("llm calls:")}  ${c(BRIGHT_CYAN, String(summary.llmCallCount))}`,
    `  ${dim("tool calls:")} ${c(MAGENTA, String(summary.toolCallCount))}`,
    `  ${dim("errors:")}     ${summary.errorCount > 0 ? c(BRIGHT_RED, String(summary.errorCount)) : c(GREEN, "0")}`,
    `  ${dim("tokens in:")}  ${c(CYAN, String(summary.totalInputTokens))}`,
    `  ${dim("tokens out:")} ${c(BRIGHT_GREEN, String(summary.totalOutputTokens))}`,
    `  ${dim("duration:")}   ${c(YELLOW, fmtDuration(summary.totalDurationMs))}`,
    divider
  ];
  return lines.join("\n");
}

// src/cli/view.ts
function parseArgs(args) {
  const positional = [];
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--full") {
      options.full = true;
    } else if (arg === "--filter" && args[i + 1] !== void 0) {
      const val = args[++i];
      if (val !== void 0) options.filter = val;
    } else if (arg === "--session" && args[i + 1] !== void 0) {
      const val = args[++i];
      if (val !== void 0) options.session = val;
    } else if (arg !== void 0 && !arg.startsWith("--")) {
      positional.push(arg);
    }
  }
  const file = positional[0];
  if (!file) {
    console.error("Usage: agent-trace view <file.jsonl> [--full] [--filter <type>] [--session <id>]");
    process.exit(1);
  }
  return { file, options };
}
async function readEvents(file) {
  const events = [];
  const rl = createInterface({
    input: createReadStream(file, "utf8"),
    crlfDelay: Infinity
  });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const event = JSON.parse(trimmed);
      events.push(event);
    } catch {
    }
  }
  return events;
}
function filterEvents(events, options) {
  return events.filter((e) => {
    if (options.session && e.sessionId !== options.session) return false;
    if (options.filter && e.type !== options.filter) return false;
    return true;
  });
}
async function main() {
  const args = process.argv.slice(2);
  const subcommand = args[0];
  if (subcommand !== "view") {
    console.error("Usage: agent-trace view <file.jsonl> [options]");
    console.error("Commands: view");
    console.error("Options:");
    console.error("  --full            Show full prompt/response (not truncated)");
    console.error("  --filter <type>   Show only: llm_call | tool_call | reasoning | step_start | step_end");
    console.error("  --session <id>    Filter by session ID");
    process.exit(1);
  }
  const { file, options } = parseArgs(args.slice(1));
  let allEvents;
  try {
    allEvents = await readEvents(file);
  } catch (err) {
    console.error(`Cannot read file: ${file}`);
    if (err instanceof Error) console.error(err.message);
    process.exit(1);
  }
  const events = filterEvents(allEvents, options);
  if (events.length === 0) {
    console.log("No events found (check --filter / --session flags).");
    process.exit(0);
  }
  for (const event of events) {
    console.log(renderEvent(event, options.full ?? false));
  }
  const summaryEvents = options.session ? allEvents.filter((e) => e.sessionId === options.session) : allEvents;
  console.log(renderSummary(buildSummary(summaryEvents)));
}
main().catch((err) => {
  console.error(err);
  process.exit(1);
});
//# sourceMappingURL=view.js.map