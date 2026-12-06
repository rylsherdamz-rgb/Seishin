import { notTextChatReason } from "@/services/gguf-check";

describe("on-device GGUF check", () => {
  it.each([
    ["Qwen2.5-1.5B-Instruct-Q4_K_M.gguf", { "general.architecture": "qwen2" }],
    ["gemma-3-1b-it-Q4_K_M.gguf", { "general.architecture": "gemma3" }],
    ["Llama-3.2-3B-Instruct-Q4_K_M.gguf", {}],
    ["Phi-4-mini-instruct-Q4_K_M.gguf", { "general.architecture": "phi3", "general.type": "model" }],
  ])("accepts the text chat model %s", (name, info) => {
    expect(notTextChatReason(name, info)).toBeNull();
  });

  it.each([
    ["nomic-embed-text-v1.5.Q4_K_M.gguf", { "general.architecture": "nomic-bert" }, /embedding|nomic-bert/],
    ["model.gguf", { "general.architecture": "bert" }, /bert/],
    ["Qwen3-Embedding-0.6B-Q8_0.gguf", { "general.architecture": "qwen3", "qwen3.pooling_type": 3 }, /embedding/],
    ["mmproj-gemma-3-4b-f16.gguf", { "general.architecture": "clip", "general.type": "mmproj" }, /vision projector/],
    ["bge-reranker-v2-m3-Q4_K_M.gguf", {}, /embedding|reranker/],
    ["OuteTTS-0.3-500M-Q4_K_M.gguf", { "general.architecture": "llama" }, /text-to-speech/],
    ["whisper-small.gguf", {}, /speech-to-text/],
    ["my-style-lora.gguf", { "general.type": "adapter" }, /LoRA/],
    ["model.bin", {}, /\.gguf/],
  ])("rejects %s", (name, info, why) => {
    expect(notTextChatReason(name, info)).toMatch(why);
  });
});
