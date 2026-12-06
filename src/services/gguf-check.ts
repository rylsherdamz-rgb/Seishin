/**
 * The on-device agent needs a text-in/text-out chat model (an LLM or SLM).
 * GGUF files also carry embedding/reranker models, vision projectors,
 * LoRA adapters and speech models; those load but can't chat. This decides
 * from the file name and the GGUF metadata (`loadLlamaModelInfo`).
 */

/** Encoder-only / non-generative architectures (llama.cpp `general.architecture`). */
const NON_CHAT_ARCH = new Set([
  "bert", "nomic-bert", "nomic-bert-moe", "jina-bert-v2", "jina-bert-v3", "neo-bert", "modern-bert",
  "t5encoder", "gemma-embedding", "clip", "wavtokenizer-dec", "whisper", "dream", "llada",
]);

/** File-name hints for files that aren't chat models (checked before loading). */
const NON_CHAT_NAME: [RegExp, string][] = [
  [/mmproj|projector|clip/, "a vision projector (mmproj) — it only works next to its main model"],
  [/embed|e5-|bge-|gte-|minilm|nomic-embed|arctic-embed/, "an embedding model"],
  [/rerank/, "a reranker model"],
  [/whisper|parakeet|canary|\basr\b/, "a speech-to-text model"],
  [/tts|outetts|orpheus|kokoro|parler|snac|wavtokenizer|vocoder/, "a text-to-speech model"],
  [/lora|adapter/, "a LoRA adapter, not a full model"],
];

export function notTextChatReason(fileName: string, info: Record<string, unknown> = {}): string | null {
  const name = fileName.toLowerCase();
  if (!name.endsWith(".gguf")) return "Pick a .gguf model file.";

  const arch = String(info["general.architecture"] ?? "").toLowerCase();
  const type = String(info["general.type"] ?? "").toLowerCase();
  const pooling = info[`${arch}.pooling_type`];

  const what = (() => {
    if (type === "mmproj" || type === "adapter") return type === "mmproj" ? NON_CHAT_NAME[0][1] : NON_CHAT_NAME[5][1];
    if (NON_CHAT_ARCH.has(arch)) return `a ${arch} model, which can't generate chat replies`;
    // Decoder models exported for embeddings declare a pooling type.
    if (pooling != null && Number(pooling) > 0) return "an embedding model";
    for (const [re, label] of NON_CHAT_NAME) if (re.test(name)) return label;
    return null;
  })();

  return what ? `This file is ${what}. The agent needs a text chat model (LLM/SLM) such as Qwen, Llama, Gemma or Phi.` : null;
}
