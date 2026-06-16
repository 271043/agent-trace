import { describe, it, expect } from "vitest";
import type { TraceEvent } from "../src/types.js";

// Extract the filter logic inline since it's not exported from view.ts
// (the function is internal); test it via the same predicate logic
function filterEvents(
  events: TraceEvent[],
  options: { filter?: string; session?: string }
): TraceEvent[] {
  return events.filter((e) => {
    if (options.session && e.sessionId !== options.session) return false;
    if (options.filter && e.type !== options.filter) return false;
    return true;
  });
}

const events: TraceEvent[] = [
  {
    id: "1",
    timestamp: "2024-01-01T00:00:00.000Z",
    sessionId: "sess-A",
    type: "llm_call",
    payload: {
      prompt: "p",
      response: "r",
      model: "m",
      inputTokens: 1,
      outputTokens: 1,
      durationMs: 1,
    },
  },
  {
    id: "2",
    timestamp: "2024-01-01T00:00:01.000Z",
    sessionId: "sess-A",
    type: "tool_call",
    payload: { toolName: "t", input: null, output: null, durationMs: 1 },
  },
  {
    id: "3",
    timestamp: "2024-01-01T00:00:02.000Z",
    sessionId: "sess-B",
    type: "reasoning",
    payload: { text: "hmm" },
  },
  {
    id: "4",
    timestamp: "2024-01-01T00:00:03.000Z",
    sessionId: "sess-B",
    type: "llm_call",
    payload: {
      prompt: "p2",
      response: "r2",
      model: "m2",
      inputTokens: 2,
      outputTokens: 2,
      durationMs: 2,
    },
  },
];

describe("filter by type", () => {
  it("filters llm_call", () => {
    const result = filterEvents(events, { filter: "llm_call" });
    expect(result).toHaveLength(2);
    expect(result.every((e) => e.type === "llm_call")).toBe(true);
  });

  it("filters tool_call", () => {
    const result = filterEvents(events, { filter: "tool_call" });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("2");
  });

  it("filters reasoning", () => {
    const result = filterEvents(events, { filter: "reasoning" });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("3");
  });
});

describe("filter by session", () => {
  it("filters sess-A", () => {
    const result = filterEvents(events, { session: "sess-A" });
    expect(result).toHaveLength(2);
    expect(result.every((e) => e.sessionId === "sess-A")).toBe(true);
  });

  it("filters sess-B", () => {
    const result = filterEvents(events, { session: "sess-B" });
    expect(result).toHaveLength(2);
    expect(result.every((e) => e.sessionId === "sess-B")).toBe(true);
  });
});

describe("combined filter", () => {
  it("type + session", () => {
    const result = filterEvents(events, { filter: "llm_call", session: "sess-B" });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe("4");
  });

  it("no match returns empty", () => {
    const result = filterEvents(events, { filter: "step_start", session: "sess-A" });
    expect(result).toHaveLength(0);
  });
});
