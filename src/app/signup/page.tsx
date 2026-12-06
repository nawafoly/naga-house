import type { Metadata } from "next";
import Link from "next/link";
import { EmailSignupForm } from "@/features/visitors/components/email-signup-form";
import { publicEmailSignupEnabled } from "@/features/visitors/email-signup-policy";
import { redirect } from "next/navigation";
import { currentVisitor } from "@/features/visitors/server/google-auth";

export const metadata: Metadata = { title: "إنشاء حساب", robots: { index: false, follow: false } };
export default async function Signup() {
  let visitor = null;
  try { visitor = await currentVisitor(); } catch { /* Fail closed */ }
  if (visitor) redirect("/account");
  return <main dir="rtl" className="min-h-[80vh] bg-[#222222] px-5 py-16 text-[#f8eedb]">
    <section className="mx-auto max-w-lg rounded-3xl border border-[#69816e] bg-[#324b36] p-8 shadow-xl sm:p-11">
      <p className="mb-3 text-xs font-bold tracking-widest text-[#ed8b52]">NAGA HOUSE · MEMBERS</p>
      <h1 className="mb-3 text-3xl font-extrabold">إنشاء حساب</h1>
      <p className="mb-8 text-sm leading-8 text-[#f8eedb]/80">أنشئ حسابك باستخدام Google.</p>
      <a href="/api/visitor/google/start" className="block rounded-xl bg-[#ed8b52] px-6 py-4 text-center font-bold text-[#222222] hover:bg-[#f4aa80]">إنشاء حساب باستخدام Google</a>
      {publicEmailSignupEnabled ? <>
        <div className="my-7 flex items-center gap-4 text-sm text-[#f8eedb]/75"><span className="h-px flex-1 bg-[#f8eedb]/20"/><span>أو بالبريد الإلكتروني</span><span className="h-px flex-1 bg-[#f8eedb]/20"/></div>
        <EmailSignupForm />
      </> : <p className="mt-6 rounded-xl border border-[#f8eedb]/20 p-4 text-sm leading-7 text-[#f8eedb]/85">إنشاء حساب بالبريد الإلكتروني متوقف مؤقتًا حتى تجهيز إرسال رسائل التفعيل لجميع الزوار. يمكنك إنشاء حساب باستخدام Google.</p>}
      <p className="mt-7 text-center text-sm">لديك حساب؟ <Link href="/login" className="font-bold text-[#ed8b52] underline underline-offset-4">تسجيل الدخول</Link></p>
    </section>
  </main>;
}
