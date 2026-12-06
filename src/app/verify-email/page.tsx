import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "تأكيد البريد الإلكتروني",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function VerifyEmail({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const valid = typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);

  return (
    <main dir="rtl" className="min-h-[75vh] bg-[#222222] px-5 py-16 text-[#f8eedb]">
      <section className="mx-auto max-w-lg rounded-3xl border border-[#69816e] bg-[#324b36] p-8 sm:p-11">
        <h1 className="mb-5 text-3xl font-extrabold">تأكيد البريد الإلكتروني</h1>
        {valid ? (
          <>
            <p className="mb-6 leading-8">لتفعيل حساب NAGA HOUSE، أدخل كلمة المرور التي اخترتها عند التسجيل ثم اضغط تأكيد.</p>
            <form method="post" action="/api/visitor/email/verify">
              <input type="hidden" name="token" value={token} />
              <label htmlFor="naga-verify-password" className="mb-2 block text-sm font-semibold">كلمة المرور</label>
              <input id="naga-verify-password" name="password" type="password" autoComplete="current-password" required minLength={12} maxLength={128} className="mb-5 w-full rounded-xl border border-[#f8eedb]/30 bg-[#222222] p-3 text-[#f8eedb]" />
              <button type="submit" className="w-full rounded-xl bg-[#ed8b52] px-6 py-4 font-bold text-[#222222]">
                تأكيد البريد
              </button>
            </form>
          </>
        ) : (
          <p role="alert" className="leading-8">رابط التأكيد غير صالح. اطلب رابطًا جديدًا.</p>
        )}
      </section>
    </main>
  );
}
