import { View, Text, TouchableOpacity, ActivityIndicator } from "react-native";
import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { useAgentStore } from "@/stores/agent-store";
import { useSettingsStore } from "@/stores/settings-store";
import { TierBadge } from "@/components/ui/TierBadge";
import { loadModel } from "@/services/local-llama";
import { LOCAL_TOOL_NAMES } from "@/services/agent-engine";
import { useColors } from "@/theme/ThemeProvider";

type IconName = React.ComponentProps<typeof Feather>["name"];

/** What the agent can do, shown so the tools aren't invisible. */
export const AGENT_SKILLS = ["Calendar", "Tasks", "Notes", "Memory"];

const ACTION_HIT_SLOP = { top: 14, bottom: 14, left: 12, right: 12 };

const ggufName = (path: string | null) => (path ? (path.split("/").pop() ?? "").replace(/\.gguf$/i, "") : "");

/**
 * Agent title, the brain switch (On-device first, NVIDIA NIM optional) and a
 * status line for whichever is active — so it is always clear what is
 * answering and that it can act through tools. `compact` (once a
 * conversation exists) drops the skills row to give the chat more room.
 */
export function AgentHeader({ onClear, compact = false }: { onClear: () => void; compact?: boolean }) {
  const C = useColors();
  const provider = useAgentStore((s) => s.currentProvider);
  const setProvider = useAgentStore((s) => s.setProvider);
  const isProcessing = useAgentStore((s) => s.isProcessing);
  const hasKey = useSettingsStore((s) => !!s.apiKeys.nim);

  const pickNim = () => (hasKey ? setProvider("nim") : router.push("/settings"));

  return (
    <View className="px-4 pt-2 pb-2 border-b border-ink-75">
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-1 pr-3">
          <Text className="text-[28px] leading-[34px] font-extrabold tracking-tightest text-black" accessibilityRole="header">AI Agent</Text>
          <Text className="text-sm text-ink-500 mt-0.5" numberOfLines={1}>
            {provider === "local" ? "On your phone · works offline" : "NVIDIA NIM · cloud"}
            {isProcessing ? " · Thinking…" : ""}
          </Text>
        </View>
        <View className="flex-row gap-2">
          <HeaderButton icon="settings" label="AI settings" onPress={() => router.push("/settings")} />
          <HeaderButton icon="trash-2" label="Clear conversation" onPress={onClear} />
        </View>
      </View>

      <View className="flex-row gap-2">
        <BrainOption
          icon="smartphone"
          title="On-device"
          hint={`Offline · ${LOCAL_TOOL_NAMES.length} tools`}
          active={provider === "local"}
          onPress={() => setProvider("local")}
        />
        <BrainOption
          icon="cloud"
          title="NVIDIA NIM"
          hint={hasKey ? "Cloud · all tools" : "Optional · add key"}
          active={provider === "nim"}
          onPress={pickNim}
        />
      </View>

      {!compact && (
        <View className="flex-row flex-wrap items-center gap-1.5 mt-2.5" accessible accessibilityLabel={`Can manage: ${AGENT_SKILLS.join(", ")}`}>
          <Feather name="tool" size={12} color={C.ink400} />
          <Text className="text-xs text-ink-500">Can manage:</Text>
          {AGENT_SKILLS.map((s) => (
            <View key={s} className="px-2 py-0.5 rounded-full bg-ink-50">
              <Text className="text-xs font-medium text-ink-600">{s}</Text>
            </View>
          ))}
        </View>
      )}

      <View className="mt-2.5">{provider === "local" ? <LocalStatus /> : <NimStatus hasKey={hasKey} />}</View>
    </View>
  );
}

function HeaderButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const C = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="w-[40px] h-[40px] bg-ink-50 rounded-full items-center justify-center"
      hitSlop={4}
    >
      <Feather name={icon} size={17} color={C.ink600} />
    </TouchableOpacity>
  );
}

function BrainOption({ icon, title, hint, active, onPress }: { icon: IconName; title: string; hint: string; active: boolean; onPress: () => void }) {
  const C = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${title}. ${hint}`}
      className={`flex-1 flex-row items-center gap-2.5 px-3 min-h-[52px] rounded-2xl border ${active ? "bg-black border-black" : "bg-ink-50 border-ink-100"}`}
    >
      <Feather name={icon} size={16} color={active ? C.white : C.ink600} />
      <View className="flex-1">
        <Text className={`text-sm font-bold ${active ? "text-white" : "text-black"}`} numberOfLines={1}>{title}</Text>
        <Text className={`text-xs ${active ? "text-white opacity-75" : "text-ink-500"}`} numberOfLines={1}>{hint}</Text>
      </View>
    </TouchableOpacity>
  );
}

function StatusRow({ icon, tone = "muted", children, action }: { icon: IconName; tone?: "muted" | "ok" | "error"; children: React.ReactNode; action?: { label: string; onPress: () => void } }) {
  const C = useColors();
  const color = tone === "error" ? C.danger : tone === "ok" ? C.success : C.ink500;
  return (
    <View
      accessibilityLiveRegion="polite"
      className={`rounded-xl px-3 min-h-[40px] py-2 flex-row items-center gap-2 ${tone === "error" ? "bg-danger-soft" : "bg-ink-50"}`}
    >
      <Feather name={icon} size={13} color={color} />
      <Text className={`text-xs flex-1 ${tone === "error" ? "text-danger" : "text-ink-600"}`} numberOfLines={2}>{children}</Text>
      {action && (
        <TouchableOpacity onPress={action.onPress} hitSlop={ACTION_HIT_SLOP} accessibilityRole="button" accessibilityLabel={action.label}>
          <Text className={`text-xs font-semibold ${tone === "error" ? "text-danger" : "text-black"}`}>{action.label}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

function LocalStatus() {
  const C = useColors();
  const state = useAgentStore((s) => s.modelState);
  const progress = useAgentStore((s) => s.modelProgress);
  const error = useAgentStore((s) => s.modelError);
  const modelPath = useSettingsStore((s) => s.modelPath);

  if (!modelPath) {
    return <StatusRow icon="download" action={{ label: "Browse", onPress: () => router.push("/models") }}>No on-device model yet — get one from the gallery</StatusRow>;
  }
  if (state === "loading") {
    return (
      <View className="rounded-xl px-3 py-2.5 bg-ink-50" accessible accessibilityLabel={`Loading model, ${progress} percent`}>
        <View className="flex-row items-center gap-2 mb-2">
          <ActivityIndicator size="small" color={C.ink500} />
          <Text className="text-xs text-ink-600 flex-1" numberOfLines={1}>Loading {ggufName(modelPath)}… {progress}%</Text>
        </View>
        <View className="h-1.5 bg-ink-200 rounded-full overflow-hidden">
          <View className="h-full bg-black rounded-full" style={{ width: `${progress}%` }} />
        </View>
      </View>
    );
  }
  if (state === "error") {
    return (
      <StatusRow icon="alert-circle" tone="error" action={{ label: "Retry", onPress: () => { loadModel(modelPath).catch(() => {}); } }}>
        {error ? `Couldn't load model: ${error}` : "Couldn't load the model"}
      </StatusRow>
    );
  }
  if (state === "ready") {
    return <StatusRow icon="check-circle" tone="ok" action={{ label: "Switch", onPress: () => router.push("/models") }}>{ggufName(modelPath)} · ready, private, offline</StatusRow>;
  }
  return <StatusRow icon="cpu">{ggufName(modelPath)} · starting…</StatusRow>;
}

function NimStatus({ hasKey }: { hasKey: boolean }) {
  const C = useColors();
  const nimModel = useSettingsStore((s) => s.nimModel);
  const nimLargeModel = useSettingsStore((s) => s.nimLargeModel);
  if (!hasKey) {
    return <StatusRow icon="key" tone="error" action={{ label: "Add key", onPress: () => router.push("/settings") }}>NVIDIA NIM needs an API key</StatusRow>;
  }
  return (
    <TouchableOpacity
      onPress={() => router.push("/settings")}
      accessibilityRole="button"
      accessibilityLabel={`Model ${nimModel.split("/").pop() || "model"}. Change in settings`}
      className="rounded-xl px-3 min-h-[40px] py-2 bg-ink-50 flex-row items-center gap-2"
    >
      <Feather name="cpu" size={13} color={C.ink500} />
      <Text className="text-xs text-ink-600 font-mono flex-1" numberOfLines={1}>
        {nimModel.split("/").pop() || "model"}
        {nimLargeModel ? ` · hard questions use ${nimLargeModel.split("/").pop()}` : ""}
      </Text>
      <TierBadge modelId={nimModel} />
      <Feather name="chevron-right" size={14} color={C.ink400} />
    </TouchableOpacity>
  );
}
