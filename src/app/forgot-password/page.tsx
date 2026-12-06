import type { Metadata } from "next";
import Link from "next/link";
import { RecoveryRequestForm } from "@/features/visitors/components/recovery-request-form";

export const metadata: Metadata = {
  title: "استعادة حساب NAGA HOUSE",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ForgotPasswordPage() {
  return <main dir="rtl" className="min-h-[75vh] bg-[#222222] px-5 py-16 text-[#f8eedb]">
    <section className="mx-auto max-w-lg rounded-3xl border border-[#69816e] bg-[#324b36] p-8 sm:p-11">
      <h1 className="mb-5 text-3xl font-extrabold">استعادة كلمة المرور</h1>
      <p className="mb-7 text-sm leading-8">سنرسل رابط استعادة إلى البريد المرتبط بحساب NAGA HOUSE. يمكن استخدامه أيضًا لاسترداد تسجيل لم يتم تأكيده.</p>
      <RecoveryRequestForm />
      <p className="mt-7 text-sm"><Link href="/login" className="underline underline-offset-4">العودة إلى تسجيل الدخول</Link></p>
    </section>
  </main>;
}
