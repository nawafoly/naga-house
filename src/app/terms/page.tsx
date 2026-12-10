import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "شروط الاستخدام",
  description: "شروط استخدام NAGA HOUSE وتصفح الفعاليات وروابط الحجز الخارجية.",
};

export default function TermsPage() {
  return (
    <main dir="rtl" className="min-h-[70vh] bg-brand-ink px-5 py-16 text-brand-cream">
      <article className="mx-auto max-w-4xl space-y-8 rounded-3xl border border-brand-cream/15 bg-brand-green/20 p-7 sm:p-12">
        <header className="space-y-3">
          <p className="text-sm font-bold tracking-widest text-brand-orange">NAGA HOUSE · TERMS</p>
          <h1 className="text-3xl font-extrabold sm:text-5xl">شروط الاستخدام</h1>
          <p className="text-sm text-brand-cream/75">آخر تحديث: 10 ديسمبر 2026</p>
        </header>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">طبيعة الخدمة</h2>
          <p>تتيح NAGA HOUSE استكشاف فعاليات جدة وتصفّح معلوماتها ومواعيدها وروابط التذاكر. المنصة دليل للفعاليات وليست، ما لم يُذكر خلاف ذلك بصورة صريحة، الجهة المنظمة للفعالية أو مُصدر التذكرة أو بوابة الدفع.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">المواعيد والأسعار والحجوزات</h2>
          <p>نحرص على عرض المعلومات المستندة إلى مصادر الحجز المعتمدة، لكن المواعيد والأسعار والتوافر وسياسات الدخول قد تتغير لدى المنظم أو مزود التذاكر. تُعد التفاصيل النهائية على موقع الحجز الرسمي المرجع عند إتمام الشراء. لا تتم عمليات شراء التذاكر أو الدفع داخل NAGA HOUSE.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">الحسابات والأمان</h2>
          <p>يُرجى استخدام حسابك الشخصي وعدم مشاركة وسائل تسجيل الدخول أو محاولة الوصول إلى حسابات الآخرين أو لوحة إدارة الموقع دون تصريح. قد نوقف الجلسات أو الحسابات عند وجود نشاط ضار أو مخالفة واضحة للاستخدام المقبول.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">الروابط والمحتوى الخارجي</h2>
          <p>قد تتضمن صفحات الفعاليات صورًا توضيحية غير رسمية، ويُشار إليها عندما ينطبق ذلك. عند مغادرة المنصة إلى جهة التذاكر أو خدمة خارجية، تسري شروط وسياسات تلك الجهة على تعاملاتك معها.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">تعديل المعلومات والتواصل</h2>
          <p>قد نحدث محتوى الفعاليات أو وظائف المنصة أو هذه الشروط عندما يلزم ذلك. للاستفسارات المتعلقة بالمنصة تواصل معنا عبر <a href="mailto:housenaga95@gmail.com" dir="ltr" className="text-brand-orange underline underline-offset-4">housenaga95@gmail.com</a>.</p>
          <p>اطلع أيضًا على <Link href="/privacy" className="text-brand-orange underline underline-offset-4">سياسة الخصوصية</Link> لفهم طريقة التعامل مع بيانات حسابك.</p>
        </section>
      </article>
    </main>
  );
}
