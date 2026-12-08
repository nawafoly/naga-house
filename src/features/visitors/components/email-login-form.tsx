"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

export function EmailLoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch("/api/visitor/email/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ email: data.get("email"), password: data.get("password") }),
      });
      if (!response.ok) {
        setError(response.status === 503 ? "خدمة الدخول غير متاحة حاليًا." : "تعذّر الدخول. تحقق من البيانات وتأكيد البريد أو حاول لاحقًا.");
        return;
      }
      router.replace("/account");
      router.refresh();
    } catch {
      setError("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={onSubmit} className="space-y-4">
    <label className="block text-sm font-semibold" htmlFor="naga-email-login">البريد الإلكتروني</label>
    <input id="naga-email-login" type="email" name="email" autoComplete="email" required maxLength={254} dir="ltr" className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
    <label className="block text-sm font-semibold" htmlFor="naga-pass-login">كلمة المرور</label>
    <input id="naga-pass-login" type="password" name="password" autoComplete="current-password" required minLength={12} maxLength={128} className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
    {error && <p role="alert" className="text-sm text-[#ffd1b5]">{error}</p>}
    <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#ed8b52] px-6 py-4 font-bold text-[#222222] disabled:opacity-60">{busy ? "جارٍ التحقق..." : "تسجيل الدخول بالبريد"}</button>
  </form>;
}
