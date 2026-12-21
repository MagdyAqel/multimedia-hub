# الأمان وصلاحيات الوصول

تتحقق Supabase Auth من الهوية وتحفظ كلمات المرور وتدير الجلسات والاستعادة. يقرأ تطبيق المتصفح عنوان Supabase ومفتاحه العام. تعتمد صلاحية الطلب على JWT وسياسة قاعدة البيانات. تتعامل واجهة الإدارة مع مسار محمي ويُفرّغ التطبيق ذاكرة استعلاماته عند تبديل الحساب.

## نموذج الصلاحيات الحالي

| الحساب | الوصول |
| --- | --- |
| الزائر | المساقات والموارد المنشورة والصفحات العامة |
| الطالب | المحتوى المنشور ومحاولاته ومحفوظاته وملفه الشخصي |
| المدير الحالي `admin` | المحتوى والتحليلات وإدارة المستخدمين وفق سياسات القاعدة الحالية |

يُنشأ الحساب بدور طالب. يستطيع الطالب تعديل حقول ملفه المسموح بها. تغيير الدور يتم بواسطة دالة تتحقق من صلاحية المستدعي. معاينة المشرف لواجهة الطالب تفتح لوحة حسابه نفسه، وتظل استعلامات Supabase خاضعة لصلاحية حسابه الفعلية.

تطبق الترحيلات RLS على جداول التطبيق العامة وسياسات مستقلة على التخزين الخاص. تستخدم الملفات روابط قصيرة العمر. يتحقق الخادم من ملكية المحاولة ويصحح الاختبارات. تحفظ مفاتيح الإجابات في قاعدة البيانات وتُحجب عن طلبات الطالب أثناء الامتحان. تشمل الاختبارات المحلية طلبات مباشرة إلى القاعدة لفحص العزل ورفض تصعيد الدور، كما تتحقق اختبارات المتصفح من الحراسة وتدفق تسجيل الدخول.

## متطلبات القبول قبل النشر

- فصل مشرف المحتوى عن مدير المنصة في الترحيلات والسياسات ودوال الإدارة، مع حصر تغيير الأدوار في مدير المنصة.
- فرض MFA والتحقق من مستوى المصادقة على الخادم، وتسجيل العمليات الإدارية الحساسة دون تخزين أسرار أو محتوى شخصي.
- إبقاء بيانات الطالب التنظيمية والعلامات والمحادثات خاصة بصاحبها. إتاحة إحصاءات إدارية مجمعة بالقدر اللازم فقط.
- اختبار مصفوفة وصول API بحسابين طلابيين وحسابي الإدارة، بما فيها تبديل معرّفات السجلات، وتقوية حدود الطلبات والرفع، والتحقق من مخاطر XSS وحقن SQL.
- فحص صلاحيات كل مصدر تُعيده آلية RAG، والتحقق من المدخلات والمخرجات في خادم التكامل، وحجب مفاتيح المزود ومفاتيح الإجابات.

## Profile identity

The `profile_identity` table has owner-only RLS, including for accounts with the legacy admin role. The authenticated save RPC runs with caller privileges and updates the display name and identity in one transaction. A database constraint enforces a case-normalized unique username; the save reports conflicts without returning a matching account. Profile discovery and invitations require separate authorization before those features are enabled.

Study tools use owner-only RLS for grade sheets and focus history. Focus inserts use an account-scoped session key so retries cannot duplicate the history entry. These are personal planning records and do not modify server-graded quiz results.
