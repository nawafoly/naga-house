# NAGA HOUSE — تسليم النسخة التشغيلية / Functional handoff

**تاريخ التسليم:** 10 ديسمبر 2026 — توقيت السعودية
**نوع التسليم:** نسخة Production منشورة وعاملة يمكن عرضها واختبارها الآن، مع متطلبات إطلاق تجاري عامة موثقة بوضوح.

## روابط التسليم

- **الموقع المنشور (Production):** https://naga-house.housenaga95.workers.dev
- **الفعاليات المنشورة:** https://naga-house.housenaga95.workers.dev/events
- **لوحة الإدارة:** https://naga-house.housenaga95.workers.dev/admin
- **تسجيل دخول الزوار:** https://naga-house.housenaga95.workers.dev/login
- **الخصوصية:** https://naga-house.housenaga95.workers.dev/privacy
- **شروط الاستخدام:** https://naga-house.housenaga95.workers.dev/terms
- **التجربة Staging المستقلة:** https://naga-house-staging.housenaga95.workers.dev
- **المصدر:** https://github.com/nawafoly/naga-house/tree/fix/email-verification-20261206
- **PR مفتوح للمراجعة ولم يُدمج مع main:** https://github.com/nawafoly/naga-house/pull/25

## نتائج قبول موثقة

- **Production Worker `naga-house` يعمل** على Cloudflare Workers، مربوط بقاعدة بيانات Production D1 المستقلة `6eef5aff-5045-4c4c-b2ce-bb7b41b9dbc1`. قاعدة Staging مستقلة: `403eb830-9185-46d3-96eb-d004e0fb563d`.
- **D1 `PRAGMA quick_check=ok`**، وجميع migrations مطبقة؛ آخر تحقق: **مدير واحد** و**فعالية واحدة منشورة**.
- **الفحص الآلي العام 12/12 ناجح:** الصفحة الرئيسية، الفعاليات، التصنيفات، الصفحات القانونية، تسجيل الدخول، حماية الإدارة، تفاصيل الفعالية، ومسارات بدء Google OAuth. آخر فحص على جهاز المالك أظهر `PRODUCTION_TECHNICAL_ACCEPTANCE_PASSED`.
- **دخول المدير Google OAuth فعليًا ناجح**، لوحة الإدارة تعمل بصلاحية `owner`.
- **دخول الزائر بحساب Google مستقل فعليًا ناجح** حسب تأكيد المالك يوم 10 ديسمبر الساعة 14:00 بتوقيت السعودية تقريبًا؛ الوصول للإدارة بالحساب غير المخول مرفوض، وتظهر رسالة «هذا الحساب غير مصرح له بدخول إدارة NAGA HOUSE».
- **فعالية واحدة منشورة:** حفل عشاء رأس السنة في ريكسوس أبحر جدة، **31 ديسمبر 2026 الساعة 7 مساءً**، السعر يبدأ من **299 ريال**. تفاصيلها العامة تعمل، وزر «احجز الآن» نُقر فعليًا وأدى إلى **Platinumlist الرسمي**: https://jeddah.platinumlist.net/ar/event-tickets/110469/new-year-gala-dinner-at-rixos-abhur . المنصة لا تعالج دفع التذاكر.
- **عرض الجوال** ومحتوى الفعالية وعناصر التنقل عاينها المالك بالصور، مع ملاحظة أن بعض صور الجوال كانت من Staging، بينما اختبارات الدخول/النشر تمّت على Production.
- لا حاجة إلى **إعادة نشر، تغيير OAuth Secret، استيراد المسودات، أو إعادة تشغيل release-production-safe.ps1 -Deploy** لتسليم النسخة الحالية.

## حدود هذا التسليم — متطلبات إطلاق عام لاحقة

1. **لا يوجد إثبات لدومين مستقل مملوك ومربوط خصيصًا لـ NAGA HOUSE.** لذلك اعتمدنا مؤقتًا رابط Cloudflare `workers.dev` دون شراء دومين أو تكاليف جديدة. توصي Cloudflare باستخدام Custom Domain أو Route للمواقع الإنتاجية المهمة.
2. **Google OAuth: مشروع Google ما زال External / Testing** حسب آخر معاينة. التطبيق يطلب نطاقات الهوية الأساسية `openid email profile` فقط. تذكر مستندات Google الرسمية استثناءً يسمح بمستخدمي Google خارج قائمة Test users لهذه النطاقات فقط، وقد نجح اختبار حساب مستقل. لكن الانتقال إلى *Published*، والتحقق من العلامة التجارية، وملكية نطاق الصفحة الرئيسية، وسياسات Google، ليست مهامًا منجزة بعد.
3. **محركات البحث:** يستمر `X-Robots-Tag: noindex, nofollow` عمدًا على صفحات HTML العامة أثناء التسليم التجريبي. لذا لا نقول إنه جاهز لفهرسة Google، رغم عمل الموقع وزياراته المباشرة.
4. **المحتوى القانوني:** سياسة الخصوصية وشروط الاستخدام منشورتان كمسودتين عمليتين تحتاجان مراجعة واعتماد مالك الموقع قبل اعتماد إعلان تجاري رسمي.
5. **البيانات القديمة:** لم تُنقل حسابات Staging أو البيانات القديمة إلى قاعدة Production الجديدة. تم استيراد ونشر فعالية واحدة معتمدة فقط. لا تخلط قواعد الإنتاج والتجربة ولا تستبدل القديمة.
6. **البريد الإلكتروني:** لا يوجد نطاق مرسل مثبت لإرسال رسائل التسجيل العام، لذلك لا تعتبر خدمة البريد/كلمة المرور العامة جاهزة. دخول Google يعمل.
7. **المصدر:** العمل الأخير محفوظ بفرع `fix/email-verification-20261206`، وليس مدمجًا إلى `main` أو منشورًا كتاغ إصدار. عند التسليم التطويري، يُنقل الفرع/PR مع هذا التقرير ولا ينبغي الادعاء بأن `main` مطابق للإنتاج.

## أدلة قبول ومصادر رسمية

- سجل التسليم التقني المتدرج: [DELIVERY-2026-12-10.md](DELIVERY-2026-12-10.md)
- Production smoke CI: https://github.com/nawafoly/naga-house/actions/runs/48556062535
- Cloudflare route guidance: https://developers.cloudflare.com/workers/configuration/routing/
- Google basic OAuth scopes / Testing exception: https://developers.google.com/identity/protocols/oauth2/production-readiness/overview
- Google verified-domain guidance: https://developers.google.com/identity/protocols/oauth2/production-readiness/policy-compliance

**القرار:** النسخة الحالية **جاهزة للتسليم والعرض والتقييم المباشر اليوم** عبر رابط Production أعلاه، مع عدم إعلان اكتمال الإطلاق التجاري العام أو التحقق من النطاق والهوية أو الفهرسة.
