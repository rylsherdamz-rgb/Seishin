/**
 * Curated on-device chat models for the model gallery. Every entry is a
 * Q4_K_M GGUF on Hugging Face that llama.rn runs and that passes
 * `notTextChatReason`. Sizes are the exact file sizes (bytes) so progress and
 * the free-space check are right before the first byte arrives.
 */

export type ModelTag = "Recommended" | "Fastest" | "Tool use" | "Best quality" | "Multilingual";

export interface CatalogModel {
  id: string;
  name: string;
  family: string;
  /** Parameters, for display ("1.7B"). */
  params: string;
  /** File name on disk; unique across the catalog. */
  file: string;
  url: string;
  bytes: number;
  /** Rough RAM the phone needs to run it comfortably at n_ctx 4096. */
  ramGb: number;
  blurb: string;
  tags: ModelTag[];
}

const HF = "https://huggingface.co";

export const MODEL_CATALOG: CatalogModel[] = [
  {
    id: "qwen3-1.7b",
    name: "Qwen3 1.7B",
    family: "Qwen",
    params: "1.7B",
    file: "Qwen3-1.7B-Q4_K_M.gguf",
    url: `${HF}/unsloth/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q4_K_M.gguf`,
    bytes: 1107409472,
    ramGb: 3,
    blurb: "Best all-rounder for phones. Reliable at adding events, tasks and notes.",
    tags: ["Recommended", "Tool use", "Multilingual"],
  },
  {
    id: "qwen2.5-0.5b",
    name: "Qwen2.5 0.5B",
    family: "Qwen",
    params: "0.5B",
    file: "qwen2.5-0.5b-instruct-q4_k_m.gguf",
    url: `${HF}/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/qwen2.5-0.5b-instruct-q4_k_m.gguf`,
    bytes: 491400032,
    ramGb: 2,
    blurb: "Tiny and quick. Good for short answers on older or low-memory phones.",
    tags: ["Fastest"],
  },
  {
    id: "gemma-3-1b",
    name: "Gemma 3 1B",
    family: "Gemma",
    params: "1B",
    file: "gemma-3-1b-it-Q4_K_M.gguf",
    url: `${HF}/unsloth/gemma-3-1b-it-GGUF/resolve/main/gemma-3-1b-it-Q4_K_M.gguf`,
    bytes: 806058272,
    ramGb: 2,
    blurb: "Small, fast Google model with natural writing.",
    tags: ["Fastest", "Multilingual"],
  },
  {
    id: "llama-3.2-1b",
    name: "Llama 3.2 1B",
    family: "Llama",
    params: "1B",
    file: "Llama-3.2-1B-Instruct-Q4_K_M.gguf",
    url: `${HF}/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf`,
    bytes: 807694464,
    ramGb: 2,
    blurb: "Meta's small model. Quick summaries and simple questions.",
    tags: ["Fastest"],
  },
  {
    id: "qwen2.5-1.5b",
    name: "Qwen2.5 1.5B",
    family: "Qwen",
    params: "1.5B",
    file: "qwen2.5-1.5b-instruct-q4_k_m.gguf",
    url: `${HF}/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf`,
    bytes: 1117320736,
    ramGb: 3,
    blurb: "Steady tool caller without the thinking step. A good fallback to Qwen3.",
    tags: ["Tool use"],
  },
  {
    id: "smollm2-1.7b",
    name: "SmolLM2 1.7B",
    family: "SmolLM",
    params: "1.7B",
    file: "smollm2-1.7b-instruct-q4_k_m.gguf",
    url: `${HF}/HuggingFaceTB/SmolLM2-1.7B-Instruct-GGUF/resolve/main/smollm2-1.7b-instruct-q4_k_m.gguf`,
    bytes: 1055609536,
    ramGb: 3,
    blurb: "Open, compact English model from Hugging Face.",
    tags: [],
  },
  {
    id: "gemma-2-2b",
    name: "Gemma 2 2B",
    family: "Gemma",
    params: "2B",
    file: "gemma-2-2b-it-Q4_K_M.gguf",
    url: `${HF}/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf`,
    bytes: 1708582752,
    ramGb: 4,
    blurb: "Clear, well-written answers. Slower on mid-range phones.",
    tags: ["Multilingual"],
  },
  {
    id: "llama-3.2-3b",
    name: "Llama 3.2 3B",
    family: "Llama",
    params: "3B",
    file: "Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    url: `${HF}/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf`,
    bytes: 2019377696,
    ramGb: 6,
    blurb: "Smarter answers for phones with 6 GB of RAM or more.",
    tags: ["Best quality", "Tool use"],
  },
  {
    id: "qwen2.5-3b",
    name: "Qwen2.5 3B",
    family: "Qwen",
    params: "3B",
    file: "qwen2.5-3b-instruct-q4_k_m.gguf",
    url: `${HF}/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf`,
    bytes: 2104932768,
    ramGb: 6,
    blurb: "Strong planner for multi-step requests on high-end phones.",
    tags: ["Best quality", "Tool use"],
  },
  {
    id: "qwen3-4b",
    name: "Qwen3 4B",
    family: "Qwen",
    params: "4B",
    file: "Qwen3-4B-Q4_K_M.gguf",
    url: `${HF}/unsloth/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf`,
    bytes: 2497281312,
    ramGb: 8,
    blurb: "The most capable model here. Flagship phones with 8 GB of RAM or more.",
    tags: ["Best quality", "Tool use", "Multilingual"],
  },
];

export function catalogByFile(file: string): CatalogModel | undefined {
  return MODEL_CATALOG.find((m) => m.file === file);
}

export function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return "0 MB";
  const gb = bytes / 1024 ** 3;
  if (gb >= 1) return `${gb.toFixed(gb >= 10 ? 0 : 1)} GB`;
  return `${Math.max(1, Math.round(bytes / 1024 ** 2))} MB`;
}

/** Room to leave free on the phone after a download (the OS and the app need it). */
export const DISK_HEADROOM = 300 * 1024 ** 2;

/** Why a download can't start for lack of space, or null if it fits. */
export function notEnoughSpace(bytes: number, freeBytes: number, alreadyWritten = 0): string | null {
  const need = bytes - alreadyWritten + DISK_HEADROOM;
  if (freeBytes >= need) return null;
  return `Needs ${formatSize(need)} free; this phone has ${formatSize(freeBytes)}. Delete a model or free up space.`;
}

export type CatalogFilter = "all" | "fast" | "tools" | "quality";

export function filterCatalog(list: CatalogModel[], filter: CatalogFilter): CatalogModel[] {
  switch (filter) {
    case "fast": return list.filter((m) => m.tags.includes("Fastest"));
    case "tools": return list.filter((m) => m.tags.includes("Tool use"));
    case "quality": return list.filter((m) => m.tags.includes("Best quality"));
    default: return list;
  }
}
