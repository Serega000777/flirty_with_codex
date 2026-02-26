import { useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { apiRequest } from "../lib/api";

export default function MessagesPage() {
  const { user } = useAuth();
  const [chats, setChats] = useState<Array<{ id: string; lastMessage?: string; typing?: Record<string, boolean> }>>([]);
  const [activeChat, setActiveChat] = useState("");
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "chats"), where("participants", "array-contains", user.uid), orderBy("updatedAt", "desc"));
    return onSnapshot(q, (snap) => {
      setChats(snap.docs.map((d) => ({ id: d.id, ...(d.data() as { lastMessage?: string; typing?: Record<string, boolean> }) })));
    });
  }, [user]);

  const setTypingState = async (next: boolean) => {
    if (!activeChat) return;
    setTyping(next);
    await apiRequest("/chats/typing", "POST", { chatId: activeChat, isTyping: next });
  };

  return (
    <section className="p-4">
      <h2 className="text-xl font-semibold">Сообщения</h2>
      <p className="mt-1 text-sm text-zinc-500">Realtime список чатов с Firestore listener.</p>
      <div className="mt-3 flex gap-2">
        <button className="btn-brand rounded-lg px-3 py-1" onClick={() => setTypingState(true)} disabled={!activeChat}>
          Typing ON
        </button>
        <button className="btn-brand rounded-lg px-3 py-1" onClick={() => setTypingState(false)} disabled={!activeChat}>
          Typing OFF
        </button>
        <span className="text-xs text-zinc-500">{typing ? "Вы печатаете..." : "Статус: idle"}</span>
      </div>
      <div className="mt-4 space-y-3">
        {chats.map((chat) => (
          <article key={chat.id} className="rounded-xl border p-3" onClick={() => setActiveChat(chat.id)}>
            <p className="font-medium">{chat.id}</p>
            <p className="text-sm text-zinc-600">{chat.lastMessage || "Нет сообщений"}</p>
            <p className="text-xs text-zinc-500">
              {Object.values(chat.typing || {}).some(Boolean) ? "Кто-то печатает..." : "Тишина"}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
