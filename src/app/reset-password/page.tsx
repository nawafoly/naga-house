import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "تعيين كلمة مرور جديدة",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
  return <main dir="rtl" className="min-h-[75vh] bg-[#222222] px-5 py-16 text-[#f8eedb]">
    <section className="mx-auto max-w-lg rounded-3xl border border-[#69816e] bg-[#324b36] p-8 sm:p-11">
      <h1 className="mb-5 text-3xl font-extrabold">تعيين كلمة مرور جديدة</h1>
      {valid ? <>
        <p className="mb-6 text-sm leading-8">أدخل كلمة مرور جديدة لا تقل عن 12 حرفًا. سيتم تسجيل الخروج من جلسات البريد السابقة.</p>
        <form method="post" action="/api/visitor/email/reset/confirm" className="space-y-4">
          <input type="hidden" name="token" value={token} />
          <label htmlFor="naga-new-password" className="block text-sm font-semibold">كلمة المرور الجديدة</label>
          <input id="naga-new-password" name="password" type="password" required minLength={12} maxLength={128}
            autoComplete="new-password"
            className="w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
          <button type="submit" className="w-full rounded-xl bg-[#ed8b52] px-6 py-4 font-bold text-[#222222]">
            تحديث كلمة المرور
          </button>
        </form>
      </> : <>
        <p role="alert" className="mb-6 leading-8">رابط الاستعادة غير صالح. اطلب رابطًا جديدًا.</p>
        <Link href="/forgot-password" className="underline underline-offset-4">طلب رابط جديد</Link>
      </>}
    </section>
  </main>;
}
