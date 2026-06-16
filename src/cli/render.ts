import type {
  LLMCallEvent,
  ReasoningEvent,
  StepEndEvent,
  StepStartEvent,
  ToolCallEvent,
  TraceEvent,
} from "../types.js";

// ANSI escape helpers
const ESC = "\x1b[";
const R = `${ESC}0m`;
const BOLD = `${ESC}1m`;
const DIM = `${ESC}2m`;
const RED = `${ESC}31m`;
const GREEN = `${ESC}32m`;
const YELLOW = `${ESC}33m`;
const BLUE = `${ESC}34m`;
const MAGENTA = `${ESC}35m`;
const CYAN = `${ESC}36m`;
const WHITE = `${ESC}37m`;
const BRIGHT_RED = `${ESC}91m`;
const BRIGHT_GREEN = `${ESC}92m`;
const BRIGHT_YELLOW = `${ESC}93m`;
const BRIGHT_CYAN = `${ESC}96m`;
const BG_DARK = `${ESC}48;5;235m`;

const c = (color: string, text: string) => `${color}${text}${R}`;
const bold = (text: string) => `${BOLD}${text}${R}`;
const dim = (text: string) => `${DIM}${text}${R}`;

const TRUNCATE_LEN = 120;

function truncate(text: string, full: boolean): string {
  if (full || text.length <= TRUNCATE_LEN) return text;
  return text.slice(0, TRUNCATE_LEN) + c(DIM, "…");
}

function fmtDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

function fmtTokens(input: number, output: number): string {
  return `${c(CYAN, String(input))}↑ ${c(BRIGHT_GREEN, String(output))}↓`;
}

function indent(text: string, spaces = 4): string {
  return text
    .split("\n")
    .map((l) => " ".repeat(spaces) + l)
    .join("\n");
}

function renderJSON(value: unknown, full: boolean): string {
  const str = JSON.stringify(value, null, 2);
  return truncate(str, full);
}

export function renderLLMCall(event: LLMCallEvent, full: boolean): string {
  const { model, inputTokens, outputTokens, durationMs, prompt, response } =
    event.payload;
  const lines: string[] = [];
  lines.push(
    `${c(BRIGHT_CYAN, "◆ LLM")} ${bold(model)}  ${c(YELLOW, fmtDuration(durationMs))}  tokens: ${fmtTokens(inputTokens, outputTokens)}`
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

export function renderToolCall(event: ToolCallEvent, full: boolean): string {
  const { toolName, input, output, durationMs, error } = event.payload;
  const lines: string[] = [];
  const statusIcon = error ? c(BRIGHT_RED, "✗") : c(BRIGHT_GREEN, "✓");
  lines.push(
    `${c(MAGENTA, "⚙ TOOL")} ${bold(toolName)}  ${c(YELLOW, fmtDuration(durationMs))}  ${statusIcon}`
  );
  lines.push(indent(`${dim("input:")} ${renderJSON(input, full)}`, 2));
  if (error) {
    lines.push(indent(`${c(BRIGHT_RED, "error:")} ${c(RED, error)}`, 2));
  } else {
    lines.push(indent(`${dim("output:")} ${renderJSON(output, full)}`, 2));
  }
  return lines.join("\n");
}

export function renderReasoning(event: ReasoningEvent, full: boolean): string {
  const { text } = event.payload;
  return `${c(DIM, "◎ think")} ${c(DIM, truncate(text, full))}`;
}

export function renderStepStart(event: StepStartEvent): string {
  const label = event.payload.label;
  const bar = "─".repeat(Math.min(60, process.stdout.columns ?? 80) - label.length - 10);
  return `\n${c(BLUE, `┌─ STEP: ${BOLD}${label}${R}${BLUE} ${bar}─`)}${R}`;
}

export function renderStepEnd(event: StepEndEvent): string {
  const { label, durationMs } = event.payload;
  return `${c(BLUE, `└─ end ${label}`)} ${c(YELLOW, fmtDuration(durationMs))}\n`;
}

export function renderTimestamp(ts: string): string {
  return dim(new Date(ts).toLocaleTimeString());
}

export function renderEvent(event: TraceEvent, full: boolean): string {
  const ts = renderTimestamp(event.timestamp);
  let body: string;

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

export interface Summary {
  totalInputTokens: number;
  totalOutputTokens: number;
  totalDurationMs: number;
  toolCallCount: number;
  llmCallCount: number;
  errorCount: number;
  sessionIds: Set<string>;
}

export function buildSummary(events: TraceEvent[]): Summary {
  const summary: Summary = {
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalDurationMs: 0,
    toolCallCount: 0,
    llmCallCount: 0,
    errorCount: 0,
    sessionIds: new Set(),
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

export function renderSummary(summary: Summary): string {
  const divider = c(DIM, "═".repeat(Math.min(60, process.stdout.columns ?? 80)));
  const lines: string[] = [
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
    divider,
  ];
  return lines.join("\n");
}
