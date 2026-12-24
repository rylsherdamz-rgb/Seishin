import { MODEL_CATALOG, filterCatalog, formatSize, notEnoughSpace, catalogByFile, DISK_HEADROOM } from "@/services/model-catalog";
import { notTextChatReason } from "@/services/gguf-check";

describe("model catalog", () => {
  it("has unique ids and file names", () => {
    expect(new Set(MODEL_CATALOG.map((m) => m.id)).size).toBe(MODEL_CATALOG.length);
    expect(new Set(MODEL_CATALOG.map((m) => m.file)).size).toBe(MODEL_CATALOG.length);
  });

  it("only lists chat GGUFs served from Hugging Face whose URL ends in the file name", () => {
    for (const m of MODEL_CATALOG) {
      expect(notTextChatReason(m.file)).toBeNull();
      expect(m.url.startsWith("https://huggingface.co/")).toBe(true);
      expect(m.url.endsWith(`/${m.file}`)).toBe(true);
      expect(m.bytes).toBeGreaterThan(100 * 1024 ** 2);
    }
  });

  it("recommends exactly one model", () => {
    expect(MODEL_CATALOG.filter((m) => m.tags.includes("Recommended"))).toHaveLength(1);
  });

  it("looks up by file name", () => {
    expect(catalogByFile("Qwen3-1.7B-Q4_K_M.gguf")?.id).toBe("qwen3-1.7b");
    expect(catalogByFile("mine.gguf")).toBeUndefined();
  });

  it("filters by tag", () => {
    expect(filterCatalog(MODEL_CATALOG, "all")).toHaveLength(MODEL_CATALOG.length);
    for (const m of filterCatalog(MODEL_CATALOG, "fast")) expect(m.tags).toContain("Fastest");
    for (const m of filterCatalog(MODEL_CATALOG, "tools")) expect(m.tags).toContain("Tool use");
    for (const m of filterCatalog(MODEL_CATALOG, "quality")) expect(m.tags).toContain("Best quality");
  });

  it("formats sizes", () => {
    expect(formatSize(491400032)).toBe("469 MB");
    expect(formatSize(1107409472)).toBe("1.0 GB");
    expect(formatSize(0)).toBe("0 MB");
  });

  it("checks free space, counting bytes already downloaded", () => {
    const gb = 1024 ** 3;
    expect(notEnoughSpace(gb, gb + DISK_HEADROOM)).toBeNull();
    expect(notEnoughSpace(gb, gb)).toMatch(/Needs .* free/);
    expect(notEnoughSpace(gb, DISK_HEADROOM + gb / 2, gb / 2)).toBeNull();
  });
});
