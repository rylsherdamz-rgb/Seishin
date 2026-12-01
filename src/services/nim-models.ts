import { fetch as expoFetch } from "expo/fetch";
import { settingsStorage } from "@/stores/mmkv";

interface NimModelInfo {
  id: string;
  tier: "fast" | "balanced" | "smart" | "unknown";
  paramB?: number;
  family?: string;
}

/**
 * Parameter count in billions from a model id: "llama-3.1-8b-instruct" → 8,
 * "qwen2.5-0.5b" → 0.5, "mixtral-8x22b" → 176. Version numbers ("3.1") and
 * context sizes ("128k") are not mistaken for the size.
 */
function extractParamB(id: string): number | undefined {
  const lower = id.toLowerCase();
  const moe = lower.match(/(\d+)x(\d+(?:\.\d+)?)b(?![a-z])/);
  if (moe) return parseInt(moe[1], 10) * parseFloat(moe[2]);
  const m = lower.match(/(?:^|[^a-z0-9.])(\d+(?:\.\d+)?)b(?![a-z])/);
  return m ? parseFloat(m[1]) : undefined;
}

function inferTier(id: string): NimModelInfo["tier"] {
  const params = extractParamB(id);
  if (!params) return "unknown";
  if (params <= 4) return "fast";
  if (params <= 14) return "balanced";
  return "smart";
}

/**
 * Ids in a NIM catalog that are not text chat models: embeddings, rerankers,
 * speech (ASR/TTS/translation audio), image/video generation and vision-only,
 * safety classifiers, reward models and biology/chemistry models. These can't
 * answer a chat request, so they're kept out of the picker.
 */
const NON_CHAT = [
  // embeddings / retrieval
  "embed", "rerank", "retriever", "nv-clip", "nvclip", "e5-", "bge-", "arctic-embed",
  // speech & audio
  "parakeet", "canary", "whisper", "riva", "asr", "tts", "fastpitch", "hifigan", "magpie",
  "audio2face", "speech", "voice", "maxine", "studiovoice", "audio",
  // image / video / vision-only
  "stable-diffusion", "sdxl", "sd3", "flux", "cosmos", "edify", "shutterstock", "getty",
  "vila", "neva", "deplot", "kosmos", "fuyu", "paligemma", "grounding-dino", "ocdrnet",
  "nemoretriever-ocr", "nemoretriever-parse", "ocr", "segment", "detection", "trellis",
  "-vision", "vision-", "visual", "image", "video", "clip",
  // safety / reward / classifiers
  "guard", "safety", "shield", "reward", "-rm", "classifier", "topic-control", "jailbreak", "pii",
  // science
  "esm", "alphafold", "openfold", "molmim", "genmol", "diffdock", "rfdiffusion", "proteinmpnn",
  "evo2", "boltz", "msa-search", "fourcastnet", "corrdiff", "usdcode", "usdsearch",
];

/** True for models that take text in and give text out (LLMs/SLMs for chat). */
export function isTextChatModel(id: string): boolean {
  const lower = id.toLowerCase();
  return !NON_CHAT.some((k) => lower.includes(k));
}

/** Text chat models only, smallest (fastest) first, unsized ones last. */
export function textChatModels(ids: string[]): string[] {
  const size = (id: string) => extractParamB(id) ?? Number.POSITIVE_INFINITY;
  return ids.filter(isTextChatModel).sort((a, b) => size(a) - size(b) || a.localeCompare(b));
}

export function categorizeModel(id: string): NimModelInfo {
  return {
    id,
    tier: inferTier(id),
    paramB: extractParamB(id),
    family: id.split("/")[0] || "unknown",
  };
}

export function getTierLabel(tier: NimModelInfo["tier"]): string {
  switch (tier) {
    case "fast": return "Fast";
    case "balanced": return "Balanced";
    case "smart": return "Smart";
    default: return "Unknown";
  }
}

export function getTierColor(tier: NimModelInfo["tier"]): string {
  switch (tier) {
    case "fast": return "#22c55e";
    case "balanced": return "#f59e0b";
    case "smart": return "#ef4444";
    default: return "#999";
  }
}

function isSmallModelForTools(id: string): boolean {
  const info = categorizeModel(id);
  return info.tier === "fast" || info.tier === "balanced";
}

export function detectQueryComplexity(query: string): "tool" | "thinking" {
  const thinkingIndicators = [
    "analyze", "explain", "why", "how", "compare", "contrast",
    "summarize", "research", "investigate", "reason", "think",
    "plan", "strategy", "what if", "should i", "pros and cons",
    "evaluate", "assess", "review", "synthesize", "elaborate",
    "break down", "walk me through", "tell me about",
    "design", "architect", "brainstorm", "creative",
  ];
  const lower = query.toLowerCase();
  const matches = thinkingIndicators.filter((w) => lower.includes(w)).length;
  const wordCount = query.split(/\s+/).length;
  return matches >= 2 || wordCount > 30 ? "thinking" : "tool";
}

export function pickModelForTask(
  query: string,
  primaryModel: string,
  largeModel: string | null,
): string {
  const complexity = detectQueryComplexity(query);
  if (complexity === "thinking" && largeModel && largeModel !== primaryModel) {
    return largeModel;
  }
  return primaryModel;
}

interface AutoModelResult {
  models: string[];
  recommended: string;
  largeModel: string | null;
}

export function autoPickModels(allModels: string[]): AutoModelResult {
  const availableModels = textChatModels(allModels);
  const categorized = availableModels.map(categorizeModel);
  const fastModels = categorized.filter((m) => m.tier === "fast");
  const balancedModels = categorized.filter((m) => m.tier === "balanced");
  const smartModels = categorized.filter((m) => m.tier === "smart");

  const recommended = fastModels[0]?.id
    || balancedModels[0]?.id
    || smartModels[0]?.id
    || availableModels[0]
    || "meta/llama-3.2-1b-instruct";

  const largeModel = smartModels[smartModels.length - 1]?.id
    || balancedModels[balancedModels.length - 1]?.id
    || null;

  return {
    models: availableModels,
    recommended,
    largeModel: largeModel !== recommended ? largeModel : null,
  };
}

export async function fetchNimModels(
  endpoint: string,
  apiKey: string,
): Promise<AutoModelResult> {
  const modelIds = await fetchAllNimModels(endpoint, apiKey);
  return autoPickModels(modelIds);
}

interface RawModelEntry {
  id?: string;
  model?: string;
}

/**
 * Fetch the full model catalog from an OpenAI-compatible NIM endpoint.
 *
 * The /v1/models response is paginated (and can contain duplicate ids), so a
 * plain single request can silently return only a subset of models. This
 * requests a large page size, follows the pagination markers the server
 * reports (page number or cursor), and dedupes by id.
 */
export async function fetchAllNimModels(
  endpoint: string,
  apiKey: string,
): Promise<string[]> {
  const baseUrl = endpoint.trim().replace(/\/+$/, "");
  const headers: Record<string, string> = {};
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const seen = new Set<string>();
  const ids: string[] = [];
  let page: number | undefined;
  let cursor: string | undefined;

  for (let attempt = 0; attempt < 20; attempt++) {
    const query = new URLSearchParams({ limit: "500" });
    if (cursor) query.set("after", cursor);
    else if (page) query.set("page", String(page));

    const res = await expoFetch(`${baseUrl}/models?${query.toString()}`, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const data = await res.json() as Record<string, unknown>;
    const entries = (data.data || data.models || []) as RawModelEntry[];
    for (const m of entries) {
      const id = m.id || m.model;
      if (id && !seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
    }

    const hasMore = data.has_more === true;
    const nextPage = typeof data.next_page === "number" ? data.next_page : undefined;
    const nextCursor = typeof data.next_cursor === "string" ? data.next_cursor
      : typeof data.next === "string" ? data.next : undefined;

    if (!hasMore || (!nextPage && !nextCursor)) break;
    if (nextPage) page = nextPage;
    else cursor = nextCursor;
  }

  return ids;
}

export function cachedNimModels(): string[] {
  const raw = settingsStorage.getString("nimCachedModels");
  return raw ? textChatModels(JSON.parse(raw) as string[]) : [];
}

export function cacheNimModels(models: string[]): void {
  settingsStorage.set("nimCachedModels", JSON.stringify(models));
}
