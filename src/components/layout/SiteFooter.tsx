import Link from "next/link";

export function SiteFooter() {
  return (
    <footer dir="rtl" className="border-t border-brand-cream/15 bg-brand-ink text-brand-cream">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-5 py-8 text-sm sm:px-8 lg:flex-row lg:items-center lg:justify-between">
        <p className="font-semibold">NAGA HOUSE <span className="mr-2 font-normal text-brand-cream/60">دليل فعاليات جدة</span></p>
        <nav aria-label="روابط الخصوصية والدعم" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-brand-cream/80">
          <Link className="hover:text-brand-orange focus-visible:underline" href="/privacy">سياسة الخصوصية</Link>
          <Link className="hover:text-brand-orange focus-visible:underline" href="/terms">شروط الاستخدام</Link>
          <a className="hover:text-brand-orange focus-visible:underline" href="mailto:housenaga95@gmail.com">التواصل</a>
        </nav>
        <p className="text-brand-cream/60">يُستكمل الحجز لدى منصة التذاكر الخارجية.</p>
      </div>
    </footer>
  );
}
