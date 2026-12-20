const mockFs = {
  documentDirectory: "file:///docs/",
  makeDirectoryAsync: jest.fn(async () => {}),
  deleteAsync: jest.fn(async () => {}),
  moveAsync: jest.fn(async () => {}),
  copyAsync: jest.fn(async () => {}),
};
jest.mock("expo-file-system/legacy", () => mockFs);

const load = (os: "ios" | "android") => {
  // RN resolves Platform lazily, so set it on the shared copy too (calls run after isolateModules returns).
  require("react-native").Platform.OS = os;
  let mod!: typeof import("@/services/model-files");
  jest.isolateModules(() => {
    require("react-native").Platform.OS = os; // this isolated copy of react-native only
    mod = require("@/services/model-files");
  });
  return mod;
};

afterAll(() => { require("react-native").Platform.OS = "ios"; });
beforeEach(() => Object.values(mockFs).forEach((f) => typeof f === "function" && (f as jest.Mock).mockClear()));

describe("importModelFile", () => {
  it("moves the picker's sandbox copy on iOS instead of duplicating a 1 GB file", async () => {
    const m = load("ios");
    expect(m.MODEL_PICKER_OPTIONS.copyToCacheDirectory).toBe(true);
    await expect(m.importModelFile("file:///cache/pick/model.gguf", "model.gguf")).resolves.toBe("file:///docs/Models/model.gguf");
    expect(mockFs.moveAsync).toHaveBeenCalledWith({ from: "file:///cache/pick/model.gguf", to: "file:///docs/Models/model.gguf" });
    expect(mockFs.copyAsync).not.toHaveBeenCalled();
  });

  it("falls back to copying when iOS can't move the file", async () => {
    const m = load("ios");
    mockFs.moveAsync.mockRejectedValueOnce(new Error("outside sandbox"));
    await m.importModelFile("file:///icloud/model.gguf", "model.gguf");
    expect(mockFs.copyAsync).toHaveBeenCalledTimes(1);
  });

  it("copies Android content:// URIs without an extra cache copy", async () => {
    const m = load("android");
    expect(m.MODEL_PICKER_OPTIONS.copyToCacheDirectory).toBe(false);
    await m.importModelFile("content://downloads/42", "mmproj.gguf");
    expect(mockFs.moveAsync).not.toHaveBeenCalled();
    expect(mockFs.copyAsync).toHaveBeenCalledWith({ from: "content://downloads/42", to: "file:///docs/Models/mmproj.gguf" });
  });

  it("leaves a file that is already in place alone", async () => {
    const m = load("ios");
    await m.importModelFile("file:///docs/Models/model.gguf", "model.gguf");
    expect(mockFs.deleteAsync).not.toHaveBeenCalled();
  });
});
