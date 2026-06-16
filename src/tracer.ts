import { appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import type {
  AgentTracerOptions,
  LogLLMCallOptions,
  LogReasoningOptions,
  LogToolCallOptions,
  TraceEvent,
} from "./types.js";

export class AgentTracer {
  private readonly outputFile: string;
  private readonly sessionId: string;
  private currentStep: { label: string; startedAt: number } | null = null;

  constructor(options: AgentTracerOptions) {
    this.outputFile = options.outputFile;
    this.sessionId = options.sessionId ?? randomUUID();
  }

  getSessionId(): string {
    return this.sessionId;
  }

  logLLMCall(options: LogLLMCallOptions): void {
    this.write({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      type: "llm_call",
      payload: { ...options },
    });
  }

  logToolCall(options: LogToolCallOptions): void {
    this.write({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      type: "tool_call",
      payload: { ...options },
    });
  }

  logReasoning(options: LogReasoningOptions): void {
    this.write({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      type: "reasoning",
      payload: { text: options.text },
    });
  }

  startStep(label: string): void {
    this.currentStep = { label, startedAt: Date.now() };
    this.write({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      type: "step_start",
      payload: { label },
    });
  }

  endStep(): void {
    if (!this.currentStep) return;
    const { label, startedAt } = this.currentStep;
    this.currentStep = null;
    this.write({
      id: randomUUID(),
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      type: "step_end",
      payload: { label, durationMs: Date.now() - startedAt },
    });
  }

  private write(event: TraceEvent): void {
    appendFileSync(this.outputFile, JSON.stringify(event) + "\n", "utf8");
  }
}
