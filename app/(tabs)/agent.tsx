import { memo, useState, useEffect, useRef, useCallback } from "react";
import {
  View, Text, TextInput, TouchableOpacity, FlatList, ScrollView, Platform,
  type NativeScrollEvent, type NativeSyntheticEvent,
} from "react-native";
import Animated, {
  useAnimatedStyle, withRepeat, withTiming, withSequence, withDelay, useSharedValue, cancelAnimation,
} from "react-native-reanimated";

import { launchCameraAsync, launchImageLibraryAsync } from "expo-image-picker";
import { getDocumentAsync } from "expo-document-picker";
import { useAgentStore, AgentMessage, AgentAttachment } from "@/stores/agent-store";
import { useSettingsStore } from "@/stores/settings-store";
import { runAgentLoop, stopAgentLoop } from "@/services/agent-engine";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { recognizeText } from "@/services/ocr";
import * as Clipboard from "expo-clipboard";
import { MessageBubble } from "@/components/agent/MessageBubble";
import { AgentHeader } from "@/components/agent/AgentHeader";
import { AlertDialog } from "@/components/ui/AlertDialog";
import { SheetModal } from "@/components/ui/SheetModal";
import Feather from "@expo/vector-icons/Feather";
import { Photo } from "@/components/ui/Photo";
import {
  onModelStateChange, getModelState, loadModel, unloadModel, isModelLoaded,
} from "@/services/local-llama";
import { useColors } from "@/theme/ThemeProvider";

const IOS = Platform.OS === "ios";

const SUGGESTIONS = [
  { icon: "list" as const, label: "Plan my day", action: "What's on my calendar today?" },
  { icon: "calendar" as const, label: "Add an event", action: "Schedule a meeting tomorrow at 3pm" },
  { icon: "check-square" as const, label: "Add a task", action: "Add a task to buy groceries" },
  { icon: "file-text" as const, label: "New note", action: "Save a note about my project ideas" },
];

/** Distance from the bottom of the list (px) that still counts as "at the end". */
const STICK_THRESHOLD = 80;

/** Three pulsing dots in an assistant-style bubble, shown until the first token lands. */
const ThinkingIndicator = memo(function ThinkingIndicator() {
  const dots = [useSharedValue(0.3), useSharedValue(0.3), useSharedValue(0.3)];

  useEffect(() => {
    dots.forEach((d, i) => {
      d.value = withDelay(
        i * 160,
        withRepeat(withSequence(withTiming(1, { duration: 400 }), withTiming(0.3, { duration: 400 })), -1),
      );
    });
    return () => dots.forEach((d) => cancelAnimation(d));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const s0 = useAnimatedStyle(() => ({ opacity: dots[0].value }));
  const s1 = useAnimatedStyle(() => ({ opacity: dots[1].value }));
  const s2 = useAnimatedStyle(() => ({ opacity: dots[2].value }));

  return (
    <View className="items-start mb-3" accessible accessibilityLabel="Assistant is thinking">
      <View className="flex-row items-center gap-1.5 px-4 h-[40px] bg-ink-50 rounded-[20px] rounded-bl-md">
        <Animated.View style={s0} className="w-2 h-2 rounded-full bg-ink-400" />
        <Animated.View style={s1} className="w-2 h-2 rounded-full bg-ink-400" />
        <Animated.View style={s2} className="w-2 h-2 rounded-full bg-ink-400" />
      </View>
    </View>
  );
});

/** First-run state: what's answering, plus one-tap starter prompts. */
const EmptyChat = memo(function EmptyChat({ onPick }: { onPick: (text: string) => void }) {
  const T = useColors();
  const provider = useAgentStore((s) => s.currentProvider);
  const hasKey = useSettingsStore((s) => !!s.apiKeys.nim);
  return (
    <View className="pt-8 pb-4">
      <View className="items-center px-6">
        <View className="w-14 h-14 bg-ink-50 border border-ink-100 rounded-full items-center justify-center mb-3">
          <Feather name={provider === "local" ? "smartphone" : "cloud"} size={22} color={T.ink500} />
        </View>
        <Text className="text-lg font-semibold text-black text-center">Ask me anything</Text>
        <Text className="text-sm text-ink-500 mt-1 text-center max-w-[300px]">
          {provider === "local"
            ? "Runs on your phone, offline and private. I can add and change events, tasks and notes for you."
            : hasKey
              ? "Using NVIDIA NIM in the cloud, with every tool. Switch to On-device any time."
              : "Add an NVIDIA NIM key in Settings, or switch to On-device to work offline."}
        </Text>
      </View>
      <View className="flex-row flex-wrap justify-between mt-6" style={{ rowGap: 8 }}>
        {SUGGESTIONS.map((sg) => (
          <TouchableOpacity
            key={sg.label}
            onPress={() => onPick(sg.action)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`${sg.label}: ${sg.action}`}
            accessibilityHint="Puts this prompt in the message box"
            className="w-[49%] min-h-[72px] rounded-2xl border border-ink-100 bg-ink-25 px-3 py-3"
          >
            <Feather name={sg.icon} size={16} color={T.accent} />
            <Text className="text-sm font-semibold text-black mt-2" numberOfLines={1}>{sg.label}</Text>
            <Text className="text-xs text-ink-500 mt-0.5" numberOfLines={2}>{sg.action}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
});

interface ComposerProps {
  busy: boolean;
  /** Text pushed in from outside (starter prompts); `n` makes repeats re-apply. */
  seed: { text: string; n: number } | null;
  onSend: (text: string, attachments?: AgentAttachment[]) => void;
}

/**
 * Message box, pending attachments and the attach sheet. Owns its own draft
 * state so typing re-renders only this component, never the message list.
 */
const Composer = memo(function Composer({ busy, seed, onSend }: ComposerProps) {
  const T = useColors();
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<AgentAttachment[]>([]);
  const [showPicker, setShowPicker] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!seed) return;
    setInput(seed.text);
    inputRef.current?.focus();
  }, [seed]);

  const canSend = !busy && input.trim().length > 0;

  const send = () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    const attachments = pending.length > 0 ? [...pending] : undefined;
    setPending([]);
    onSend(text, attachments);
  };

  const addPhoto = useCallback(async (fromCamera: boolean) => {
    const picker = fromCamera ? launchCameraAsync : launchImageLibraryAsync;
    const result = await picker({ mediaTypes: ["images"], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPending((prev) => [
      ...prev,
      { type: "image", uri: asset.uri, name: asset.fileName ?? undefined, mimeType: asset.mimeType ?? "image/*" },
    ]);
  }, []);

  const addFile = useCallback(async () => {
    const result = await getDocumentAsync({ type: "*/*", copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const asset = result.assets[0];
    setPending((prev) => [
      ...prev,
      { type: "file", uri: asset.uri, name: asset.name ?? undefined, mimeType: asset.mimeType ?? undefined },
    ]);
  }, []);

  return (
    <>
      {pending.length > 0 && (
        <ScrollView
          horizontal
          className="grow-0 border-t border-ink-100 bg-white"
          contentContainerClassName="px-4 pt-3 pb-1 gap-2"
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {pending.map((att, i) => (
            <View key={`${att.uri}-${i}`} className="relative">
              {att.type === "image" ? (
                <Photo uri={att.uri} width={64} height={64} radius={12} />
              ) : (
                <View className="w-16 h-16 rounded-xl bg-ink-100 items-center justify-center px-1">
                  <Feather name="file" size={18} color={T.ink500} />
                  <Text className="text-2xs text-ink-500 mt-1" numberOfLines={1}>{att.name || "File"}</Text>
                </View>
              )}
              <TouchableOpacity
                onPress={() => setPending((prev) => prev.filter((_, j) => j !== i))}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${att.name || (att.type === "image" ? "photo" : "file")}`}
                className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] bg-black rounded-full items-center justify-center border-2 border-white"
              >
                <Feather name="x" size={11} color={T.white} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}
      <View className="px-3 pt-2 pb-3 bg-white">
        <View className="flex-row items-end gap-1 rounded-[24px] bg-ink-50 border border-ink-100 p-1.5">
          <TouchableOpacity
            onPress={() => setShowPicker(true)}
            disabled={busy}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Attach photo or file"
            accessibilityState={{ disabled: busy }}
            className="w-[44px] h-[44px] items-center justify-center rounded-full"
          >
            <Feather name="plus" size={20} color={busy ? T.ink300 : T.ink600} />
          </TouchableOpacity>
          <TextInput
            ref={inputRef}
            className="flex-1 text-base text-black max-h-[132px]"
            // Explicit vertical padding: iOS multiline inputs otherwise add
            // their own top inset and the text sits off-centre.
            style={{ paddingTop: 11, paddingBottom: 11, textAlignVertical: "center" }}
            placeholder={busy ? "Thinking…" : "Ask about your day…"}
            placeholderTextColor={T.ink400}
            value={input}
            onChangeText={setInput}
            editable={!busy}
            multiline
            maxLength={4000}
            accessibilityLabel="Message"
          />
          {busy ? (
            <TouchableOpacity
              onPress={stopAgentLoop}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Stop generating"
              className="h-[44px] w-[44px] items-center justify-center rounded-full bg-black"
            >
              <View className="w-3.5 h-3.5 bg-white rounded-sm" />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={send}
              disabled={!canSend}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Send"
              accessibilityState={{ disabled: !canSend }}
              className={`h-[44px] w-[44px] items-center justify-center rounded-full ${canSend ? "bg-accent" : "bg-ink-150"}`}
            >
              <Feather name="arrow-up" size={20} color={canSend ? T.onAccent : T.ink400} />
            </TouchableOpacity>
          )}
        </View>
      </View>
      <SheetModal
        visible={showPicker}
        onClose={() => setShowPicker(false)}
        options={[
          { icon: "camera", label: "Take photo", onPress: () => addPhoto(true) },
          { icon: "image", label: "Choose from library", onPress: () => addPhoto(false) },
          { icon: "file", label: "Pick file", onPress: addFile },
        ]}
      />
    </>
  );
});

export default function AgentScreen() {
  const messages = useAgentStore((s) => s.messages);
  const currentProvider = useAgentStore((s) => s.currentProvider);
  const isProcessing = useAgentStore((s) => s.isProcessing);
  // Dots only until the reply starts streaming; then the bubble itself shows progress.
  const showThinking = useAgentStore((s) => {
    if (!s.isProcessing) return false;
    const last = s.messages[s.messages.length - 1];
    return !(last?.role === "assistant" && !!last.content);
  });
  const load = useAgentStore((s) => s.load);
  const clearConversation = useAgentStore((s) => s.clearConversation);
  const setModelState = useAgentStore((s) => s.setModelState);
  const loadSettings = useSettingsStore((s) => s.loadSettings);
  const modelPath = useSettingsStore((s) => s.modelPath);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [seed, setSeed] = useState<{ text: string; n: number } | null>(null);
  const listRef = useRef<FlatList<AgentMessage>>(null);
  const loadingRef = useRef(false);
  const atEnd = useRef(true);

  // Lift the composer by exactly the part of this screen the keyboard covers.
  // The tab bar + home-indicator inset sit below us, so the raw keyboard
  // height over-pads; measuring our own bottom edge in window coordinates is
  // correct on every device and on both platforms.
  const { inset: kbInset, top: kbTop } = useKeyboardInset();
  const rootRef = useRef<View>(null);
  const [rootBottom, setRootBottom] = useState(0);
  const onRootLayout = useCallback(() => {
    rootRef.current?.measureInWindow((_x, y, _w, h) => setRootBottom(y + h));
  }, []);
  const kbPad = kbInset > 0 ? (rootBottom > 0 ? Math.max(0, rootBottom - kbTop) : kbInset) : 0;

  useEffect(() => {
    load();
    loadSettings();
    const unsub = onModelStateChange(() => {
      const s = getModelState();
      setModelState(s.state, s.progress, s.error);
    });
    return () => { unsub(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (currentProvider === "local" && modelPath && !isModelLoaded() && !loadingRef.current) {
      loadingRef.current = true;
      loadModel(modelPath).catch(() => { }).finally(() => { loadingRef.current = false; });
    }
    if (currentProvider === "nim" && isModelLoaded()) {
      unloadModel().catch(() => { });
    }
  }, [currentProvider, modelPath]);

  // Follow the conversation while the user is at the end (new messages and
  // every streamed token), but never yank them down while reading history.
  const scrollToEnd = useCallback((animated: boolean) => {
    listRef.current?.scrollToEnd({ animated });
  }, []);
  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    atEnd.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - STICK_THRESHOLD;
  }, []);
  const onContentSizeChange = useCallback(() => {
    if (atEnd.current) scrollToEnd(false);
  }, [scrollToEnd]);
  // Keyboard opening shrinks the list: keep the latest message in view.
  const onListLayout = useCallback(() => {
    if (atEnd.current) scrollToEnd(false);
  }, [scrollToEnd]);

  const handleSend = useCallback(async (text: string, attachments?: AgentAttachment[]) => {
    atEnd.current = true;
    let extractedContext: string | undefined;
    if (attachments) {
      const texts: string[] = [];
      for (const att of attachments) {
        if (att.type === "image") {
          try {
            const t = await recognizeText(att.uri);
            if (t.trim()) texts.push(`[Image: ${att.name || "photo"}]\n${t.trim()}`);
          } catch {
            // OCR is best-effort
          }
        } else {
          texts.push(`[File attached: ${att.name || "file"}]`);
        }
      }
      if (texts.length > 0) extractedContext = texts.join("\n\n");
    }

    await runAgentLoop(text, { attachments, extractedContext });
  }, []);

  const pickSuggestion = useCallback((text: string) => {
    setSeed((s) => ({ text, n: (s?.n ?? 0) + 1 }));
  }, []);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copyToClipboard = useCallback(async (text: string, id: string) => {
    await Clipboard.setStringAsync(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1500);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: AgentMessage }) => (
      <MessageBubble item={item} copied={copiedId === item.id} onCopy={copyToClipboard} />
    ),
    [copiedId, copyToClipboard],
  );

  const empty = messages.length === 0;

  return (
    <View ref={rootRef} onLayout={onRootLayout} className="flex-1 bg-white" style={{ paddingBottom: kbPad }}>
      <AgentHeader compact={!empty} onClear={() => setShowClearConfirm(true)} />

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        className="flex-1"
        contentContainerClassName="px-4 pt-1 pb-2"
        renderItem={renderItem}
        onScroll={onScroll}
        scrollEventThrottle={64}
        onContentSizeChange={onContentSizeChange}
        onLayout={onListLayout}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={IOS ? "interactive" : "on-drag"}
        // removeClippedSubviews is an Android win; on iOS it can blank rows
        // that change height while streaming.
        removeClippedSubviews={!IOS}
        maxToRenderPerBatch={10}
        windowSize={11}
        ListFooterComponent={showThinking ? <ThinkingIndicator /> : null}
        ListEmptyComponent={isProcessing ? null : <EmptyChat onPick={pickSuggestion} />}
      />

      <Composer busy={isProcessing} seed={seed} onSend={handleSend} />

      <AlertDialog
        visible={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title="Clear conversation?"
        message="All messages will be deleted."
        confirmLabel="Clear All"
        confirmDestructive
        onConfirm={clearConversation}
      />
    </View>
  );
}
