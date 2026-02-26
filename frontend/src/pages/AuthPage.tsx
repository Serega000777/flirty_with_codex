import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import TurnstileWidget from "../components/TurnstileWidget";

export default function AuthPage() {
  const { loginGoogle, loginApple, loginPhoneCustomToken } = useAuth();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [requested, setRequested] = useState(false);

  const requestOtp = async () => {
    const r = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/phone/request-otp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, turnstileToken }),
    });
    if (!r.ok) throw new Error("OTP request failed");
    setRequested(true);
  };

  const verifyOtp = async () => {
    const r = await fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/phone/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, code, turnstileToken }),
    });
    const data = await r.json();
    await loginPhoneCustomToken(data.token);
  };

  return (
    <section className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-bold text-brand">FLIRTY</h1>
      <p className="text-sm text-zinc-600">Вход через телефон, Google или Apple</p>
      <TurnstileWidget onToken={setTurnstileToken} />
      <input className="rounded-xl border p-3" placeholder="Телефон +7999..." value={phone} onChange={(e) => setPhone(e.target.value)} />
      {requested && <input className="rounded-xl border p-3" placeholder="OTP код" value={code} onChange={(e) => setCode(e.target.value)} />}
      {!requested ? (
        <button onClick={requestOtp} className="btn-brand rounded-xl px-4 py-3">Получить OTP</button>
      ) : (
        <button onClick={verifyOtp} className="btn-brand rounded-xl px-4 py-3">Войти по OTP</button>
      )}
      <button onClick={loginGoogle} className="btn-brand rounded-xl px-4 py-3">Google login</button>
      <button onClick={loginApple} className="btn-brand rounded-xl px-4 py-3">Apple login</button>
    </section>
  );
}
