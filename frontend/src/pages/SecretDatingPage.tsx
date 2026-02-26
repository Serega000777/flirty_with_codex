import { useState } from "react";
import { apiRequest } from "../lib/api";

export default function SecretDatingPage() {
  const [chatId, setChatId] = useState("");
  const [loading, setLoading] = useState(false);

  const start = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ chatId: string }>("/anonymous/start", "POST", {
        gender: "female",
        ageMin: 18,
        ageMax: 40,
      });
      setChatId(res.chatId);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="space-y-4 p-4">
      <h2 className="text-xl font-semibold">Secret Dating</h2>
      <p className="text-sm text-zinc-600">Анонимный чат без раскрытия профиля до взаимного решения.</p>
      <button disabled={loading} className="btn-brand rounded-xl px-4 py-2 disabled:opacity-50" onClick={start}>
        {loading ? "Поиск..." : "Start Anonymous Chat"}
      </button>
      {chatId && <p className="rounded-lg border p-2 text-sm">Анонимный чат создан: {chatId}</p>}
    </section>
  );
}
