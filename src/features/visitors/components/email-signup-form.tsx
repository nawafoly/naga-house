"use client";

import { useState, type FormEvent } from "react";

export function EmailSignupForm() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setNotice("");
    setFailed(false);
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const response = await fetch("/api/visitor/email/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        cache: "no-store",
        body: JSON.stringify({ name: data.get("name"), email: data.get("email"), password: data.get("password") }),
      });
      if (response.ok) {
        setNotice("إذا كان البريد مؤهلاً، ستصلك رسالة لتأكيده. افحص الوارد والبريد غير المرغوب فيه.");
        form.reset();
      } else {
        setFailed(true);
        setNotice(response.status === 503 ? "خدمة إنشاء الحساب غير متاحة حاليًا." : "تعذر تقديم الطلب. راجع البيانات أو حاول لاحقًا.");
      }
    } catch {
      setFailed(true);
      setNotice("تعذّر الاتصال بالخادم. حاول لاحقًا.");
    } finally {
      setBusy(false);
    }
  }
  return <form onSubmit={onSubmit} className="space-y-4">
    <label className="block text-sm font-semibold" htmlFor="naga-signup-name">الاسم</label>
    <input id="naga-signup-name" name="name" required maxLength={80} autoComplete="name" className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
    <label className="block text-sm font-semibold" htmlFor="naga-signup-email">البريد الإلكتروني</label>
    <input id="naga-signup-email" type="email" name="email" required maxLength={254} autoComplete="email" dir="ltr" className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
    <label className="block text-sm font-semibold" htmlFor="naga-signup-password">كلمة المرور (12 حرفًا على الأقل)</label>
    <input id="naga-signup-password" type="password" name="password" required minLength={12} maxLength={128} autoComplete="new-password" className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
    {notice && <p role={failed ? "alert" : "status"} className="text-sm text-[#f8eedb]">{notice}</p>}
    <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#ed8b52] px-6 py-4 font-bold text-[#222222] disabled:opacity-60">{busy ? "جارٍ الإرسال..." : "إنشاء حساب بالبريد"}</button>
  </form>;
}
