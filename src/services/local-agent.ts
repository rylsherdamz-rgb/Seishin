/**
 * The on-device agent: the GGUF model loaded by llama.rn plans and calls the
 * same tools as the cloud (NVIDIA NIM) agent — add/list/edit events, tasks,
 * notes, inbox and memory — with no network at all.
 *
 * The phone model has a small context (4096 tokens), so it gets a compact
 * system prompt and the everyday tool set (LOCAL_TOOL_NAMES) rather than the
 * full cloud prompt.
 */
import { useAgentStore, type AgentMessage } from "@/stores/agent-store";
import { useSettingsStore } from "@/stores/settings-store";
import { uid } from "@/utils/id";
import { createLogger } from "@/utils/logger";
import { chatWithTools, generationAborted, isLocalImageUri, isVisionReady, type LocalChatMessage } from "./local-llama";
import { retrieveRelevantContext, retrieveRelevantMemory } from "./retriever";
import { getGraphSummary } from "./agent-memory";
import { buildConversation, createDefaultTools, executeToolCalls, LOCAL_TOOL_NAMES } from "./agent-engine";

const log = createLogger("local-agent");

/** Model → tools → model rounds per request (RULES: agent loop ≤ 10). */
export const MAX_LOCAL_STEPS = 4;
const HISTORY = 8;
const CONTEXT_CHARS = 1500;

export function localModelName(): string {
  const path = useSettingsStore.getState().modelPath;
  return path ? (path.split("/").pop() ?? "").replace(/\.gguf$/i, "") : "on-device model";
}

/**
 * Fixed system prompt. Nothing in it changes between requests, so llama.rn keeps
 * it — and the ~2k-token tool block the chat template appends — in its KV cache
 * and only processes the new turns. Anything that changes (the time, retrieved
 * memory) goes in `turnHeader` on the latest user message instead.
 * Must match STATIC_SYSTEM in training/generate_dataset.py.
 */
export const LOCAL_SYSTEM_PROMPT = `You are Seishin, an assistant running fully on the user's phone, offline.
Use the tools to add, read, change or delete the user's events, tasks and notes, and to remember facts about them.
- The latest user message starts with today's date and time in brackets, and sometimes what you know about the user.
- When the user asks for an action, call the tool right away. Never ask permission.
- "task", "todo", "homework", "deadline" → add_todo. "meeting", "event", "at <time>" → add_event. "note", "write down" → add_note.
- Resolve "tomorrow", "next Friday" etc. from today's date.
- After tools run, reply in one or two short sentences. If no tool fits, just answer.`;

/** "[Today is Sunday, December 20, 2026, 09:14 AM]" + optional memory. Must match turn_header() in training/. */
export function turnHeader(now: Date, known: string): string {
  const date = now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
  const memory = known.trim() ? `\n[What you know]\n${known.trim().slice(0, CONTEXT_CHARS)}` : "";
  return `[Today is ${date}, ${time}]${memory}\n\n`;
}

/** The tools offered to the phone model — identical on every call so the prompt prefix stays cached. */
function localToolParams() {
  return createDefaultTools().toParams().filter((t) => t.type === "function" && LOCAL_TOOL_NAMES.includes(t.function.name));
}

/**
 * Process the system prompt + tool block once right after the model loads, so
 * even the first request only has to read the user's message. Best-effort.
 */
export async function warmLocalAgent(): Promise<void> {
  try {
    await chatWithTools([{ role: "system", content: LOCAL_SYSTEM_PROMPT }], localToolParams(), undefined, { maxTokens: 1 });
  } catch (e) {
    log.debug("warm-up skipped", e);
  }
}

/** Cloud-format history → the on-device chat format. */
export function toLocalMessages(history: AgentMessage[]): LocalChatMessage[] {
  return buildConversation(history).map((m) => {
    const out: LocalChatMessage = {
      role: m.role as LocalChatMessage["role"],
      content: typeof m.content === "string" ? m.content : "",
    };
    if (m.role === "assistant" && m.tool_calls?.length) {
      out.tool_calls = m.tool_calls.flatMap((c) =>
        c.type === "function" ? [{ id: c.id, type: "function" as const, function: { name: c.function.name, arguments: c.function.arguments } }] : [],
      );
    }
    if (m.role === "tool") out.tool_call_id = m.tool_call_id;
    return out;
  });
}

/**
 * Images the model can see this turn: only with a vision projector loaded, only
 * local files, at most two (each costs up to ~256 of the 4096-token context).
 */
export function visibleImages(imageUris: string[] | undefined): string[] {
  if (!imageUris?.length || !isVisionReady()) return [];
  return imageUris.filter(isLocalImageUri).slice(0, 2);
}

function buildLocalConversation(userInput: string, extractedContext?: string, imageUris?: string[]): LocalChatMessage[] {
  const known = [retrieveRelevantContext(userInput), retrieveRelevantMemory(userInput), getGraphSummary()]
    .filter(Boolean)
    .join("\n\n");
  const history = toLocalMessages(useAgentStore.getState().messages.slice(-HISTORY));
  // The cut may land mid tool-exchange; chat templates reject a tool result
  // without its call, so start the history at a user turn.
  while (history.length && history[0].role !== "user") history.shift();
  const images = visibleImages(imageUris);
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role !== "user") continue;
    const body = extractedContext ? `${history[i].content}\n\n[Attached content]\n${extractedContext}`.trim() : String(history[i].content);
    const text = turnHeader(new Date(), known) + body;
    // Image first, then text — the order the vision fine-tune (training/) learned.
    history[i] = {
      role: "user",
      content: images.length
        ? [...images.map((url) => ({ type: "image_url" as const, image_url: { url } })), { type: "text" as const, text }]
        : text,
    };
    break;
  }
  return [{ role: "system", content: LOCAL_SYSTEM_PROMPT }, ...history];
}

/**
 * One user request on the on-device model. Streams each reply into the chat,
 * runs any tool calls, and feeds results back until the model answers in
 * plain text (or the step limit is reached). Returns the final reply.
 * With a vision projector loaded, attached images go to the model as well as
 * their OCR text.
 */
export async function runLocalAgent(userInput: string, extractedContext?: string, imageUris?: string[]): Promise<string> {
  const store = useAgentStore.getState();
  const model = localModelName();
  const toolParams = localToolParams();
  const conversation = buildLocalConversation(userInput, extractedContext, imageUris);

  for (let step = 0; step < MAX_LOCAL_STEPS; step++) {
    const msgId = uid("local");
    store.addMessage({ id: msgId, role: "assistant", content: "", timestamp: new Date().toISOString(), provider: "local", model });
    const lastStep = step === MAX_LOCAL_STEPS - 1;
    let content: string;
    let toolCalls: Awaited<ReturnType<typeof chatWithTools>>["toolCalls"];
    try {
      ({ content, toolCalls } = await chatWithTools(conversation, toolParams, (text) => store.updateAssistantMessage(msgId, text)));
    } catch (e) {
      // Reuse this step's bubble for the error instead of leaving it empty.
      const reply = `Error: ${e instanceof Error ? e.message : "the on-device model failed"}`;
      log.warn("local step failed", e);
      store.updateAssistantMessage(msgId, reply);
      return reply;
    }

    // Stopped by the user: keep what was written, run nothing.
    if (generationAborted()) return content;

    // Tools stay offered on every step (a different tool list would change the
    // prompt prefix and miss the cache); on the last step any calls are dropped.
    if (toolCalls.length === 0 || lastStep) {
      const reply = content || (toolCalls.length ? "That needed more steps than I can take at once — try asking in smaller parts." : "Done.");
      store.updateAssistantMessage(msgId, reply);
      return reply;
    }

    log.debug(`step ${step}: ${toolCalls.map((c) => c.name).join(", ")}`);
    store.updateAssistantMessage(msgId, content, toolCalls);
    const results = await executeToolCalls(toolCalls);
    // Stop pressed while the tools ran: don't start another model round.
    if (generationAborted()) return content;
    conversation.push(
      { role: "assistant", content, tool_calls: toolCalls.map((c) => ({ id: c.id, type: "function" as const, function: { name: c.name, arguments: c.arguments } })) },
      ...toolCalls.map((c, i) => ({ role: "tool" as const, content: results[i] ?? "", tool_call_id: c.id })),
    );
  }
  return "Done.";
}
