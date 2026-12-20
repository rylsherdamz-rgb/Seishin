jest.mock("@/services/notification-service", () => ({ scheduleEventReminder: jest.fn(async () => {}), cancelEventReminder: jest.fn() }));
jest.mock("@/services/task-reminders", () => ({ scheduleTaskReminders: jest.fn(async () => 0), cancelTaskReminders: jest.fn(async () => {}) }));
jest.mock("expo-mlkit-ocr", () => ({ recognizeText: jest.fn() }));
jest.mock("expo-notifications", () => ({ scheduleNotificationAsync: jest.fn(), cancelScheduledNotificationAsync: jest.fn(), SchedulableTriggerInputTypes: { DATE: "date" } }));
jest.mock("expo/fetch", () => ({ fetch: jest.fn() }));
jest.mock("openai", () => jest.fn());
jest.mock("@/services/local-llama", () => ({ generateResponse: jest.fn(), isModelLoaded: () => false, getModelState: () => ({}), abortGeneration: jest.fn() }));
import { createDefaultTools, LOCAL_TOOL_NAMES } from "@/services/agent-engine";
import trainingTools from "../../training/tools.json";

// The Colab fine-tune (training/) teaches the on-device model these exact schemas.
// If this fails: UPDATE_TRAINING_TOOLS=1 npx jest training-tools, then retrain (training/README.md).
describe("training/tools.json", () => {
  it("matches the on-device agent's tool schemas", () => {
    const live = createDefaultTools()
      .toParams()
      .filter((t) => t.type === "function" && LOCAL_TOOL_NAMES.includes(t.function.name));
    if (process.env.UPDATE_TRAINING_TOOLS) {
      require("fs").writeFileSync(`${__dirname}/../../training/tools.json`, `${JSON.stringify(live, null, 2)}\n`);
      return;
    }
    expect(trainingTools).toEqual(JSON.parse(JSON.stringify(live)));
  });
});

// The model is fine-tuned on these exact strings; any drift costs accuracy and,
// for the system prompt, the KV-cache reuse that makes the phone fast.
describe("training/ prompt parity", () => {
  const { readFileSync } = require("fs") as typeof import("fs");
  const { spawnSync } = require("child_process") as typeof import("child_process");
  const { LOCAL_SYSTEM_PROMPT, turnHeader } = require("@/services/local-agent") as typeof import("@/services/local-agent");
  const trainingDir = `${__dirname}/../../training`;

  it("system prompt matches STATIC_SYSTEM", () => {
    const py = readFileSync(`${trainingDir}/generate_dataset.py`, "utf8");
    const m = py.match(/STATIC_SYSTEM = """([\s\S]*?)"""/);
    expect(m?.[1]).toBe(LOCAL_SYSTEM_PROMPT);
  });

  it("turn header matches turn_header()", () => {
    const script = `import sys; sys.path.insert(0, ${JSON.stringify(trainingDir)})
import generate_dataset as G, json; from datetime import datetime
d = datetime(2026, 12, 20, 9, 4)
print(json.dumps([G.turn_header(d), G.turn_header(d.replace(hour=21), "## Memory Results\\n- **Ana** (person): sister")]))`;
    const run = spawnSync("python3", ["-B", "-c", script], { encoding: "utf8" });
    if (run.error) return; // no python3 on this machine — the regex test above still guards the prompt
    expect(run.status).toBe(0);
    const [plain, withMemory] = JSON.parse(run.stdout) as string[];
    expect(turnHeader(new Date(2026, 11, 20, 9, 4), "")).toBe(plain);
    expect(turnHeader(new Date(2026, 11, 20, 21, 4), "## Memory Results\n- **Ana** (person): sister")).toBe(withMemory);
  });
});
