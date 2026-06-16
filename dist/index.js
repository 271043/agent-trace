// src/tracer.ts
import { appendFileSync } from "fs";
import { randomUUID } from "crypto";
var AgentTracer = class {
  outputFile;
  sessionId;
  currentStep = null;
  constructor(options) {
    this.outputFile = options.outputFile;
    this.sessionId = options.sessionId ?? randomUUID();
  }
  getSessionId() {
    return this.sessionId;
  }
  logLLMCall(options) {
    this.write({
      id: randomUUID(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      sessionId: this.sessionId,
      type: "llm_call",
      payload: { ...options }
    });
  }
  logToolCall(options) {
    this.write({
      id: randomUUID(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      sessionId: this.sessionId,
      type: "tool_call",
      payload: { ...options }
    });
  }
  logReasoning(options) {
    this.write({
      id: randomUUID(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      sessionId: this.sessionId,
      type: "reasoning",
      payload: { text: options.text }
    });
  }
  startStep(label) {
    this.currentStep = { label, startedAt: Date.now() };
    this.write({
      id: randomUUID(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      sessionId: this.sessionId,
      type: "step_start",
      payload: { label }
    });
  }
  endStep() {
    if (!this.currentStep) return;
    const { label, startedAt } = this.currentStep;
    this.currentStep = null;
    this.write({
      id: randomUUID(),
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      sessionId: this.sessionId,
      type: "step_end",
      payload: { label, durationMs: Date.now() - startedAt }
    });
  }
  write(event) {
    appendFileSync(this.outputFile, JSON.stringify(event) + "\n", "utf8");
  }
};
export {
  AgentTracer
};
//# sourceMappingURL=index.js.map