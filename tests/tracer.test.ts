import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { existsSync, readFileSync, unlinkSync } from "node:fs";
import { AgentTracer } from "../src/tracer.js";
import type { TraceEvent } from "../src/types.js";

const TEST_FILE = "./tests/test-output.jsonl";

function readEvents(): TraceEvent[] {
  return readFileSync(TEST_FILE, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as TraceEvent);
}

beforeEach(() => {
  if (existsSync(TEST_FILE)) unlinkSync(TEST_FILE);
});
afterEach(() => {
  if (existsSync(TEST_FILE)) unlinkSync(TEST_FILE);
});

describe("AgentTracer", () => {
  it("writes llm_call event with correct fields", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE, sessionId: "s1" });
    tracer.logLLMCall({
      prompt: "hello",
      response: "world",
      model: "claude-sonnet-4-6",
      inputTokens: 10,
      outputTokens: 20,
      durationMs: 500,
    });

    const events = readEvents();
    expect(events).toHaveLength(1);
    const e = events[0]!;
    expect(e.type).toBe("llm_call");
    expect(e.sessionId).toBe("s1");
    expect(e.id).toBeTruthy();
    expect(e.timestamp).toBeTruthy();
    if (e.type === "llm_call") {
      expect(e.payload.prompt).toBe("hello");
      expect(e.payload.response).toBe("world");
      expect(e.payload.model).toBe("claude-sonnet-4-6");
      expect(e.payload.inputTokens).toBe(10);
      expect(e.payload.outputTokens).toBe(20);
      expect(e.payload.durationMs).toBe(500);
    }
  });

  it("writes tool_call event including error field", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE, sessionId: "s2" });
    tracer.logToolCall({
      toolName: "readFile",
      input: { path: "/etc/passwd" },
      output: null,
      durationMs: 12,
      error: "EACCES",
    });

    const events = readEvents();
    expect(events).toHaveLength(1);
    const e = events[0]!;
    if (e.type === "tool_call") {
      expect(e.payload.toolName).toBe("readFile");
      expect(e.payload.error).toBe("EACCES");
    }
  });

  it("writes reasoning event", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE });
    tracer.logReasoning({ text: "I should search first" });

    const events = readEvents();
    expect(events[0]?.type).toBe("reasoning");
    if (events[0]?.type === "reasoning") {
      expect(events[0].payload.text).toBe("I should search first");
    }
  });

  it("writes step_start + step_end pair", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE, sessionId: "s3" });
    tracer.startStep("gather context");
    tracer.endStep();

    const events = readEvents();
    expect(events).toHaveLength(2);
    expect(events[0]?.type).toBe("step_start");
    expect(events[1]?.type).toBe("step_end");
    if (events[0]?.type === "step_start") {
      expect(events[0].payload.label).toBe("gather context");
    }
    if (events[1]?.type === "step_end") {
      expect(events[1].payload.label).toBe("gather context");
      expect(events[1].payload.durationMs).toBeGreaterThanOrEqual(0);
    }
  });

  it("uses provided sessionId for all events", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE, sessionId: "fixed-id" });
    tracer.logReasoning({ text: "a" });
    tracer.logReasoning({ text: "b" });

    const events = readEvents();
    expect(events.every((e) => e.sessionId === "fixed-id")).toBe(true);
  });

  it("auto-generates sessionId when not provided", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE });
    expect(tracer.getSessionId()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
  });

  it("each event has unique id", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE });
    tracer.logReasoning({ text: "a" });
    tracer.logReasoning({ text: "b" });
    tracer.logReasoning({ text: "c" });

    const events = readEvents();
    const ids = events.map((e) => e.id);
    expect(new Set(ids).size).toBe(3);
  });

  it("writes valid JSONL (one JSON object per line)", () => {
    const tracer = new AgentTracer({ outputFile: TEST_FILE });
    tracer.logReasoning({ text: "x" });
    tracer.logReasoning({ text: "y" });

    const lines = readFileSync(TEST_FILE, "utf8").split("\n").filter(Boolean);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(() => JSON.parse(line)).not.toThrow();
    }
  });
});
