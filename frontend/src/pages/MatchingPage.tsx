import { useEffect, useMemo, useState } from "react";
import MatchingCard from "../components/MatchingCard";
import ActionButtons from "../components/ActionButtons";
import SkeletonCard from "../components/SkeletonCard";
import { apiRequest } from "../lib/api";

type Candidate = {
  id: string;
  name: string;
  age: number;
  bio: string;
  photos: string[];
  distanceKm: number;
};

export default function MatchingPage() {
  const [items, setItems] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState("basic");

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [candidates, sub] = await Promise.all([
        apiRequest<{ items: Candidate[] }>("/matching/candidates", "POST", { radiusKm: 20, gender: "any" }),
        apiRequest<{ tier: string }>("/subscriptions/validate", "POST"),
      ]);
      setItems(candidates.items);
      setSubscription(sub.tier);
      setLoading(false);
    };
    load().catch(() => setLoading(false));
  }, []);

  const current = useMemo(() => items[0], [items]);

  const react = async (action: "like" | "dislike") => {
    if (!current) return;
    await apiRequest("/likes", "POST", { targetUserId: current.id, action });
    setItems((prev) => prev.slice(1));
  };

  const sendGift = async () => {
    if (!current) return;
    await apiRequest("/wallet/send-gift", "POST", { toUserId: current.id, giftId: "rose" });
  };

  const rewind = async () => {
    if (!current) return;
    await apiRequest("/matching/rewind", "POST", { targetUserId: current.id });
  };

  return (
    <section className="relative mx-auto max-w-xl p-4">
      {loading ? <SkeletonCard /> : <MatchingCard profile={current} />}
      <ActionButtons
        onDislike={() => react("dislike")}
        onLike={() => react("like")}
        onGift={sendGift}
        onRewind={rewind}
        canRewind={subscription !== "basic"}
      />
    </section>
  );
}
