import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import ProfileModal from "../components/ProfileModal";

type Candidate = {
  id: string;
  name: string;
  age: number;
  bio: string;
  photos: string[];
  distanceKm: number;
};

export default function SearchPage() {
  const [items, setItems] = useState<Candidate[]>([]);
  const [radiusKm, setRadiusKm] = useState(30);
  const [selected, setSelected] = useState<Candidate | null>(null);

  const load = async () => {
    const data = await apiRequest<{ items: Candidate[] }>("/matching/candidates", "POST", {
      radiusKm,
      gender: "any",
      ageMin: 18,
      ageMax: 99,
    });
    setItems(data.items);
  };

  useEffect(() => {
    load().catch(() => null);
  }, []);

  return (
    <section className="space-y-4 p-4">
      <h2 className="text-xl font-semibold">Поиск рядом</h2>
      <div className="flex items-center gap-3">
        <input type="range" min={5} max={200} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} />
        <span className="text-sm">Радиус: {radiusKm} км</span>
        <button className="btn-brand rounded-lg px-3 py-1" onClick={load}>Обновить</button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <button key={item.id} className="rounded-2xl border p-2 text-left" onClick={() => setSelected(item)}>
            <img src={item.photos?.[0] || "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=700"} className="h-48 w-full rounded-xl object-cover" />
            <p className="mt-2 font-medium">{item.name}, {item.age}</p>
            <p className="text-xs text-zinc-500">{item.distanceKm.toFixed(1)} км</p>
          </button>
        ))}
      </div>
      <ProfileModal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        profile={selected || undefined}
        onLike={async () => {
          if (!selected) return;
          await apiRequest("/likes", "POST", { targetUserId: selected.id, action: "like" });
        }}
        onChat={() => setSelected(null)}
      />
    </section>
  );
}
