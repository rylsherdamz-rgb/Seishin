jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));

import { autoPickModels, categorizeModel, isTextChatModel, textChatModels } from "@/services/nim-models";

describe("NIM model catalog", () => {
  const catalog = [
    "meta/llama-3.1-70b-instruct",
    "meta/llama-3.1-8b-instruct",
    "meta/llama-3.2-1b-instruct",
    "qwen/qwen2.5-0.5b-instruct",
    "mistralai/mixtral-8x22b-instruct-v0.1",
    "nvidia/nv-embedqa-e5-v5",
    "nvidia/llama-3.2-nv-rerankqa-1b-v2",
    "nvidia/parakeet-ctc-1.1b-asr",
    "nvidia/magpie-tts-multilingual",
    "openai/whisper-large-v3",
    "stabilityai/stable-diffusion-xl",
    "meta/llama-3.2-11b-vision-instruct",
    "meta/llama-guard-4-12b",
    "nvidia/llama-3.1-nemoguard-8b-content-safety",
    "nvidia/nemotron-4-340b-reward",
    "meta/esm2-650m",
    "nvidia/nv-clip",
  ];

  it("keeps only text-in/text-out chat models", () => {
    expect(textChatModels(catalog)).toEqual([
      "qwen/qwen2.5-0.5b-instruct",
      "meta/llama-3.2-1b-instruct",
      "meta/llama-3.1-8b-instruct",
      "meta/llama-3.1-70b-instruct",
      "mistralai/mixtral-8x22b-instruct-v0.1",
    ]);
    expect(isTextChatModel("openai/whisper-large-v3")).toBe(false);
  });

  it("reads the size, not the version number", () => {
    expect(categorizeModel("meta/llama-3.1-8b-instruct").paramB).toBe(8);
    expect(categorizeModel("meta/llama-3.1-8b-instruct").tier).toBe("balanced");
    expect(categorizeModel("qwen/qwen2.5-0.5b-instruct").paramB).toBe(0.5);
    expect(categorizeModel("meta/llama-3.1-405b-instruct").tier).toBe("smart");
    expect(categorizeModel("mistralai/mixtral-8x22b-instruct-v0.1").paramB).toBe(176);
    expect(categorizeModel("some/model-without-size").tier).toBe("unknown");
  });

  it("never recommends a speech or embedding model", () => {
    const r = autoPickModels(catalog);
    expect(r.models.every(isTextChatModel)).toBe(true);
    expect(r.recommended).toBe("qwen/qwen2.5-0.5b-instruct");
    expect(r.largeModel).toBe("mistralai/mixtral-8x22b-instruct-v0.1");
  });
});
