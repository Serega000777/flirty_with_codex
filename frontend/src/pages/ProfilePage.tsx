import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../lib/firebase";
import { useAuth } from "../hooks/useAuth";
import { apiRequest } from "../lib/api";

export default function ProfilePage() {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"mir" | "sbp" | "tinkoff_pay" | "sber_pay">("sbp");

  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, "users", user.uid), (snap) => setProfile(snap.data() || null));
  }, [user]);

  const topup = async () => {
    const data = await apiRequest<{ url: string }>("/wallet/create-topup-session", "POST", { amountRub: 500, paymentMethod });
    window.location.href = data.url;
  };

  const withdraw = async () => {
    await apiRequest("/wallet/withdraw", "POST", { amount: 500 });
    alert("Заявка на вывод создана");
  };

  const buySubscription = async (tier: "premium" | "ultra") => {
    const data = await apiRequest<{ url: string }>("/subscriptions/create-checkout-session", "POST", { tier, paymentMethod });
    window.location.href = data.url;
  };

  return (
    <section className="space-y-4 p-4">
      <h2 className="text-xl font-semibold">Профиль</h2>
      <pre className="overflow-auto rounded-xl bg-zinc-100 p-3 text-xs">{JSON.stringify(profile, null, 2)}</pre>
      <div className="flex flex-wrap gap-2">
        <button className="btn-brand rounded-xl px-3 py-2" onClick={() => setPaymentMethod("mir")}>МИР</button>
        <button className="btn-brand rounded-xl px-3 py-2" onClick={() => setPaymentMethod("tinkoff_pay")}>T-Pay</button>
        <button className="btn-brand rounded-xl px-3 py-2" onClick={() => setPaymentMethod("sber_pay")}>SberPay</button>
        <button className="btn-brand rounded-xl px-3 py-2" onClick={() => setPaymentMethod("sbp")}>СБП</button>
      </div>
      <p className="text-xs text-zinc-500">Метод оплаты: {paymentMethod}</p>
      <div className="flex flex-wrap gap-3">
        <button className="btn-brand rounded-xl px-4 py-2" onClick={topup}>Пополнить Coins</button>
        <button className="btn-brand rounded-xl px-4 py-2" onClick={withdraw}>Вывести средства</button>
        <button className="btn-brand rounded-xl px-4 py-2" onClick={() => buySubscription("premium")}>Premium</button>
        <button className="btn-brand rounded-xl px-4 py-2" onClick={() => buySubscription("ultra")}>Ultra</button>
        <button className="rounded-xl border px-4 py-2" onClick={logout}>Выйти</button>
      </div>
    </section>
  );
}
