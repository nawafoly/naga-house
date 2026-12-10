import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "سياسة الخصوصية",
  description: "كيفية تعامل NAGA HOUSE مع بيانات الحسابات وتسجيل الدخول وروابط الحجز الخارجية.",
};

export default function PrivacyPage() {
  return (
    <main dir="rtl" className="min-h-[70vh] bg-brand-ink px-5 py-16 text-brand-cream">
      <article className="mx-auto max-w-4xl space-y-8 rounded-3xl border border-brand-cream/15 bg-brand-green/20 p-7 sm:p-12">
        <header className="space-y-3">
          <p className="text-sm font-bold tracking-widest text-brand-orange">NAGA HOUSE · PRIVACY</p>
          <h1 className="text-3xl font-extrabold sm:text-5xl">سياسة الخصوصية</h1>
          <p className="text-sm text-brand-cream/75">آخر تحديث: 10 ديسمبر 2026</p>
        </header>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">من نحن وما وظيفة المنصة؟</h2>
          <p>تساعد منصة NAGA HOUSE الزوار على اكتشاف فعاليات جدة والاطلاع على تفاصيلها، ثم الانتقال إلى مواقع بيع التذاكر المعتمدة لدى الجهات الخارجية لإكمال الحجز. لا نعالج مدفوعات التذاكر داخل NAGA HOUSE.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">البيانات التي نعالجها</h2>
          <p>عندما تستخدم تسجيل الدخول بواسطة Google، نحصل على معرّف حساب Google، وعنوان البريد الإلكتروني المؤكد، والاسم الظاهر وفق الأذونات المحددة لتسجيل الدخول (<span dir="ltr">openid email profile</span>). لا نطلب الوصول إلى رسائل Gmail أو ملفات Google Drive.</p>
          <p>إذا كانت لديك هوية سابقة مسجلة بالبريد الإلكتروني، فقد نحتفظ بالاسم والبريد وتجزئة كلمة المرور وعناصر التحقق أو استعادة الوصول؛ إنشاء حسابات بريد إلكتروني جديدة معطّل حاليًا. تحتفظ المنصة كذلك بسجلات جلسات الدخول، ومعرّفات الجلسات المجزّأة، وبعض سجلات محاولات الدخول الضرورية للحماية.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">لماذا نستخدم البيانات؟</h2>
          <p>نستخدم هذه المعلومات لإنشاء حسابك والتحقق من هويتك، وإدارة الجلسات والصلاحيات، وحماية حسابات المستخدمين ولوحة الإدارة، وتقديم الدعم عند التواصل معنا. لا نستخدم حساب Google للوصول إلى محتويات بريدك أو تنفيذ عمليات شراء باسمك.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">الجلسات والبنية التقنية</h2>
          <p>تستخدم المنصة ملفات تعريف ارتباط أساسية لتسجيل الدخول والتحقق من طلبات Google. تستمر جلسات الحسابات عادة لمدة تصل إلى سبعة أيام ما لم تسجّل خروجك أو تُلغَ الجلسة. تُحفظ بيانات التطبيق في قاعدة Cloudflare D1، وقد تعالج Cloudflare بيانات تقنية لازمة لتقديم الموقع وحمايته.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">روابط الحجز الخارجية</h2>
          <p>عند الضغط على «احجز الآن»، تنتقل إلى جهة حجز خارجية، مثل Platinumlist، وتخضع أي عملية دفع أو مشاركة معلومات إضافية لسياسة الخصوصية وشروط الجهة المعنية. ننصح بمراجعتها قبل الحجز.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">الاحتفاظ والطلبات المتعلقة بالبيانات</h2>
          <p>نحتفظ ببيانات الحسابات طالما كانت لازمة لتقديم الخدمة وحمايتها، أو لاستيفاء الالتزامات المطبقة. لطلب الوصول إلى بيانات حسابك أو تصحيحها أو حذفها، تواصل معنا عبر البريد أدناه. نراجع الطلبات ونتحقق من هوية صاحب الحساب قبل تنفيذ ما يحق له وفق القواعد المطبقة.</p>
        </section>
        <section className="space-y-3 leading-9">
          <h2 className="text-2xl font-bold">التواصل</h2>
          <p>للاستفسارات المتعلقة بالخصوصية: <a className="text-brand-orange underline underline-offset-4" href="mailto:housenaga95@gmail.com" dir="ltr">housenaga95@gmail.com</a>.</p>
          <p>يمكنك أيضًا الاطلاع على <Link href="/terms" className="text-brand-orange underline underline-offset-4">شروط الاستخدام</Link>.</p>
        </section>
      </article>
    </main>
  );
}
