import { describe, it, expect } from "vitest";
import {
  renderLLMCall,
  renderToolCall,
  renderReasoning,
  renderStepStart,
  renderStepEnd,
  buildSummary,
} from "../src/cli/render.js";
import type {
  LLMCallEvent,
  ReasoningEvent,
  StepEndEvent,
  StepStartEvent,
  ToolCallEvent,
  TraceEvent,
} from "../src/types.js";

function stripAnsi(str: string): string {
  // eslint-disable-next-line no-control-regex
  return str.replace(/\x1b\[[0-9;]*m/g, "");
}

const BASE = { id: "1", timestamp: "2024-01-01T00:00:00.000Z", sessionId: "s1" };

const llmEvent: LLMCallEvent = {
  ...BASE,
  type: "llm_call",
  payload: {
    prompt: "What is 2+2?",
    response: "4",
    model: "claude-sonnet-4-6",
    inputTokens: 10,
    outputTokens: 3,
    durationMs: 250,
  },
};

const toolEvent: ToolCallEvent = {
  ...BASE,
  type: "tool_call",
  payload: {
    toolName: "bash",
    input: { cmd: "ls" },
    output: ["file.txt"],
    durationMs: 80,
  },
};

const toolErrorEvent: ToolCallEvent = {
  ...BASE,
  type: "tool_call",
  payload: {
    toolName: "bash",
    input: { cmd: "rm -rf /" },
    output: null,
    durationMs: 5,
    error: "EPERM",
  },
};

const reasoningEvent: ReasoningEvent = {
  ...BASE,
  type: "reasoning",
  payload: { text: "I should list files first" },
};

const stepStartEvent: StepStartEvent = {
  ...BASE,
  type: "step_start",
  payload: { label: "analyze" },
};

const stepEndEvent: StepEndEvent = {
  ...BASE,
  type: "step_end",
  payload: { label: "analyze", durationMs: 1234 },
};

describe("renderLLMCall", () => {
  it("contains model name", () => {
    expect(stripAnsi(renderLLMCall(llmEvent, false))).toContain("claude-sonnet-4-6");
  });
  it("contains token counts", () => {
    const out = stripAnsi(renderLLMCall(llmEvent, false));
    expect(out).toContain("10");
    expect(out).toContain("3");
  });
  it("truncates prompt when full=false and prompt is long", () => {
    const longPrompt = "a".repeat(200);
    const e: LLMCallEvent = {
      ...llmEvent,
      payload: { ...llmEvent.payload, prompt: longPrompt },
    };
    const out = stripAnsi(renderLLMCall(e, false));
    expect(out).not.toContain(longPrompt);
    expect(out).toContain("…");
  });
  it("shows full prompt when full=true", () => {
    const longPrompt = "a".repeat(200);
    const e: LLMCallEvent = {
      ...llmEvent,
      payload: { ...llmEvent.payload, prompt: longPrompt },
    };
    const out = stripAnsi(renderLLMCall(e, true));
    expect(out).toContain(longPrompt);
  });
});

describe("renderToolCall", () => {
  it("shows tool name", () => {
    expect(stripAnsi(renderToolCall(toolEvent, false))).toContain("bash");
  });
  it("shows checkmark on success", () => {
    expect(stripAnsi(renderToolCall(toolEvent, false))).toContain("✓");
  });
  it("shows error marker and message on failure", () => {
    const out = stripAnsi(renderToolCall(toolErrorEvent, false));
    expect(out).toContain("✗");
    expect(out).toContain("EPERM");
  });
});

describe("renderReasoning", () => {
  it("shows reasoning text", () => {
    expect(stripAnsi(renderReasoning(reasoningEvent, false))).toContain(
      "I should list files first"
    );
  });
});

describe("renderStepStart / renderStepEnd", () => {
  it("step start contains label", () => {
    expect(stripAnsi(renderStepStart(stepStartEvent))).toContain("analyze");
  });
  it("step end contains label and duration", () => {
    const out = stripAnsi(renderStepEnd(stepEndEvent));
    expect(out).toContain("analyze");
    expect(out).toContain("1.23s");
  });
});

describe("buildSummary", () => {
  const events: TraceEvent[] = [
    llmEvent,
    llmEvent,
    toolEvent,
    toolErrorEvent,
    reasoningEvent,
  ];

  it("counts llm calls", () => {
    expect(buildSummary(events).llmCallCount).toBe(2);
  });
  it("counts tool calls", () => {
    expect(buildSummary(events).toolCallCount).toBe(2);
  });
  it("counts errors", () => {
    expect(buildSummary(events).errorCount).toBe(1);
  });
  it("sums input tokens", () => {
    expect(buildSummary(events).totalInputTokens).toBe(20);
  });
  it("sums output tokens", () => {
    expect(buildSummary(events).totalOutputTokens).toBe(6);
  });
  it("collects session ids", () => {
    expect([...buildSummary(events).sessionIds]).toContain("s1");
  });
});
