export type EventType =
  | "llm_call"
  | "tool_call"
  | "reasoning"
  | "step_start"
  | "step_end";

export interface BaseEvent {
  id: string;
  timestamp: string;
  sessionId: string;
  type: EventType;
}

export interface LLMCallPayload {
  prompt: string;
  response: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
}

export interface ToolCallPayload {
  toolName: string;
  input: unknown;
  output: unknown;
  durationMs: number;
  error?: string;
}

export interface ReasoningPayload {
  text: string;
}

export interface StepStartPayload {
  label: string;
}

export interface StepEndPayload {
  label: string;
  durationMs: number;
}

export interface LLMCallEvent extends BaseEvent {
  type: "llm_call";
  payload: LLMCallPayload;
}

export interface ToolCallEvent extends BaseEvent {
  type: "tool_call";
  payload: ToolCallPayload;
}

export interface ReasoningEvent extends BaseEvent {
  type: "reasoning";
  payload: ReasoningPayload;
}

export interface StepStartEvent extends BaseEvent {
  type: "step_start";
  payload: StepStartPayload;
}

export interface StepEndEvent extends BaseEvent {
  type: "step_end";
  payload: StepEndPayload;
}

export type TraceEvent =
  | LLMCallEvent
  | ToolCallEvent
  | ReasoningEvent
  | StepStartEvent
  | StepEndEvent;

export interface AgentTracerOptions {
  outputFile: string;
  sessionId?: string;
}

export interface LogLLMCallOptions {
  prompt: string;
  response: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  durationMs: number;
}

export interface LogToolCallOptions {
  toolName: string;
  input: unknown;
  output: unknown;
  durationMs: number;
  error?: string;
}

export interface LogReasoningOptions {
  text: string;
}

export interface ViewOptions {
  full?: boolean;
  filter?: EventType;
  session?: string;
}
