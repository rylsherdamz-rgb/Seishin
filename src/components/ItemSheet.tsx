import { useRef, useMemo, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import { router } from "expo-router";
import { useNotesStore } from "@/stores/notes-store";
import { useTodoStore } from "@/stores/todo-store";
import { NoteAttachment } from "@/stores/notes-store";
import { Recurrence } from "@/stores/calendar-store";
import { recurrenceLabel } from "@/utils/recurrence";
import { AlertDialog } from "@/components/ui/AlertDialog";
import { Sheet, type SheetHandle } from "@/components/ui/Sheet";
import Feather from "@expo/vector-icons/Feather";
import { Photo } from "@/components/ui/Photo";
import { useColors } from "@/theme/ThemeProvider";

interface EventData {
  id: string;
  title: string;
  date: string;
  time?: string;
  endTime?: string;
  /** Full ISO datetimes — used to prefill the edit form. */
  startDate?: string;
  endDate?: string;
  description?: string;
  source?: string;
  notes?: string;
  eventId?: string;
  recurrence?: Recurrence;
  reminder?: number;
  attachments?: NoteAttachment[];
}

interface TodoData {
  id: string;
  title: string;
  date?: string;
  priority?: string;
  completed?: boolean;
  todoId?: string;
}

interface ItemSheetProps {
  event?: EventData | null;
  todo?: TodoData | null;
  onEventDelete?: (id: string) => void;
  onEventEdit?: (event: EventData) => void;
  onTodoToggle?: (id: string) => void;
  onTodoDelete?: (id: string) => void;
  onClose?: () => void;
}

export function ItemSheet({ event, todo, onEventDelete, onEventEdit, onTodoToggle, onTodoDelete, onClose }: ItemSheetProps) {
  const T = useColors();
  const sheetRef = useRef<SheetHandle>(null);
  const snapPoints = useMemo(() => ["35%", "50%"], []);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  // Subscribe reactively so toggling a todo updates the checkbox in-sheet.
  const notes = useNotesStore((s) => s.notes);
  const todos = useTodoStore((s) => s.todos);
  const eventNotes = useMemo(() => {
    if (!event) return [];
    return notes.filter((n) => n.eventId === event.id);
  }, [notes, event?.id]);

  const eventTodos = useMemo(() => {
    if (!event) return [];
    return todos.filter((t) => t.eventId === event.id);
  }, [todos, event?.id]);

  // Every exit animates the sheet away first; `then` runs once it is gone, so
  // navigation or the next sheet never lands under a still-open sheet.
  const closeThen = (then?: () => void) => sheetRef.current?.close(then);
  const go = (href: Parameters<typeof router.push>[0]) => closeThen(() => router.push(href));
  const handleDelete = () => setShowDeleteConfirm(true);

  return (
    <>
    <Sheet
      ref={sheetRef}
      open
      onClose={() => onClose?.()}
      snapPoints={snapPoints}
      contentStyle={{ flex: 1, paddingHorizontal: 20, paddingBottom: 24 }}
    >
        {event ? (
          <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
            <View className="flex-row items-center gap-3 mb-5">
              <View className="w-10 h-10 bg-black rounded-full items-center justify-center">
                <Feather name="calendar" size={16} color={T.white} />
              </View>
              <View className="flex-1">
                <Text className="text-lg font-semibold tracking-tightest text-black" accessibilityRole="header">{event.title}</Text>
                {!!event.source && (
                  <Text className="text-xs text-ink-400 capitalize">Source: {event.source}</Text>
                )}
              </View>
              <TouchableOpacity
                onPress={() => go(`/note?eventId=${event.id}`)}
                accessibilityRole="button"
                accessibilityLabel="Add a note to this event"
                hitSlop={4}
                className="flex-row items-center gap-1.5 h-[36px] px-3.5 bg-black rounded-full"
                activeOpacity={0.8}
              >
                <Feather name="plus" size={14} color={T.white} />
                <Text className="text-xs font-semibold text-white">Note</Text>
              </TouchableOpacity>
            </View>

            <View className="bg-ink-50 border border-ink-100 rounded-card p-4 mb-4">
              <View className="flex-row items-center gap-3 mb-2">
                <Feather name="calendar" size={14} color={T.ink500} />
                <Text className="text-sm text-black">
                  {new Date(event.date + "T00:00:00").toLocaleDateString(undefined, {
                    weekday: "long", month: "long", day: "numeric",
                  })}
                </Text>
              </View>
              {!!event.time && (
                <View className="flex-row items-center gap-3">
                  <Feather name="clock" size={14} color={T.ink500} />
                  <Text className="text-sm text-black">
                    {event.time}
                    {event.endTime && event.endTime !== event.time ? ` – ${event.endTime}` : ""}
                  </Text>
                </View>
              )}
              {!!event.recurrence && (
                <View className="flex-row items-center gap-3 mt-2">
                  <Feather name="repeat" size={14} color={T.ink500} />
                  <Text className="text-sm text-black">
                    Repeats · {recurrenceLabel(event.recurrence)}
                  </Text>
                </View>
              )}
              {!!event.reminder && (
                <View className="flex-row items-center gap-3 mt-2">
                  <Feather name="bell" size={14} color={T.ink500} />
                  <Text className="text-sm text-black">
                    Reminder · {event.reminder} min before
                  </Text>
                </View>
              )}
            </View>

            {!!event.description && (
              <View className="mb-4">
                <Text className="text-xs font-medium text-ink-400 mb-1">Description</Text>
                <Text className="text-sm text-black leading-5">{event.description}</Text>
              </View>
            )}

            {event.attachments && event.attachments.length > 0 && (
              <View className="mb-4">
                <Text className="text-xs font-medium text-ink-400 mb-2">Images</Text>
                <View className="flex-row flex-wrap gap-2">
                  {event.attachments.map((a) => (
                    <Photo key={a.id} uri={a.uri} width={80} height={80} />
                  ))}
                </View>
              </View>
            )}

            {eventNotes.length > 0 && (
              <View className="mb-4">
                <Text className="text-xs font-medium text-ink-400 mb-2">Notes</Text>
                {eventNotes.map((n) => (
                  <TouchableOpacity
                    key={n.id}
                    onPress={() => go(`/note?id=${n.id}`)}
                    accessibilityRole="button"
                    className="flex-row items-center gap-3 bg-ink-50 rounded-xl px-4 py-3 mb-1.5"
                    activeOpacity={0.7}
                  >
                    <View className="w-8 h-8 bg-ink-100 rounded-full items-center justify-center">
                      <Feather name="file-text" size={14} color={T.ink500} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-medium text-black">{n.title || "Untitled"}</Text>
                      {!!n.body && <Text className="text-xs text-ink-400 mt-0.5" numberOfLines={1}>{n.body}</Text>}
                    </View>
                    <Feather name="chevron-right" size={14} color={T.ink200} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {eventTodos.length > 0 && (
              <View className="mb-4">
                <Text className="text-xs font-medium text-ink-400 mb-2">Tasks</Text>
                {eventTodos.map((t) => (
                  <View key={t.id} className="flex-row items-center gap-3 bg-ink-50 rounded-xl px-4 py-3 mb-1.5">
                    <TouchableOpacity
                      onPress={() => { onTodoToggle?.(t.id); }}
                      hitSlop={12}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: !!t.completed }}
                      accessibilityLabel={t.title}
                      className={`w-6 h-6 rounded-md border-2 items-center justify-center ${
                        t.completed ? "bg-black border-black" : "border-ink-300"
                      }`}
                    >
                      {t.completed && <Feather name="check" size={12} color={T.white} />}
                    </TouchableOpacity>
                    <View className="flex-1">
                      <Text className={`text-sm ${t.completed ? "line-through text-ink-300" : "text-black"}`}>
                        {t.title}
                      </Text>
                      {!!t.dueDate && (
                        <Text className="text-xs text-ink-400 mt-0.5">
                          Due {new Date(t.dueDate).toLocaleDateString()}
                        </Text>
                      )}
                    </View>
                    <View className={`px-2 py-0.5 rounded-full ${
                      t.priority === "high" ? "bg-danger-soft" :
                      t.priority === "low" ? "bg-ink-100" : "bg-ink-75"
                    }`}>
                      <Text className={`text-[10px] font-medium ${
                        t.priority === "high" ? "text-danger" : "text-ink-400"
                      }`}>{t.priority}</Text>
                    </View>
                  </View>
                ))}
              </View>
            )}

            <View className="flex-row gap-2 mb-4">
              {onEventEdit && (
                <TouchableOpacity
                  onPress={() => closeThen(() => onEventEdit(event))}
                  className="flex-1 h-[44px] bg-ink-100 rounded-xl items-center justify-center flex-row gap-2"
                  activeOpacity={0.7}
                >
                  <Feather name="edit-2" size={14} color={T.black} />
                  <Text className="text-sm font-medium text-black">Edit Event</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => go(`/todo?eventId=${event.id}`)}
                className="flex-1 h-[44px] bg-ink-100 rounded-xl items-center justify-center flex-row gap-2"
                activeOpacity={0.7}
              >
                <Feather name="check-square" size={14} color={T.black} />
                <Text className="text-sm font-medium text-black">Add task</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={handleDelete} accessibilityRole="button" className="h-[48px] border border-danger rounded-xl items-center justify-center flex-row gap-2">
              <Feather name="trash-2" size={14} color={T.danger} />
              <Text className="text-sm font-medium text-danger">Delete Event</Text>
            </TouchableOpacity>
          </ScrollView>
        ) : todo ? (
          <>
            <View className="flex-row items-center gap-3 mb-5">
              <TouchableOpacity
                onPress={() => { onTodoToggle?.(todo.todoId || todo.id); closeThen(); }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: !!todo.completed }}
                accessibilityLabel={todo.completed ? "Mark not done" : "Mark done"}
                className={`w-[44px] h-[44px] rounded-full items-center justify-center ${todo.completed ? "bg-black" : "bg-ink-100"}`}
              >
                <Feather name="check" size={16} color={todo.completed ? T.white : T.ink500} />
              </TouchableOpacity>
              <View className="flex-1">
                <Text className={`text-lg font-semibold tracking-tightest ${todo.completed ? "line-through text-ink-300" : "text-black"}`}>
                  {todo.title}
                </Text>
                <Text className="text-xs text-ink-400">Task</Text>
              </View>
            </View>

            <View className="bg-ink-50 border border-ink-100 rounded-card p-4 mb-4">
              {!!todo.date && (
                <View className="flex-row items-center gap-3 mb-2">
                  <Feather name="calendar" size={14} color={T.ink500} />
                  <Text className="text-sm text-black">
                    Due {new Date(todo.date + "T00:00:00").toLocaleDateString(undefined, {
                      weekday: "short", month: "short", day: "numeric",
                    })}
                  </Text>
                </View>
              )}
              <View className="flex-row items-center gap-3">
                <Feather name="flag" size={14} color={T.ink500} />
                <Text className="text-sm text-black capitalize">Priority: {todo.priority || "medium"}</Text>
              </View>
              <View className="flex-row items-center gap-3 mt-2">
                <Feather name="check-circle" size={14} color={T.ink500} />
                <Text className="text-sm text-black">{todo.completed ? "Completed" : "Active"}</Text>
              </View>
            </View>

            <View className="flex-row gap-3 mt-auto">
              <TouchableOpacity
                onPress={() => { onTodoToggle?.(todo.todoId || todo.id); closeThen(); }}
                className={`flex-1 h-[48px] rounded-xl items-center justify-center flex-row gap-2 ${
                  todo.completed ? "border border-ink-200" : "bg-black"
                }`}
              >
                <Feather name={todo.completed ? "rotate-ccw" : "check"} size={14} color={todo.completed ? T.black : T.white} />
                <Text className={`text-sm font-medium ${todo.completed ? "text-black" : "text-white"}`}>
                  {todo.completed ? "Reopen" : "Complete"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleDelete} accessibilityRole="button" className="flex-1 h-[48px] border border-danger rounded-xl items-center justify-center flex-row gap-2">
                <Feather name="trash-2" size={14} color={T.danger} />
                <Text className="text-sm font-medium text-danger">Delete</Text>
              </TouchableOpacity>
            </View>
          </>
        ) : null}
    </Sheet>
      <AlertDialog
        visible={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Delete"
        message={`Delete "${event?.title || todo?.title || ""}"? This can't be undone.`}
        confirmLabel="Delete"
        confirmDestructive
        onConfirm={() => closeThen(() => {
          if (event && onEventDelete) onEventDelete(event.id);
          if (todo && onTodoDelete) onTodoDelete(todo.id);
        })}
      />
    </>
  );
}
