type EventType = "llm_call" | "tool_call" | "reasoning" | "step_start" | "step_end";
interface BaseEvent {
    id: string;
    timestamp: string;
    sessionId: string;
    type: EventType;
}
interface LLMCallPayload {
    prompt: string;
    response: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
}
interface ToolCallPayload {
    toolName: string;
    input: unknown;
    output: unknown;
    durationMs: number;
    error?: string;
}
interface ReasoningPayload {
    text: string;
}
interface StepStartPayload {
    label: string;
}
interface StepEndPayload {
    label: string;
    durationMs: number;
}
interface LLMCallEvent extends BaseEvent {
    type: "llm_call";
    payload: LLMCallPayload;
}
interface ToolCallEvent extends BaseEvent {
    type: "tool_call";
    payload: ToolCallPayload;
}
interface ReasoningEvent extends BaseEvent {
    type: "reasoning";
    payload: ReasoningPayload;
}
interface StepStartEvent extends BaseEvent {
    type: "step_start";
    payload: StepStartPayload;
}
interface StepEndEvent extends BaseEvent {
    type: "step_end";
    payload: StepEndPayload;
}
type TraceEvent = LLMCallEvent | ToolCallEvent | ReasoningEvent | StepStartEvent | StepEndEvent;
interface AgentTracerOptions {
    outputFile: string;
    sessionId?: string;
}
interface LogLLMCallOptions {
    prompt: string;
    response: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    durationMs: number;
}
interface LogToolCallOptions {
    toolName: string;
    input: unknown;
    output: unknown;
    durationMs: number;
    error?: string;
}
interface LogReasoningOptions {
    text: string;
}
interface ViewOptions {
    full?: boolean;
    filter?: EventType;
    session?: string;
}

declare class AgentTracer {
    private readonly outputFile;
    private readonly sessionId;
    private currentStep;
    constructor(options: AgentTracerOptions);
    getSessionId(): string;
    logLLMCall(options: LogLLMCallOptions): void;
    logToolCall(options: LogToolCallOptions): void;
    logReasoning(options: LogReasoningOptions): void;
    startStep(label: string): void;
    endStep(): void;
    private write;
}

export { AgentTracer, type AgentTracerOptions, type EventType, type LLMCallEvent, type LLMCallPayload, type LogLLMCallOptions, type LogReasoningOptions, type LogToolCallOptions, type ReasoningEvent, type ReasoningPayload, type StepEndEvent, type StepEndPayload, type StepStartEvent, type StepStartPayload, type ToolCallEvent, type ToolCallPayload, type TraceEvent, type ViewOptions };
