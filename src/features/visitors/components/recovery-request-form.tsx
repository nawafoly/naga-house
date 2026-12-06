"use client";
import { useState, type FormEvent } from "react";

export function RecoveryRequestForm() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const form = event.currentTarget;
    const email = new FormData(form).get("email");
    try {
      const response = await fetch("/api/visitor/email/reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ email }),
      });
      setMessage(response.ok
        ? "إذا كان البريد مؤهلاً، ستصلك رسالة الاستعادة. تحقق من البريد غير المرغوب فيه."
        : "خدمة الاستعادة غير متاحة الآن. حاول لاحقًا.");
    } catch {
      setMessage("تعذر الاتصال بالخادم. حاول لاحقًا.");
    } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="space-y-4">
    <label htmlFor="naga-recovery-email" className="block text-sm font-semibold">البريد الإلكتروني</label>
    <input id="naga-recovery-email" name="email" type="email" autoComplete="email" required maxLength={254} dir="ltr"
      className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
    {message && <p role="status" className="text-sm leading-7">{message}</p>}
    <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#ed8b52] px-6 py-4 font-bold text-[#222222] disabled:opacity-60">
      {busy ? "جارٍ الإرسال..." : "إرسال رابط الاستعادة"}
    </button>
  </form>;
}
