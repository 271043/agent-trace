#!/usr/bin/env node
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import type { EventType, TraceEvent, ViewOptions } from "../types.js";
import {
  buildSummary,
  renderEvent,
  renderSummary,
} from "./render.js";

function parseArgs(args: string[]): { file: string; options: ViewOptions } {
  const positional: string[] = [];
  const options: ViewOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--full") {
      options.full = true;
    } else if (arg === "--filter" && args[i + 1] !== undefined) {
      const val = args[++i];
      if (val !== undefined) options.filter = val as EventType;
    } else if (arg === "--session" && args[i + 1] !== undefined) {
      const val = args[++i];
      if (val !== undefined) options.session = val;
    } else if (arg !== undefined && !arg.startsWith("--")) {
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

async function readEvents(file: string): Promise<TraceEvent[]> {
  const events: TraceEvent[] = [];
  const rl = createInterface({
    input: createReadStream(file, "utf8"),
    crlfDelay: Infinity,
  });

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const event = JSON.parse(trimmed) as TraceEvent;
      events.push(event);
    } catch {
      // skip malformed lines
    }
  }

  return events;
}

function filterEvents(events: TraceEvent[], options: ViewOptions): TraceEvent[] {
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

  let allEvents: TraceEvent[];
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

  // Summary uses all events (unfiltered by type) but respects session filter
  const summaryEvents = options.session
    ? allEvents.filter((e) => e.sessionId === options.session)
    : allEvents;
  console.log(renderSummary(buildSummary(summaryEvents)));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
