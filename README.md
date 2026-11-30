# وجاهة · Wajaha

ثيم أزياء لمتاجر [سلة](https://salla.sa) بطابع تحريري فاخر: صور المنتجات أولاً، وتفاصيل مدروسة تقرّب العميل من قرار الشراء. مبني على محرك سلة الجديد **Twilight React** (`@salla.sa/twilight-theme-engine`) انطلاقاً من ثيم رائد الرسمي.

An editorial, premium fashion theme for Salla stores, built on the Twilight React engine.

- خطة المميزات والمراحل: [ROADMAP.md](./ROADMAP.md)
- قواعد العمل على الكود (للمطورين ومساعدي الذكاء الاصطناعي): [AGENTS.md](./AGENTS.md)

## الهوية البصرية

| العنصر | القيمة |
| --- | --- |
| الخلفية | عاجي `#FBF9F6` |
| النصوص | حبر `#171513`، ثانوي `#3F3A35`، خافت `#6B655E` |
| الخطوط الفاصلة | `#E7E1D7` |
| لمسة اللون | رملي ذهبي `#A8865B` (للزخرفة فقط، ليس للنص) |
| التخفيضات | `#9B2C2C` |
| الزوايا | شبه حادة: 2px (حد أقصى 6px) |
| الرماديات | درجات دافئة (Tailwind `stone`) بدل الرمادي البارد |

لون الأزرار الرئيسي يبقى لون التاجر (`--color-primary`) من لوحة التحكم. ألوان النصوص مختارة لتحقق تباين WCAG AA، لأن سلة تشترط 90+ في الإتاحة.

أماكن الملفات:

- المتغيرات: `app/styles/01-settings/wajaha.scss`
- طبقة الهوية: `app/styles/04-components/wajaha.scss`، وتُحمَّل آخر شيء في `app.scss` و`critical.scss` و`critical-product.scss`
- Tailwind: `tailwind.config.cjs`، وفيه الألوان `canvas`، `ink`، `muted`، `line`، `accent`، `sale` والزوايا

نضيف شكل وجاهة في طبقة مستقلة بدل التعديل داخل ملفات رائد، عشان يسهل دمج تحديثات المحرك والثيم الأساسي.

## بطاقة المنتج

بطاقة وجاهة الخاصة في `app/components/product/WajahaCard.tsx`، وتنسيقها في `app/styles/04-components/product-card.scss`. تُسجَّل في `app/router.tsx` مكان بطاقة المحرك (`register` ثم `override` على `product:card`)، فتظهر في كل قوائم المنتجات وأقسام الصفحة الرئيسية.

- الصورة بنسبة إعداد التاجر (3:4 افتراضياً)، وشارات الخصم ونفاد الكمية وعنوان العرض عليها
- بالماوس: زر السلة والمفضلة يطلعون عند المرور، والصورة الثانية تظهر. الصورة الثانية مو موجودة في بيانات القوائم، فتنجلب من تفاصيل المنتج عند أول مرور فقط
- في الجوال: زر السلة تحت السعر، والمفضلة ظاهرة دائماً
- إعدادات التاجر: `product_card_hover_image` و `product_card_show_brand` و `product_card_quick_view`
- العرض السريع: `app/components/product/QuickView.tsx`، يستخدم نموذج صفحة المنتج نفسه (`AddToCartForm`)، وتنسيقه في `quick-view.scss`
- تحافظ على `#product-card-<id>` و `.s-product-card-entry` و `.s-product-card-wishlist-btn[data-id]` لأن تطبيقات سلة تعتمد عليها

## الهيدر

`app/components/layout/Header.tsx` و `HeaderMainMenu.tsx`، وتنسيق وجاهة في `app/styles/04-components/header-wajaha.scss` (يُحمَّل بعد `header.scss`).

- الكمبيوتر: حقل بحث، ثم الشعار في الوسط، ثم الحساب والمفضلة والسلة. القائمة في سطر خاص تحتها في التخطيط الافتراضي
- القائمة الكبيرة: تصنيف له أقسام فرعية يفتح أعمدة بعناوين، وصورة التصنيف من منشئ القوائم تظهر كبطاقة، والمنتجات المميزة ببطاقة وجاهة
- الجوال: الشريط الأصلي (قائمة، شعار، أيقونات) بألوان وجاهة، والتنقل من الشريط السفلي

## الفوتر

`app/components/layout/Footer.tsx` (نسخة معدّلة من فوتر المحرك، انظر `FORKS.md`)، وتنسيقه في `app/styles/04-components/footer-wajaha.scss`.

- شريط الهوية في الوسط، ثم أعمدة بعناوين صغيرة، ثم الحقوق وطرق الدفع
- الألوان من `footer_is_dark`: حبر داكن (افتراضي) أو رملي فاتح
- في الجوال ما يظهر فوتر الصفحة، وعناصره داخل نافذة "حسابي" من الشريط السفلي

## أقسام الصفحة الرئيسية

- قسم وجاهة الخاص "تخفيض لفترة محدودة": `app/components/home/FlashDiscount.tsx` و `app/lib/flashDiscount.ts`، ومعرّف في `twilight.json` باسم `home.flash-discount`
- شكل وجاهة لأقسام رائد والمحرك في `app/styles/04-components/home-wajaha.scss` (يُحمَّل بعد `home-blocks.scss`)

## السلة الجانبية

`app/components/cart/SideCart.tsx` و `app/lib/sideCart.ts`، وتنسيقها في `side-cart.scss`. تُركَّب في `body:end` من `app/hooks/index.tsx` لما يكون `cart_drawer` شغّال، وأيقونة السلة في الهيدر تفتحها عبر `openSideCart()`.

## الإعدادات الافتراضية لوجاهة

- تخطيط الهيدر: الافتراضي (قائمة أفقية كاملة جاهزة للقائمة الكبيرة)
- صورة بطاقة المنتج: طولية 3:4
- المنتجات الثابتة في الرئيسية: بطاقات طولية
- خيارات المنتج: ظاهرة كاملة (مو مطوية)، والمقاسات أزرار (`product_options_buttons`)، وتنسيقها في `options-wajaha.scss`
- الشريط العلوي: فاتح، والهيدر ثابت عند التمرير

## التشغيل

تحتاج Node 22.22.2+ (أو 24.15+) و pnpm 10.

```bash
pnpm install
pnpm dev            # أو: salla theme dev
```

المتجر يفتح على `http://localhost:5173/ar` (عربي) و `/en` (إنجليزي).

| الأمر | الوظيفة |
| --- | --- |
| `pnpm dev` | سيرفر التطوير |
| `pnpm build` | بناء الإنتاج |
| `pnpm typecheck` | فحص TypeScript |
| `pnpm test` | الاختبارات (Vitest) |
| `pnpm check:manifest` | التحقق من `twilight.json` |

## قبل النشر

هذي الحقول في `twilight.json` لسا على قيم ثيم رائد، وتتحدث لما يُنشأ الثيم في بوابة الشركاء:

- `repository`: ريبو الثيم اللي تنشئه البوابة
- `author_email` و `support_url`: بيانات دعم وجاهة

باقي متطلبات النشر في قسم "جاهزية النشر" في [ROADMAP.md](./ROADMAP.md).

سلة تبني الثيم وتنشره من الريبو مباشرة، فما فيه أي إعدادات نشر داخل المشروع.
