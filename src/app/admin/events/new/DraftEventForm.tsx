"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { eventCategoryKeys, eventCategoryLabels } from "@/features/events/domain/event-category";

type FieldErrors = Record<string, string>;

const inputClass = "mt-2 w-full rounded-lg border border-[#69816e] bg-[#222222] px-4 py-3 text-[#f8eedb] outline-offset-2 focus:outline-[#ed8b52]";
const labelClass = "block text-sm font-semibold";

function FieldError({ field, errors }: { field: string; errors: FieldErrors }) {
  return errors[field] ? <span role="alert" className="mt-1 block text-sm text-[#ffc5a4]">{errors[field]}</span> : null;
}

/** Client-side enhancement: server still verifies all permissions and all form fields. */
export function DraftEventForm({ eventId, version, initialValues, liveStatus }: {
  eventId?: string;
  version?: string;
  initialValues?: Record<string, string>;
  liveStatus?: "published" | "sold_out";
}) {
  const endpoint = eventId && liveStatus
    ? `/api/admin/events/${encodeURIComponent(eventId)}/live-edit`
    : eventId ? `/api/admin/events/${encodeURIComponent(eventId)}/edit` : "/api/admin/events";
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const form = event.currentTarget;
    const body = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (typeof value === "string") body.set(key, value);
    }
    setSubmitting(true);
    setSummary("");
    setFieldErrors({});
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Accept": "application/json", "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
        body: body.toString(),
      });
      if (response.headers.get("content-type")?.includes("application/json")) {
        const payload: { ok?: boolean; redirect?: string; code?: string; fields?: FieldErrors } = await response.json();
        if (response.ok && payload.ok && payload.redirect?.startsWith("/admin/events")) {
          window.location.assign(payload.redirect);
          return;
        }
        const errors = payload.fields ?? {};
        setFieldErrors(errors);
        setSummary(payload.code === "conflict"
          ? "تغيّرت المسودة منذ فتح الصفحة. حدّث الصفحة ثم أعد التعديل."
          : payload.code === "duplicate"
          ? "هذا المعرّف مستخدم بالفعل. عدّله ثم أعد الحفظ."
          : payload.code === "server"
            ? "تعذر الحفظ في قاعدة البيانات. لم يتم مسح المدخلات، ويمكن المحاولة بعد التحقق من D1."
            : "لم يتم الحفظ. صحّح الحقول الموضحة أدناه ثم أعد المحاولة؛ بياناتك لا تزال موجودة.");
        const firstField = Object.keys(errors)[0];
        if (firstField) (form.elements.namedItem(firstField) as HTMLElement | null)?.focus();
      } else {
        setSummary(response.status === 401
          ? "انتهت جلسة الإدارة. افتح /admin/login وسجّل الدخول، ثم أعد تعبئة النموذج بعد عودتك."
          : "لم تكتمل العملية. لم تمسح المدخلات. تأكد من تشغيل الخادم واتصالك به.");
      }
    } catch {
      setSummary("تعذر الاتصال بالخادم. بياناتك ما زالت موجودة، ويمكن إعادة المحاولة بعد تشغيل الخادم.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
        <form method="post" action={endpoint} onSubmit={(event) => { void handleSubmit(event); }} className="grid gap-6 rounded-2xl border border-[#69816e] bg-[#324b36] p-6 sm:p-8">
          {eventId && <input type="hidden" name="version" value={version ?? ""} />}
          {liveStatus && <div role="note" className="rounded-lg border border-[#ed8b52] bg-[#613c32] p-4 text-sm">تنبيه: تحفظ التعديلات على الفعالية العامة مباشرة. لا تتغير حالتها أو رابطها.</div>}
          {liveStatus && <label className={labelClass}>اكتب المعرّف للتأكيد: <span dir="ltr">{initialValues?.slug}</span>
            <input className={inputClass} name="confirmSlug" autoComplete="off" required dir="ltr" maxLength={120} pattern="[a-z0-9]+(-[a-z0-9]+)*" />
          </label>}
          {summary && <div role="alert" aria-live="assertive" className="rounded-xl border border-[#ed8b52] bg-[#613c32] p-4 text-sm">{summary}</div>}
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>اسم الفعالية بالعربية *
              <input className={inputClass} name="titleAr" defaultValue={initialValues?.titleAr ?? ""} maxLength={160} minLength={2} required placeholder="مثل: حفلة موسيقية في جدة" />
<FieldError field="titleAr" errors={fieldErrors} />
            </label>
            <label className={labelClass}>الاسم بالإنجليزية (اختياري)
              <input className={inputClass} name="titleEn" defaultValue={initialValues?.titleEn ?? ""} maxLength={160} dir="ltr" />
<FieldError field="titleEn" errors={fieldErrors} />
            </label>
          </div>
          <label className={labelClass}>المعرّف في الرابط (بالإنجليزية) *
            <input className={inputClass} name="slug" readOnly={!!eventId} defaultValue={initialValues?.slug ?? ""} maxLength={120} minLength={3} required dir="ltr" placeholder="jeddah-music-night-2026" pattern="[a-z0-9]+(-[a-z0-9]+)*" />
<FieldError field="slug" errors={fieldErrors} />
          </label>
          <label className={labelClass}>وصف الفعالية (اختياري)
            <textarea className={inputClass} rows={4} maxLength={5000} name="descriptionAr" defaultValue={initialValues?.descriptionAr ?? ""} />
<FieldError field="descriptionAr" errors={fieldErrors} />
          </label>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>التصنيف *
              <select className={inputClass} name="category" defaultValue={initialValues?.category ?? ""} required>
                <option value="" disabled>اختر تصنيف الفعالية</option>
                {eventCategoryKeys.map((category) => (
                  <option key={category} value={category}>{eventCategoryLabels[category]}</option>
                ))}
              </select>
<FieldError field="category" errors={fieldErrors} />
            </label>
            <label className={labelClass}>الموقع داخل جدة *
              <input className={inputClass} name="venue" defaultValue={initialValues?.venue ?? ""} maxLength={160} required placeholder="اسم المسرح أو القاعة" />
<FieldError field="venue" errors={fieldErrors} />
            </label>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>تاريخ الفعالية (حتى لو لم تُعلن الساعة)
              <input className={inputClass} type="date" name="eventDate" defaultValue={initialValues?.eventDate ?? ""} />
<FieldError field="eventDate" errors={fieldErrors} />
            </label>
            <label className={labelClass}>وقت البداية (بتوقيت السعودية)
              <input className={inputClass} type="datetime-local" name="startAt" defaultValue={initialValues?.startAt ?? ""} />
<FieldError field="startAt" errors={fieldErrors} />
            </label>
            <label className={labelClass}>وصف الموعد (بديل للتاريخ)
              <input className={inputClass} name="scheduleLabel" defaultValue={initialValues?.scheduleLabel ?? ""} maxLength={160} placeholder="قريبًا / موعد يعلن لاحقًا" />
<FieldError field="scheduleLabel" errors={fieldErrors} />
            </label>
          </div>
          <p className="text-xs text-[#f8eedb]/75">إذا عرفت اليوم دون الساعة، حدّد تاريخ الفعالية واترك وقت البداية فارغًا. إذا لم يُعلن اليوم، اكتب «يحدد لاحقًا» في الوصف. لا تكتب يومًا محددًا في الوصف وحده. المدينة مضبوطة على جدة.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={labelClass}>السعر يبدأ من (ريال، اختياري)
              <input className={inputClass} name="amountFrom" defaultValue={initialValues?.amountFrom ?? ""} type="number" min="0" max="999999" step="0.01" />
<FieldError field="amountFrom" errors={fieldErrors} />
            </label>
            <label className={labelClass}>منصة التذاكر الرسمية *
              <select className={inputClass} name="ticketProvider" required defaultValue={initialValues?.ticketProvider ?? "webook"}>
                <option value="webook">WeBook</option>
                <option value="ticketmx">TicketMX</option>
                <option value="platinumlist">Platinumlist</option>
                <option value="nofomo">NOFOMO</option>
              </select>
<FieldError field="ticketProvider" errors={fieldErrors} />
            </label>
          </div>
          <label className={labelClass}>رابط صفحة التذاكر الرسمية للفعالية *
            <input className={inputClass} name="ticketUrl" defaultValue={initialValues?.ticketUrl ?? ""} type="url" required dir="ltr" maxLength={2048} placeholder="https://webook.com/..." />
<FieldError field="ticketUrl" errors={fieldErrors} />
          </label>
          <label className={labelClass}>صورة الفعالية (رابط Unsplash أو مسار محلي) *
            <input className={inputClass} name="imageUrl" defaultValue={initialValues?.imageUrl ?? ""} type="text" required dir="ltr" maxLength={2048} placeholder="/event-images/jeddah-event.webp" />
<FieldError field="imageUrl" errors={fieldErrors} />
            <span className="mt-2 block text-xs font-normal text-[#f8eedb]/75">الصور المحلية تحتاج إضافة الملف إلى public/event-images ونشر نسخة جديدة قبل استخدام المسار.</span>
          </label>
          <div className="flex flex-wrap gap-4">
            <button type="submit" disabled={submitting} className="rounded-lg bg-[#ed8b52] px-6 py-3 font-bold text-[#222222]">{submitting ? "جارٍ الحفظ..." : (liveStatus ? "حفظ تحديث الفعالية المنشورة" : eventId ? "حفظ التعديلات" : "حفظ كمسودة")}</button>
            <Link href="/admin/events" className="rounded-lg border border-[#69816e] px-6 py-3">إلغاء</Link>
          </div>
        </form>
  );
}
