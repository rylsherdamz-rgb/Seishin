import { useState, useEffect, useCallback, useMemo } from "react";
import { View, Text, ScrollView, TouchableOpacity, TextInput, FlatList, ActivityIndicator, Platform } from "react-native";
import Constants from "expo-constants";
import { Sheet } from "@/components/ui/Sheet";

import { router } from "expo-router";
import { useSettingsStore } from "@/stores/settings-store";
import {
  getStorageSizes, clearAllStorage,
  eventsStorage, agentStorage, ocrStorage, todosStorage, invitesStorage,
} from "@/stores/mmkv";
import { clearOcrHistory } from "@/services/ocr";
import { factoryReset } from "@/services/factory-reset";
import { useKeyboardPadding } from "@/hooks/useKeyboardPadding";
import { pickAlarmRingtone, applyAlarmRingtone } from "@/services/notification-service";
import { Card } from "@/components/ui/Card";
import { AlertDialog } from "@/components/ui/AlertDialog";
import { Logo } from "@/components/Logo";
import { Toggle } from "@/components/ui/Toggle";
import { NativeAlarm } from "@/services/notify-core";
import Feather from "@expo/vector-icons/Feather";
import { fetchNimModels, fetchAllNimModels, cacheNimModels, textChatModels } from "@/services/nim-models";
import { useColors } from "@/theme/ThemeProvider";
import { AppearancePicker } from "@/components/AppearancePicker";
import { DisplayControls } from "@/components/settings/DisplayControls";
import { TierBadge } from "@/components/ui/TierBadge";
import { BackupSection } from "@/components/BackupSection";
import { WidgetsSection } from "@/components/settings/WidgetsSection";
import { RemindersCheck } from "@/components/settings/RemindersCheck";
import { SectionHeader, SettingsGroup, SettingsRow } from "@/components/settings/SettingsGroup";

const storageCategories = [
  { label: "Calendar Events", key: "events" as const, storage: eventsStorage, icon: "calendar" as const },
  { label: "Agent Memory", key: "agent" as const, storage: agentStorage, icon: "cpu" as const },
  { label: "Scan History", key: "ocr" as const, storage: ocrStorage, icon: "camera" as const },
  { label: "Tasks", key: "todos" as const, storage: todosStorage, icon: "check-square" as const },
  { label: "Invites", key: "invites" as const, storage: invitesStorage, icon: "send" as const },
];

const IOS = Platform.OS === "ios";
const APP_VERSION = Constants.expoConfig?.version ?? "1.0.0";
const QUICK_MODELS = [
  { id: "meta/llama-3.2-1b-instruct", label: "Llama 1B", desc: "Fastest" },
  { id: "meta/llama-3.2-3b-instruct", label: "Llama 3B", desc: "Balanced" },
  { id: "mistralai/mistral-7b-instruct-v0.3", label: "Mistral 7B", desc: "Smart" },
  { id: "nvidia/llama-3.1-nemotron-70b-instruct", label: "Nemotron 70B", desc: "Best" },
];
const HIT = { top: 8, bottom: 8, left: 8, right: 8 };

export default function SettingsScreen() {
  const T = useColors();
  const loadSettings = useSettingsStore((s) => s.loadSettings);
  const apiKeys = useSettingsStore((s) => s.apiKeys);
  const setApiKey = useSettingsStore((s) => s.setApiKey);
  const nimEndpoint = useSettingsStore((s) => s.nimEndpoint);
  const setNimEndpoint = useSettingsStore((s) => s.setNimEndpoint);
  const nimModel = useSettingsStore((s) => s.nimModel);
  const setNimModel = useSettingsStore((s) => s.setNimModel);
  const modelPath = useSettingsStore((s) => s.modelPath);
  const alarmRingtoneUri = useSettingsStore((s) => s.alarmRingtoneUri);
  const alarmRingtoneName = useSettingsStore((s) => s.alarmRingtoneName);
  const setAlarmRingtone = useSettingsStore((s) => s.setAlarmRingtone);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [nimKey, setNimKey] = useState("");
  const [nimEp, setNimEp] = useState("");
  const [nimMd, setNimMd] = useState("");
  const [showStorage, setShowStorage] = useState(false);
  const [showAiConfig, setShowAiConfig] = useState(false);

  const [showModelPicker, setShowModelPicker] = useState(false);
  const [models, setModels] = useState<string[]>([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [modelSearch, setModelSearch] = useState("");
  const keyboardPadding = useKeyboardPadding();
  // Tall enough that the search box stays above the keyboard.
  const modelSnapPoints = useMemo(() => ["60%", "90%"], []);

  const [modalConfig, setModalConfig] = useState<{ title: string; message: string } | null>(null);
  // Native foreground service that keeps reminders working while the app is closed.
  const [keepAlive, setKeepAliveState] = useState(true);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    NativeAlarm?.isKeepAliveEnabled?.().then(setKeepAliveState).catch(() => {});
  }, []);
  const toggleKeepAlive = (on: boolean) => {
    setKeepAliveState(on);
    NativeAlarm?.setKeepAlive?.(on);
  };
  const [confirmConfig, setConfirmConfig] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  useEffect(() => {
    loadSettings();
    setSizes(getStorageSizes());
  }, []);

  useEffect(() => {
    setNimKey(apiKeys.nim);
    setNimEp(nimEndpoint);
    setNimMd(nimModel);
  }, [apiKeys.nim, nimEndpoint, nimModel]);

  const confirmClear = useCallback((title: string, onClear: () => void) => {
    setConfirmConfig({
      title: "Clear " + title,
      message: "This action cannot be undone.",
      onConfirm: () => { onClear(); setSizes(getStorageSizes()); },
    });
  }, [setConfirmConfig, setSizes]);

  const confirmFactoryReset = useCallback(() => {
    setConfirmConfig({
      title: "Factory reset",
      message: "Deletes all events, tasks, notes, messages, settings, connector sign-ins and scheduled reminders on this phone. Your Google, Todoist and Notion data is not touched. This can't be undone.",
      onConfirm: async () => {
        const res = await factoryReset();
        setSizes(getStorageSizes());
        setModalConfig(
          res.ok
            ? { title: "Done", message: "Everything on this phone has been cleared." }
            : { title: "Partly done", message: `Data was cleared, but these steps failed: ${res.failed.join(", ")}. Restart the app and try again.` },
        );
      },
    });
  }, [setConfirmConfig, setModalConfig, setSizes]);

  const chooseRingtone = useCallback(async () => {
    try {
      const result = await pickAlarmRingtone(alarmRingtoneUri);
      // `null` => user cancelled; keep the current selection.
      if (result === null) return;
      setAlarmRingtone(result.uri, result.name);
      applyAlarmRingtone(result.uri);
    } catch {
      setModalConfig({ title: "Ringtone", message: "Could not open the ringtone picker. Try again." });
    }
  }, [alarmRingtoneUri, setAlarmRingtone, setModalConfig]);

  const resetRingtone = useCallback(() => {
    setAlarmRingtone(null, "Default alarm sound");
    applyAlarmRingtone(null);
  }, [setAlarmRingtone]);

  const saveNimConfig = useCallback(async () => {
    setApiKey("nim", nimKey);
    setNimEndpoint(nimEp);
    setNimModel(nimMd);

    // Auto-detect available models when a key is provided
    if (nimKey) {
      try {
        const result = await fetchNimModels(nimEp || "https://integrate.api.nvidia.com/v1", nimKey);
        cacheNimModels(result.models);
        setModels(result.models);
        if (result.largeModel && !nimMd.includes("70b") && !nimMd.includes("nemotron")) {
          setNimMd(result.recommended);
        }
      } catch {
        // Non-blocking — user can still use their configured model
      }
    }

    setModalConfig({ title: "Saved", message: "NVIDIA NIM config updated. Switch to NIM mode in the Agent tab." });
  }, [nimKey, nimEp, nimMd, setApiKey, setNimEndpoint, setNimModel, setModalConfig]);

  const openModelPicker = useCallback(async () => {
    setShowModelPicker(true);
    if (models.length > 0) return;
    setLoadingModels(true);
    try {
      const baseUrl = (nimEp || "https://integrate.api.nvidia.com/v1").trim().replace(/\/+$/, "");
      const key = nimKey || apiKeys.nim;
      const modelIds = await fetchAllNimModels(baseUrl, key);
      setModels(textChatModels(modelIds));
    } catch (e) {
      setModalConfig({ title: "Could not load models", message: `Check your API key and endpoint, then try again.` });
    } finally {
      setLoadingModels(false);
    }
  }, [models, nimEp, nimKey, apiKeys, setShowModelPicker, setLoadingModels, setModels, setModalConfig]);

  const filteredModels = useMemo(() => models.filter((m) => m.toLowerCase().includes(modelSearch.toLowerCase())), [models, modelSearch]);

  const renderModelItem = useCallback(({ item }: { item: string }) => {
    return (
      <TouchableOpacity
        onPress={() => { setNimMd(item); setShowModelPicker(false); setModelSearch(""); }}
        accessibilityRole="radio"
        accessibilityState={{ selected: item === nimMd }}
        className={`flex-row items-center gap-3 min-h-[48px] px-3 rounded-xl mb-1 ${
          item === nimMd ? "bg-accent" : "bg-ink-50"
        }`}
      >
        <Feather name="cpu" size={14} color={item === nimMd ? T.onAccent : T.ink500} />
        <Text className={`text-sm flex-1 ${item === nimMd ? "text-accent-on font-semibold" : "text-black"}`} numberOfLines={1}>
          {item}
        </Text>
        <TierBadge modelId={item} />
        {item === nimMd && (
          <Feather name="check" size={14} color={T.onAccent} />
        )}
      </TouchableOpacity>
    );
  }, [nimMd, T]);

  const modelName = modelPath ? modelPath.split("/").pop() : null;

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={IOS ? "interactive" : "on-drag"}
        // iOS scrolls the focused field above the keyboard itself; Android
        // (edge-to-edge) needs the keyboard height as extra bottom padding.
        automaticallyAdjustKeyboardInsets={IOS}
        contentContainerStyle={{ paddingBottom: IOS ? 0 : keyboardPadding }}
      >
        <View className="px-4 pb-12">
          <View className="flex-row items-center gap-3 mb-4 pt-3 px-1">
            <Logo size={32} />
            <View className="flex-1">
              <Text className="text-[30px] leading-9 font-extrabold tracking-tightest text-black" accessibilityRole="header">Settings</Text>
              <Text className="text-sm text-ink-500">App configuration</Text>
            </View>
          </View>

          <SectionHeader title="Appearance" first />
          <Card variant="elevated" className="mb-4">
            <AppearancePicker />
          </Card>
          <Card variant="elevated" className="mb-4">
            <DisplayControls />
          </Card>

          <SectionHeader title="Quick access" />
          <SettingsGroup>
            <SettingsRow icon="link" label="Connectors" sub="Calendars, school feeds, Todoist, Notion" onPress={() => router.push("/connectors")} />
            <SettingsRow icon="zap" label="Smart capture" sub="Turn assignment photos into tasks + reminders" onPress={() => router.push("/capture")} />
            <SettingsRow icon="check-square" label="Tasks" sub="Your task list and due dates" onPress={() => router.push("/todo")} />
            <SettingsRow icon="send" label="Invites" sub="Invitation cards and P2P codes" onPress={() => router.push("/invites")} />
          </SettingsGroup>

          <SectionHeader title="AI" />
          <SettingsGroup>
            <SettingsRow
              icon="cpu"
              label="AI · on-device first"
              sub={`${modelName ? `On-device: ${modelName}` : "On-device: no model yet"}${apiKeys.nim ? " · NVIDIA NIM ready" : " · NVIDIA NIM optional"}`}
              onPress={() => setShowAiConfig((v) => !v)}
              right={<Feather name={showAiConfig ? "chevron-up" : "chevron-down"} size={18} color={T.ink400} />}
            />
            {showAiConfig ? (
              <View className="px-4 pt-3 pb-4">
                <Text className="text-sm font-semibold text-black">On-device model</Text>
                <Text className="text-xs text-ink-500 mt-0.5 mb-3 leading-4">
                  Runs on this device — offline and private. It can add and change your events, tasks and notes.
                </Text>
                <TouchableOpacity
                  onPress={() => router.push("/models")}
                  accessibilityRole="button"
                  accessibilityLabel={modelName ? `On-device model ${modelName}. Open the model gallery` : "Open the model gallery"}
                  className="h-[48px] bg-white border border-ink-100 rounded-xl px-4 flex-row items-center gap-3"
                >
                  <Feather name="grid" size={16} color={T.black} />
                  <Text className="text-sm font-semibold text-black flex-1" numberOfLines={1}>
                    {modelName ?? "Open the model gallery"}
                  </Text>
                  <Feather name="chevron-right" size={16} color={T.ink300} />
                </TouchableOpacity>

                <View className="h-px bg-ink-75 my-4" />

                <Text className="text-sm font-semibold text-black">NVIDIA NIM · optional cloud</Text>
                <Text className="text-xs text-ink-500 mt-0.5 mb-3 leading-4">
                  Bigger models over the internet with every tool. Only used when you pick NVIDIA NIM in the agent.
                </Text>
                <Text className="text-xs font-semibold text-ink-500 mb-2">API key</Text>
                <TextInput
                  className="h-[48px] bg-white border border-ink-100 rounded-xl px-4 text-sm text-black"
                  placeholder="Enter your NVIDIA NIM key"
                  placeholderTextColor={T.ink400}
                  value={nimKey}
                  onChangeText={setNimKey}
                  autoCapitalize="none"
                  autoCorrect={false}
                  secureTextEntry
                  textContentType="password"
                  accessibilityLabel="NVIDIA NIM API key"
                />
                <Text className="text-xs font-semibold text-ink-500 mb-2 mt-4">Endpoint</Text>
                <TextInput
                  className="h-[48px] bg-white border border-ink-100 rounded-xl px-4 text-sm text-black"
                  placeholder="https://integrate.api.nvidia.com/v1"
                  placeholderTextColor={T.ink400}
                  value={nimEp}
                  onChangeText={setNimEp}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  textContentType="URL"
                  accessibilityLabel="NIM endpoint"
                />
                <Text className="text-xs font-semibold text-ink-500 mb-2 mt-4">Model</Text>
                <TouchableOpacity
                  onPress={openModelPicker}
                  accessibilityRole="button"
                  accessibilityLabel={nimMd ? `Model ${nimMd}. Change` : "Select a model"}
                  className="h-[48px] bg-white border border-ink-100 rounded-xl px-4 flex-row items-center justify-between"
                >
                  <Text className={`text-sm flex-1 ${nimMd ? "text-black" : "text-ink-400"}`} numberOfLines={1}>
                    {nimMd || "Select a model"}
                  </Text>
                  {!!nimMd && <TierBadge modelId={nimMd} className="mr-2" />}
                  <Feather name="chevron-down" size={16} color={T.ink400} />
                </TouchableOpacity>
                <Text className="text-xs font-semibold text-ink-500 mb-2 mt-4">Quick picks</Text>
                <ScrollView horizontal className="-mx-4" contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }} showsHorizontalScrollIndicator={false}>
                  {QUICK_MODELS.map((m) => {
                    const on = nimMd === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        onPress={() => setNimMd(m.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        accessibilityLabel={`${m.label}, ${m.desc}`}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border justify-center ${on ? "bg-accent border-accent" : "bg-white border-ink-100"}`}
                      >
                        <Text className={`text-xs font-semibold ${on ? "text-accent-on" : "text-black"}`}>{m.label}</Text>
                        <Text className={`text-[11px] mt-0.5 ${on ? "text-accent-on opacity-70" : "text-ink-500"}`}>{m.desc}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <TouchableOpacity
                  onPress={saveNimConfig}
                  accessibilityRole="button"
                  accessibilityLabel="Save NVIDIA NIM settings"
                  className="bg-accent h-[44px] px-6 mt-4 rounded-xl items-center justify-center self-end"
                >
                  <Text className="text-accent-on text-sm font-semibold">Save</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </SettingsGroup>

          <SectionHeader title="Reminders" />
          <RemindersCheck />
          {/* Keep-alive service and alarm ringtone are Android-only native features. */}
          {Platform.OS === "android" ? (
            <SettingsGroup>
              {NativeAlarm?.setKeepAlive ? (
                <SettingsRow
                  icon="zap"
                  label="Run in background"
                  sub="Starts with your phone so reminders and alarms ring even when Seishin is closed"
                  right={<Toggle value={keepAlive} onValueChange={toggleKeepAlive} />}
                />
              ) : null}
              <SettingsRow
                icon="music"
                label="Alarm ringtone"
                sub={alarmRingtoneName}
                onPress={chooseRingtone}
                right={
                  alarmRingtoneUri ? (
                    <TouchableOpacity
                      onPress={resetRingtone}
                      hitSlop={HIT}
                      accessibilityRole="button"
                      accessibilityLabel="Reset alarm ringtone"
                      className="h-[32px] px-3 rounded-full bg-white items-center justify-center"
                    >
                      <Text className="text-xs text-black font-semibold">Reset</Text>
                    </TouchableOpacity>
                  ) : undefined
                }
              />
            </SettingsGroup>
          ) : null}

          <WidgetsSection />

          <SectionHeader title="Backup & restore" />
          <BackupSection />

          <SectionHeader title="Storage" />
          <SettingsGroup>
            <SettingsRow
              icon="hard-drive"
              label="Data storage"
              sub="Manage cached data per category"
              onPress={() => setShowStorage((v) => !v)}
              right={<Feather name={showStorage ? "chevron-up" : "chevron-down"} size={18} color={T.ink400} />}
            />
            {showStorage
              ? storageCategories.map(({ label, key, storage, icon }) => (
                  <SettingsRow
                    key={key}
                    icon={icon}
                    label={label}
                    sub={`${sizes[key] ?? 0} items`}
                    right={
                      <TouchableOpacity
                        onPress={() => confirmClear(label, () => storage.clearAll())}
                        hitSlop={HIT}
                        accessibilityRole="button"
                        accessibilityLabel={`Clear ${label}`}
                        className="h-[32px] px-3 rounded-full bg-white items-center justify-center"
                      >
                        <Text className="text-xs text-black font-semibold">Clear</Text>
                      </TouchableOpacity>
                    }
                  />
                ))
              : null}
          </SettingsGroup>

          <TouchableOpacity
            onPress={confirmFactoryReset}
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-2 h-[48px] mb-4 rounded-2xl border border-danger"
          >
            <Feather name="alert-triangle" size={14} color={T.danger} />
            <Text className="text-sm font-semibold text-danger">Factory reset — delete everything</Text>
          </TouchableOpacity>

          <SectionHeader title="About" />
          <Card variant="elevated">
            <View className="flex-row items-center gap-4">
              <Logo size={44} />
              <View className="flex-1">
                <Text className="text-lg font-semibold text-black">Seishin</Text>
                <Text className="text-xs text-ink-500">Version {APP_VERSION}</Text>
                <Text className="text-xs text-ink-400 mt-1">Serverless life manager</Text>
              </View>
            </View>
          </Card>
        </View>
      </ScrollView>

        <Sheet
          open={showModelPicker}
          onClose={() => setShowModelPicker(false)}
          snapPoints={modelSnapPoints}
          contentStyle={{ flex: 1, paddingHorizontal: 20, paddingTop: 0, paddingBottom: 40 }}
        >
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-lg font-semibold tracking-tightest text-black">Select Model</Text>
              <TouchableOpacity
                onPress={() => setShowModelPicker(false)}
                hitSlop={HIT}
                accessibilityRole="button"
                accessibilityLabel="Close"
                className="w-[36px] h-[36px] bg-ink-50 rounded-full items-center justify-center"
              >
                <Feather name="x" size={16} color={T.ink500} />
              </TouchableOpacity>
            </View>
            <TextInput
              className="h-[48px] bg-ink-50 rounded-xl px-4 text-sm text-black mb-4"
              placeholder="Search models"
              placeholderTextColor={T.ink400}
              accessibilityLabel="Search models"
              returnKeyType="search"
              value={modelSearch}
              onChangeText={setModelSearch}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {loadingModels ? (
              <View className="flex-1 items-center justify-center">
                <ActivityIndicator size="small" color={T.black} />
                <Text className="text-sm text-ink-500 mt-3">Loading models…</Text>
              </View>
            ) : filteredModels.length === 0 ? (
              <View className="flex-1 items-center justify-center">
                <Feather name="search" size={24} color={T.ink300} />
                <Text className="text-sm text-ink-500 mt-2">{models.length === 0 ? "No models found" : "No matches"}</Text>
              </View>
            ) : (
              <FlatList
                data={filteredModels}
                keyExtractor={(item) => item}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                removeClippedSubviews
                maxToRenderPerBatch={20}
                windowSize={10}
                renderItem={renderModelItem}
              />
            )}
        </Sheet>
      <AlertDialog
        visible={modalConfig !== null}
        onClose={() => setModalConfig(null)}
        title={modalConfig?.title}
        message={modalConfig?.message}
      />
      <AlertDialog
        visible={confirmConfig !== null}
        onClose={() => setConfirmConfig(null)}
        title={confirmConfig?.title}
        message={confirmConfig?.message}
        confirmLabel="Clear"
        confirmDestructive
        onConfirm={() => { confirmConfig?.onConfirm(); setConfirmConfig(null); }}
      />
    </View>
  );
}
