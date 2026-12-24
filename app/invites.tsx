import { memo, useState, useEffect, useCallback, useMemo } from "react";
import { View, Text, TextInput, TouchableOpacity, FlatList, Share, Platform } from "react-native";
import { Stack, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useInvitesStore, InviteCard } from "@/stores/invites-store";
import { uid } from "@/utils/id";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { AlertDialog } from "@/components/ui/AlertDialog";
import Feather from "@expo/vector-icons/Feather";
import { BACK_ICON } from "@/components/ui/PushedHeader";
import { useColors } from "@/theme/ThemeProvider";

type InviteTab = "cards" | "p2p" | "shared";

const typeIcons: Record<InviteTab, React.ComponentProps<typeof Feather>["name"]> = {
  cards: "file-text",
  p2p: "wifi",
  shared: "share-2",
};

const InviteRow = memo(function InviteRow({ item, onShare, onDelete }: { item: InviteCard; onShare: (item: InviteCard) => void; onDelete: (id: string) => void }) {
  const T = useColors();
  return (
    <Card variant="elevated" className="mb-2.5">
      <View className="flex-row items-start gap-3">
        <View className="w-9 h-9 bg-ink-50 rounded-full items-center justify-center">
          <Feather
            name={item.type === "invite-card" ? "file-text" : item.type === "p2p-code" ? "wifi" : "share-2"}
            size={14}
            color={T.black}
          />
        </View>
        <View className="flex-1">
          <Text className="text-[15px] font-semibold text-black">{item.title}</Text>
          {item.description ? (
            <Text className="text-xs text-ink-500 mt-0.5">{item.description}</Text>
          ) : null}
          {item.code ? (
            <View className="bg-ink-50 px-3 py-1.5 rounded-lg border border-ink-100 mt-2 self-start">
              <Text selectable className="text-sm font-mono tracking-widest text-black">{item.code}</Text>
            </View>
          ) : null}
          <View className="flex-row items-center gap-2 mt-2">
            <Feather name="clock" size={11} color={T.ink400} />
            <Text className="text-xs text-ink-500">
              {new Date(item.createdAt).toLocaleDateString()} · <Text className="capitalize">{item.status}</Text>
            </Text>
          </View>
        </View>
        <View className="flex-row -mr-2 -mt-1">
          <TouchableOpacity
            onPress={() => onShare(item)}
            accessibilityRole="button"
            accessibilityLabel={`Share ${item.title}`}
            className="w-[44px] h-[44px] items-center justify-center"
          >
            <Feather name="share" size={16} color={T.ink600} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onDelete(item.id)}
            accessibilityRole="button"
            accessibilityLabel={`Delete ${item.title}`}
            className="w-[44px] h-[44px] items-center justify-center"
          >
            <Feather name="trash-2" size={16} color={T.ink500} />
          </TouchableOpacity>
        </View>
      </View>
    </Card>
  );
});

export default function InvitesScreen() {
  const T = useColors();
  const insets = useSafeAreaInsets();
  const invites = useInvitesStore((s) => s.invites);
  const loadInvites = useInvitesStore((s) => s.loadInvites);
  const addInvite = useInvitesStore((s) => s.addInvite);
  const deleteInvite = useInvitesStore((s) => s.deleteInvite);
  const generateP2pCode = useInvitesStore((s) => s.generateP2pCode);
  const shareTodoList = useInvitesStore((s) => s.shareTodoList);
  const [tab, setTab] = useState<InviteTab>("cards");
  const [newCardTitle, setNewCardTitle] = useState("");
  const [newCardDesc, setNewCardDesc] = useState("");
  const [showCodeAlert, setShowCodeAlert] = useState(false);
  const [codeAlertText, setCodeAlertText] = useState("");
  const [showShareAlert, setShowShareAlert] = useState(false);
  const [shareAlertText, setShareAlertText] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  useEffect(() => { loadInvites(); }, [loadInvites]);

  const createInviteCard = useCallback(() => {
    if (!newCardTitle.trim()) return;
    const invite: InviteCard = {
      id: uid("card"),
      type: "invite-card",
      title: newCardTitle,
      description: newCardDesc,
      status: "draft",
      createdAt: new Date().toISOString(),
      data: {},
    };
    addInvite(invite);
    setNewCardTitle("");
    setNewCardDesc("");
  }, [newCardTitle, newCardDesc, addInvite]);

  const shareInvite = useCallback(async (invite: InviteCard) => {
    try {
      await Share.share({
        message: `Seishin Invite: ${invite.title}\n${invite.description || ""}\nCode: ${invite.code || "N/A"}`,
      });
    } catch {
      // Share sheet dismissed — not an error.
    }
  }, []);

  const filtered = useMemo(() => {
    return invites.filter((i) => {
      if (tab === "cards") return i.type === "invite-card";
      if (tab === "p2p") return i.type === "p2p-code";
      if (tab === "shared") return i.type === "shared-todo";
      return true;
    });
  }, [invites, tab]);


  const handleDeleteTarget = useCallback((id: string) => {
    setDeleteTarget(id);
    setShowDeleteConfirm(true);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (deleteTarget) deleteInvite(deleteTarget);
    setDeleteTarget(null);
  }, [deleteTarget, deleteInvite]);

  const renderItem = useCallback(
    ({ item }: { item: InviteCard }) => <InviteRow item={item} onShare={shareInvite} onDelete={handleDeleteTarget} />,
    [shareInvite, handleDeleteTarget],
  );

  return (
    <View className="flex-1 bg-white">
      <Stack.Screen options={{ headerShown: false }} />
      <View className="flex-row items-center h-14 px-1">
        <TouchableOpacity onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" className="w-[48px] h-[48px] items-center justify-center">
          <Feather name={BACK_ICON} size={22} color={T.ink800} />
        </TouchableOpacity>
        <Text className="flex-1 text-lg font-bold text-black" accessibilityRole="header">Invites</Text>
        <Text className="text-sm text-ink-500 pr-4">{invites.length} total</Text>
      </View>

      <View className="flex-row px-4 gap-2 mb-4 mt-1">
        {(["cards", "p2p", "shared"] as const).map((t) => (
          <Chip
            key={t}
            label={t === "cards" ? "Cards" : t === "p2p" ? "P2P Codes" : "Shared"}
            icon={typeIcons[t]}
            active={tab === t}
            onPress={() => setTab(t)}
          />
        ))}
      </View>

      {tab === "cards" && (
        <View className="px-4 mb-4">
          <TextInput
            className="h-[48px] bg-ink-50 rounded-xl px-4 text-base text-black mb-2"
            placeholder="Event title"
            placeholderTextColor={T.ink400}
            accessibilityLabel="Invitation title"
            returnKeyType="next"
            maxLength={120}
            value={newCardTitle}
            onChangeText={setNewCardTitle}
          />
          <TextInput
            className="h-[48px] bg-ink-50 rounded-xl px-4 text-base text-black mb-3"
            placeholder="Description (optional)"
            placeholderTextColor={T.ink400}
            accessibilityLabel="Invitation description"
            returnKeyType="done"
            onSubmitEditing={createInviteCard}
            maxLength={300}
            value={newCardDesc}
            onChangeText={setNewCardDesc}
          />
          <Button
            title="Create invitation card"
            onPress={createInviteCard}
            disabled={!newCardTitle.trim()}
            icon={<Feather name="plus" size={14} color={T.onAccent} />}
          />
        </View>
      )}

      {tab === "p2p" && (
        <View className="px-4 mb-4">
          <Button
            title="Generate P2P code"
            onPress={() => {
              setCodeAlertText(generateP2pCode());
              setShowCodeAlert(true);
            }}
            icon={<Feather name="wifi" size={14} color={T.onAccent} />}
          />
        </View>
      )}

      {tab === "shared" && (
        <View className="px-4 mb-4">
          <Button
            title="Share task list"
            onPress={() => {
              setShareAlertText(shareTodoList([]));
              setShowShareAlert(true);
            }}
            icon={<Feather name="share-2" size={14} color={T.onAccent} />}
          />
        </View>
      )}

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-4"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        alwaysBounceVertical
        removeClippedSubviews={Platform.OS === "android"}
        maxToRenderPerBatch={10}
        windowSize={10}
        initialNumToRender={8}
        renderItem={renderItem}
        ListEmptyComponent={
          <EmptyState
            icon={typeIcons[tab]}
            title={tab === "cards" ? "No invitation cards yet" : tab === "p2p" ? "No P2P codes yet" : "Nothing shared yet"}
            subtitle={tab === "cards" ? "Add a title above to make one" : "Tap the button above to create one"}
          />
        }
      />
      <AlertDialog
        visible={showCodeAlert}
        onClose={() => setShowCodeAlert(false)}
        title="Code generated"
        message={`Share this code: ${codeAlertText}`}
      />
      <AlertDialog
        visible={showShareAlert}
        onClose={() => setShowShareAlert(false)}
        title="Share code"
        message={`Share this code with a friend: ${shareAlertText}`}
      />
      <AlertDialog
        visible={showDeleteConfirm}
        onClose={() => { setShowDeleteConfirm(false); setDeleteTarget(null); }}
        title="Delete invite"
        message="Delete this invite? This can't be undone."
        confirmLabel="Delete"
        confirmDestructive
        onConfirm={handleConfirmDelete}
      />
    </View>
  );
}
