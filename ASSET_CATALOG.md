# فهرس الأصول الموحّد والمحقق — مشروع محارب الصحراء (Desert Warrior)

تم إكمال الجرد الفعلي لجميع ملفات المشروع وتوحيد الفهرس بإزالة **التكرار من الفهرس فقط** (دون حذف أي ملف أصلي)، والتحقق من بنية كل GLB وخامات PBR داخل `public/`.

- **إجمالي ملفات الأصول المفحوصة في الجذر:** 309
- **الملفات الفريدة (بعد إزالة التكرار من الفهرس فقط):** 210
- **النسخ المكررة المطابقة (MD5):** 99 (محفوظة على القرص دون حذف)
- **ملفات الخامات الفارغة (0 بايت في `/textures/`):** 13 ملف — تم تعويضها بـ **24 خريطة PBR حقيقية محققة** داخل `/public/models/worlds/abandoned_city/tex/` و`/public/models/worlds/urban_base/tex/`.
- **حالة المهمة الأولى (المدينة المهجورة):** جاهزة ومحملة فعلياً عبر `public/models/worlds/abandoned_city/` مع فك ضغط KTX2/Basis وMeshopt محلياً عبر `/public/basis/`.

## المباني (Buildings) — 29 فريد (2 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Military+Base-1.3ds` | `.3ds` | 8.76 MB | — | يحتاج تصدير خارجي (Blender/UE) |
| `Military+Base-1.mtl` | `.mtl` | 13.5 KB | — | ملف مصدر صالح |
| `Military+Base.mtl` | `.mtl` | 13.5 KB | — | ملف مصدر صالح |
| `abandoned-apartment-building.glb` | `.glb` | 3.20 MB | 19,404 | جاهز ومحقق في public/ |
| `agra-fort-1.glb` | `.glb` | 2.67 MB | 19,332 | صالح للويب (غير مستخدم بعد) • مهمة مستقبلية: ruins |
| `apartment-block-v2-lod0 (1).glb` | `.glb` | 1.17 MB | 53,690 | صالح (KTX2/Meshopt — غير منسوخ) |
| `building-a.fbx` | `.fbx` | 76.9 KB | — | جاهز ومحقق في public/ |
| `castle-keep-v2-lod0.glb` | `.glb` | 3.60 MB | 31,902 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `chicken-coop-v2-lod0 (1).glb` | `.glb` | 0.53 MB | 1,124 | صالح (KTX2/Meshopt — غير منسوخ) |
| `classroom-v2-lod0.glb` | `.glb` | 2.66 MB | 37,320 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `cleanroom-airlock-v1-lod0 (2).glb` | `.glb` | 2.09 MB | 19,842 | صالح (KTX2/Meshopt — غير منسوخ) |
| `coaster-loading-station-v1-lod0 (2).glb` | `.glb` | 1.47 MB | 16,656 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `coaster-track-crest-v1-lod0.glb` | `.glb` | 0.98 MB | 3,560 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `coaster-track-drop-v1-lod0 (1).glb` | `.glb` | 1.01 MB | 5,248 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `coaster-track-lift-hill-v1-lod0.glb` | `.glb` | 1.18 MB | 8,716 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `coaster-track-straight-8-m-v1-lod0 (1).glb` | `.glb` | 0.95 MB | 2,136 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `coaster-track-vertical-loop-v1-lod0 (1).glb` | `.glb` | 1.21 MB | 15,608 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `commercial-range-v1-lod0.glb` | `.glb` | 1.21 MB | 12,986 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `dungeon-ceiling-vault-v1-lod0 (1).glb` | `.glb` | 1.00 MB | 10,590 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-hanging-cage-v1-lod0 (2).glb` | `.glb` | 0.16 MB | 3,568 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-oak-door-v1-lod0.glb` | `.glb` | 0.42 MB | 1,588 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-pit-edge-v1-lod0 (1).glb` | `.glb` | 0.87 MB | 8,782 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-spike-trap-v1-lod0 (1).glb` | `.glb` | 0.90 MB | 4,264 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-stone-stairs-v1-lod0.glb` | `.glb` | 1.14 MB | 22,170 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `ferris-wheel-v2-lod0-1.glb` | `.glb` | 1.79 MB | 34,664 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `fps-buildings-env-kit-main_30mo.zip` | `.zip` | 26.80 MB | — | أرشيف محفوظ |
| `lighthouse-v2-lod0-1.glb` | `.glb` | 2.67 MB | 19,140 | صالح (KTX2/Meshopt — غير منسوخ) |
| `military-checkpoint (1).glb` | `.glb` | 2.64 MB | 18,734 | صالح للويب (غير مستخدم بعد) |
| `mint-night-abandoned-apartment-building-1.glb` | `.glb` | 3.17 MB | 19,404 | صالح للويب (غير مستخدم بعد) |

## الأرضيات (Floors & Terrain) — 1 فريد (0 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `red_brick_floor_2k.blend.zip` | `.zip` | 16.37 MB | — | أرشيف محفوظ |

## الجدران والأنقاض (Walls & Ruins) — 23 فريد (1 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Ruin-1.obj` | `.obj` | 0.50 MB | — | جاهز ومحقق في public/ |
| `Ruin.FBX` | `.fbx` | 0.24 MB | — | ملف مصدر صالح |
| `Ruin.mtl` | `.mtl` | 2.4 KB | — | ملف مصدر صالح |
| `War_ruintextures.rar` | `.rar` | 3.46 MB | — | يحتاج تصدير خارجي (Blender/UE) |
| `blacksmith-forge-v1-lod0 (1)-1.glb` | `.glb` | 1.77 MB | 9,334 | صالح (KTX2/Meshopt — غير منسوخ) |
| `boiler-room-v1-lod0-1.glb` | `.glb` | 2.37 MB | 32,836 | صالح (KTX2/Meshopt — غير منسوخ) |
| `bored-metro-tunnel-curve-right-v1-lod0-1.glb` | `.glb` | 1.21 MB | 12,772 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: maze |
| `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` | `.glb` | 2.47 MB | 3,038 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: maze |
| `castle-curtain-wall-corner-turret-v1-lod0.glb` | `.glb` | 1.83 MB | 2,112 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `castle-curtain-wall-end-cap-v1-lod0.glb` | `.glb` | 1.27 MB | 1,138 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `castle-curtain-wall-stairs-v1-lod0.glb` | `.glb` | 1.32 MB | 4,248 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `castle-curtain-wall-step-down-v1-lod0.glb` | `.glb` | 1.24 MB | 1,472 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `castle-curtain-wall-step-up-v1-lod0.glb` | `.glb` | 1.24 MB | 1,514 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `castle-curtain-wall-straight-v1-lod0.glb` | `.glb` | 1.23 MB | 1,344 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `covered-wooden-bridge-v1-lod0 (1).glb` | `.glb` | 2.31 MB | 12,310 | صالح (KTX2/Meshopt — غير منسوخ) |
| `dungeon-wall-arch-v1-lod0.glb` | `.glb` | 0.89 MB | 10,684 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-wall-corner-outer-v1-lod0.glb` | `.glb` | 0.66 MB | 2,288 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `dungeon-wall-end-cap-v1-lod0 (1)-1.glb` | `.glb` | 0.68 MB | 3,354 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `elevated-expressway-sound-barrier-v1-lod0-1.glb` | `.glb` | 0.88 MB | 6,380 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `elevated-expressway-straight-v1-lod0 (1)-1.glb` | `.glb` | 0.82 MB | 3,056 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `mossy_stone_wall_2k.blend` | `.blend` | 0.0 KB | — | فارغ (0 بايت) |
| `rustic_stone_wall_2k.blend` | `.blend` | 0.0 KB | — | فارغ (0 بايت) |
| `war_ruin_usd.zip` | `.zip` | 4.08 MB | — | أرشيف محفوظ |

## الصخور (Rocks & Boulders) — 4 فريد (1 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `cratered-stony-asteroid-v1-lod0 (1).glb` | `.glb` | 0.45 MB | 8,000 | صالح (KTX2/Meshopt — غير منسوخ) |
| `rocks_ground_06_2k.blend.zip` | `.zip` | 20.56 MB | — | أرشيف محفوظ |
| `rocky_terrain_02_4k.blend` | `.blend` | 0.0 KB | — | فارغ (0 بايت) |
| `weathered-boulder.glb` | `.glb` | 0.70 MB | 14,844 | جاهز ومحقق في public/ |

## الجبال والتلال (Mountains & Cliffs) — 3 فريد (2 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `cliff-face-v1-lod0.glb` | `.glb` | 2.59 MB | 35,999 | صالح (KTX2/Meshopt — غير منسوخ) |
| `mountain-peak-v1-lod0.glb` | `.glb` | 2.09 MB | 39,999 | جاهز ومحقق في public/ |
| `mountain-ridge-v1-lod0 (2).glb` | `.glb` | 1.37 MB | 39,999 | جاهز ومحقق في public/ |

## السيارات المدنية (Cars) — 10 فريد (3 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `blue-wedge-sports-coupe-optimized-1.glb` | `.glb` | 2.07 MB | 730,268 | صالح للويب (غير مستخدم بعد) • مهمة مستقبلية: modern_city |
| `bumper-cars-v2-lod0-1.glb` | `.glb` | 2.75 MB | 42,668 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `burnt-truck-cab-v1-lod0 (1)-1.glb` | `.glb` | 2.16 MB | 20,242 | صالح (KTX2/Meshopt — غير منسوخ) |
| `city-bicycle-v1-lod0.glb` | `.glb` | 2.82 MB | 45,924 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `city-bus-v1-lod0.glb` | `.glb` | 0.61 MB | 34,909 | جاهز ومحقق في public/ |
| `city-taxi-v1-lod0.glb` | `.glb` | 0.61 MB | 33,282 | جاهز ومحقق في public/ |
| `classic-coupe-v1-lod0 (1).glb` | `.glb` | 1.44 MB | 45,266 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `delivery-van-v1-lod0.glb` | `.glb` | 0.58 MB | 31,254 | جاهز ومحقق في public/ |
| `green-caf-racer-motorcycle.glb` | `.glb` | 0.89 MB | 25,288 | صالح للويب (غير مستخدم بعد) |
| `muscle-car-v1-lod1-1.glb` | `.glb` | 0.30 MB | 12,555 | صالح (KTX2/Meshopt — غير منسوخ) |

## الآليات العسكرية والمركبات الثقيلة (Military Vehicles) — 14 فريد (1 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `armored-black-suv.glb` | `.glb` | 2.02 MB | 19,086 | جاهز ومحقق في public/ |
| `armored-security-van.glb` | `.glb` | 2.61 MB | 19,306 | صالح للويب (غير مستخدم بعد) |
| `armoured-scrap-truck-v1-lod0-1.glb` | `.glb` | 2.12 MB | 28,624 | صالح (KTX2/Meshopt — غير منسوخ) |
| `baggage-tractor-v1-lod0.glb` | `.glb` | 2.69 MB | 30,672 | صالح (KTX2/Meshopt — غير منسوخ) |
| `battle-tank.glb` | `.glb` | 1.87 MB | 23,852 | صالح للويب (غير مستخدم بعد) |
| `blasthole-drill-rig-v1-lod0-1.glb` | `.glb` | 5.60 MB | 40,066 | صالح (KTX2/Meshopt — غير منسوخ) |
| `bronze-field-cannon-v1-lod0 (1)-1.glb` | `.glb` | 0.90 MB | 7,844 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `covered-freight-wagon-v1-lod0.glb` | `.glb` | 2.48 MB | 42,980 | صالح (KTX2/Meshopt — غير منسوخ) |
| `derelict-railcar-v1-lod0.glb` | `.glb` | 2.22 MB | 62,394 | صالح (KTX2/Meshopt — غير منسوخ) |
| `diesel-locomotive-v1-lod0.glb` | `.glb` | 2.59 MB | 61,808 | صالح (KTX2/Meshopt — غير منسوخ) |
| `excavator-v1-lod0-1.glb` | `.glb` | 2.57 MB | 23,306 | صالح (KTX2/Meshopt — غير منسوخ) |
| `main-battle-tank-v1-lod0.glb` | `.glb` | 1.96 MB | 63,420 | صالح (KTX2/Meshopt — غير منسوخ) |
| `stealth-fighter-v1-lod0.glb` | `.glb` | 1.67 MB | 40,467 | صالح (KTX2/Meshopt — غير منسوخ) |
| `utility-helicopter-v1-lod0.glb` | `.glb` | 3.11 MB | 72,116 | صالح (KTX2/Meshopt — غير منسوخ) |

## الأشجار والنباتات (Trees & Vegetation) — 10 فريد (0 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `apple-tree-v1-lod0 (1).glb` | `.glb` | 2.86 MB | 42,582 | صالح (KTX2/Meshopt — غير منسوخ) |
| `aspen-v1-lod0-1.glb` | `.glb` | 1.34 MB | 20,358 | صالح (KTX2/Meshopt — غير منسوخ) |
| `bald-cypress-v1-lod0 (1)-1.glb` | `.glb` | 3.74 MB | 67,200 | صالح (KTX2/Meshopt — غير منسوخ) |
| `bamboo-clump-v1-lod0-1.glb` | `.glb` | 2.07 MB | 43,658 | صالح (KTX2/Meshopt — غير منسوخ) |
| `cattail-clump-v1-lod0 (1).glb` | `.glb` | 0.53 MB | 12,814 | صالح (KTX2/Meshopt — غير منسوخ) |
| `cattail-shoreline-strip-v1-lod0.glb` | `.glb` | 0.69 MB | 17,672 | صالح (KTX2/Meshopt — غير منسوخ) |
| `coconut-palm-tree.glb` | `.glb` | 3.46 MB | 19,584 | صالح للويب (غير مستخدم بعد) |
| `creeping-ivy-v1-lod0 (1).glb` | `.glb` | 0.53 MB | 8,672 | صالح (KTX2/Meshopt — غير منسوخ) |
| `italian-cypress-tree (1).glb` | `.glb` | 2.66 MB | 18,498 | صالح للويب (غير مستخدم بعد) |
| `old-oak-tree.glb` | `.glb` | 3.58 MB | 19,190 | صالح للويب (غير مستخدم بعد) |

## أبراج المراقبة (Watchtowers) — 1 فريد (1 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `watchtower-scrap-v1-lod0.glb` | `.glb` | 2.02 MB | 40,840 | جاهز ومحقق في public/ |

## الحواجز والصناديق وأثاث الشارع (Barriers & Cover Props) — 20 فريد (4 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Rail-A.obj` | `.obj` | 26.2 KB | — | ملف مصدر صالح |
| `Rail-B-short.fbx` | `.fbx` | 39.3 KB | — | ملف مصدر صالح |
| `Textures_Barricade_30mo-1.zip` | `.zip` | 19.59 MB | — | أرشيف محفوظ |
| `ammo-can-v1-lod0 (1)-1.glb` | `.glb` | 0.86 MB | 10,472 | صالح (KTX2/Meshopt — غير منسوخ) |
| `balinese-split-gate-1.glb` | `.glb` | 3.19 MB | 18,722 | صالح للويب (غير مستخدم بعد) • مهمة مستقبلية: ruins |
| `castle-gatehouse.glb` | `.glb` | 2.87 MB | 19,900 | صالح للويب (غير مستخدم بعد) • مهمة مستقبلية: ruins |
| `catch-fence-v1-lod0.glb` | `.glb` | 0.37 MB | 1,092 | جاهز ومحقق في public/ |
| `cemetery-fence-v1-lod0 (1).glb` | `.glb` | 0.73 MB | 3,536 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `cemetery-gate-v1-lod0 (1).glb` | `.glb` | 1.34 MB | 14,508 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: dungeon |
| `city-litter-bin-v1-lod0 (1).glb` | `.glb` | 6.28 MB | 56,790 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: modern_city |
| `clipped-hedge-end-v1-lod0 (1).glb` | `.glb` | 1.53 MB | 1,918 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: maze |
| `clipped-hedge-gap-v1-lod0.glb` | `.glb` | 1.52 MB | 1,564 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: maze |
| `corrugated-sheet-barricade-fence-v1-lod0 (1).glb` | `.glb` | 1.06 MB | 3,464 | صالح (KTX2/Meshopt — غير منسوخ) |
| `double-traffic-mirror-post-v1-lod0.glb` | `.glb` | 0.25 MB | 2,788 | جاهز ومحقق في public/ |
| `dumpster-v1-lod0.glb` | `.glb` | 1.07 MB | 9,452 | جاهز ومحقق في public/ |
| `explosive-barrel-v1-lod0 (1).glb` | `.glb` | 2.59 MB | 10,218 | صالح (KTX2/Meshopt — غير منسوخ) |
| `gyeongbokgung-palace-gate-extra-low-poly.glb` | `.glb` | 76.7 KB | 800 | صالح للويب (غير مستخدم بعد) • مهمة مستقبلية: ruins |
| `stone-garden-bench.glb` | `.glb` | 3.86 MB | 19,962 | صالح للويب (غير مستخدم بعد) |
| `texture_Railcover-A-B_Unrealengine4-1.rar` | `.rar` | 5.88 MB | — | يحتاج تصدير خارجي (Blender/UE) |
| `wooden-military-crate.glb` | `.glb` | 0.92 MB | 19,397 | جاهز ومحقق في public/ |

## المؤثرات البصرية (VFX — منفصلة) — 19 فريد (0 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Great Sword Slash-1.fbx` | `.fbx` | 3.95 MB | — | ملف مصدر صالح |
| `claw_slash_sheet_2048.png` | `.png` | 0.66 MB | — | ملف مصدر صالح |
| `frost-sword-trail-1.zip` | `.zip` | 0.19 MB | — | أرشيف محفوظ |
| `heavy-slash-1.zip` | `.zip` | 0.74 MB | — | أرشيف محفوظ |
| `impact-sparks.zip` | `.zip` | 0.19 MB | — | أرشيف محفوظ |
| `impact.blade-hit-source-1.zip` | `.zip` | 1.16 MB | — | أرشيف محفوظ |
| `impact.snap-kick-whip-glow-source (1)-1.zip` | `.zip` | 1.16 MB | — | أرشيف محفوظ |
| `impact.snap-kick-whip-glow-source-1.zip` | `.zip` | 1.16 MB | — | أرشيف محفوظ |
| `impact.spinning-back-kick-slipstream-source.zip` | `.zip` | 1.17 MB | — | أرشيف محفوظ |
| `kenney-particle-pack-master.zip` | `.zip` | 4.79 MB | — | أرشيف محفوظ |
| `kick-impact.gif` | `.gif` | 93.1 KB | — | أصل/مستند |
| `projectile.tracer-source (1).zip` | `.zip` | 1.15 MB | — | أرشيف محفوظ |
| `sand_kick_sheet_2048.png` | `.png` | 1.06 MB | — | ملف مصدر صالح |
| `slash.arc-source.zip` | `.zip` | 1.16 MB | — | أرشيف محفوظ |
| `slash.flurry-source (1).zip` | `.zip` | 1.16 MB | — | أرشيف محفوظ |
| `slash.flurry-source.zip` | `.zip` | 1.16 MB | — | أرشيف محفوظ |
| `trail.hook-kick-curved-banner-source-1.zip` | `.zip` | 1.17 MB | — | أرشيف محفوظ |
| `trail.hook-kick-curved-banner-source.zip` | `.zip` | 1.17 MB | — | أرشيف محفوظ |
| `trail.split-spin-smear-source.zip` | `.zip` | 1.15 MB | — | أرشيف محفوظ |

## الأصوات والموسيقى (Audio) — 3 فريد (0 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `dragon-studio-dance-with-demons-fight-music-316548.mp3` | `.mp3` | 7.29 MB | — | ملف مصدر صالح |
| `freesound_community-shell-hitting-ground-36-39821.mp3` | `.mp3` | 33.8 KB | — | ملف مصدر صالح |
| `universfield-fast-body-fall-impact-352725.mp3` | `.mp3` | 33.0 KB | — | ملف مصدر صالح |

## الأسلحة (Weapons — منفصلة) — 10 فريد (0 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Bullets_Source-1.blend` | `.blend` | 3.37 MB | — | يحتاج تصدير خارجي (Blender/UE) |
| `HK416-Blender-v003-2.zip` | `.zip` | 27.38 MB | — | أرشيف محفوظ |
| `SS2V5_rigging-2.blend` | `.blend` | 3.31 MB | — | يحتاج تصدير خارجي (Blender/UE) |
| `camp-hatchet-v1-lod0.glb` | `.glb` | 0.11 MB | 2,656 | صالح (KTX2/Meshopt — غير منسوخ) |
| `chainsaw-v1-lod0.glb` | `.glb` | 3.24 MB | 21,216 | صالح (KTX2/Meshopt — غير منسوخ) |
| `flanged-mace-v1-lod0 (1)-1.glb` | `.glb` | 5.79 MB | 15,464 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `knightly-longsword-v1-lod0 (1)-1.glb` | `.glb` | 2.08 MB | 20,900 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `lock-back-folding-knife-v1-lod0 (1)-1.glb` | `.glb` | 41.5 KB | 2,008 | صالح (KTX2/Meshopt — غير منسوخ) |
| `medieval-crossbow-v1-lod0-1.glb` | `.glb` | 4.45 MB | 38,344 | صالح (KTX2/Meshopt — غير منسوخ) • مهمة مستقبلية: ruins |
| `r4-c.glb` | `.glb` | 23.82 MB | 78,965 | صالح للويب (غير مستخدم بعد) |

## الشخصيات والحركات (Characters & Animations) — 47 فريد (6 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Breakdance Ending 1-1.fbx` | `.fbx` | 4.20 MB | — | ملف مصدر صالح |
| `Breakdance Freeze Var 3-1.fbx` | `.fbx` | 4.18 MB | — | ملف مصدر صالح |
| `Catwalk Twist R To Walk 180-1.fbx` | `.fbx` | 4.03 MB | — | ملف مصدر صالح |
| `Center Block.fbx` | `.fbx` | 3.96 MB | — | ملف مصدر صالح |
| `Change Direction-2.fbx` | `.fbx` | 3.99 MB | — | ملف مصدر صالح |
| `Chapa-Giratoria (1)-1.fbx` | `.fbx` | 4.05 MB | — | ملف مصدر صالح |
| `Chapa-Giratoria-1.fbx` | `.fbx` | 4.05 MB | — | ملف مصدر صالح |
| `Crouch Idle 03 Looking Over-1.fbx` | `.fbx` | 4.11 MB | — | ملف مصدر صالح |
| `Death From Right.fbx` | `.fbx` | 4.05 MB | — | ملف مصدر صالح |
| `Death From The Front.fbx` | `.fbx` | 4.05 MB | — | ملف مصدر صالح |
| `Dodging.fbx` | `.fbx` | 3.95 MB | — | ملف مصدر صالح |
| `Dying.fbx` | `.fbx` | 4.06 MB | — | ملف مصدر صالح |
| `Female Dance Pose-1.fbx` | `.fbx` | 3.84 MB | — | ملف مصدر صالح |
| `Firing Rifle.fbx` | `.fbx` | 3.92 MB | — | ملف مصدر صالح |
| `Fist Fight A.fbx` | `.fbx` | 4.10 MB | — | ملف مصدر صالح |
| `Fist Fight B.fbx` | `.fbx` | 4.10 MB | — | ملف مصدر صالح |
| `Flying Kick.fbx` | `.fbx` | 3.95 MB | — | ملف مصدر صالح |
| `Grab And Put Back Rifle-1.fbx` | `.fbx` | 4.25 MB | — | ملف مصدر صالح |
| `Grab Rifle From The Side-1.fbx` | `.fbx` | 4.01 MB | — | ملف مصدر صالح |
| `Gunplay-2.fbx` | `.fbx` | 4.03 MB | — | ملف مصدر صالح |
| `Hitem3d_30MB-1.glb` | `.glb` | 25.75 MB | 500,000 | صالح للويب (غير مستخدم بعد) |
| `Illegal Elbow Punch (1)-1.fbx` | `.fbx` | 3.97 MB | — | ملف مصدر صالح |
| `Illegal Elbow Punch-2.fbx` | `.fbx` | 3.97 MB | — | ملف مصدر صالح |
| `Jab Cross.fbx` | `.fbx` | 3.96 MB | — | ملف مصدر صالح |
| `Jumping Down.fbx` | `.fbx` | 4.00 MB | — | ملف مصدر صالح |
| `Jumping.fbx` | `.fbx` | 3.92 MB | — | ملف مصدر صالح |
| `Left Turn W_Briefcase-1.fbx` | `.fbx` | 3.98 MB | — | ملف مصدر صالح |
| `Light Hit To Head-1.fbx` | `.fbx` | 3.89 MB | — | ملف مصدر صالح |
| `Meshy_AI_Black_Sentinel_20261228_texture (1).zip` | `.zip` | 17.72 MB | — | أرشيف محفوظ |
| `Mutant Punch.fbx` | `.fbx` | 3.91 MB | — | ملف مصدر صالح |
| `Pistol Kneeling Idle.fbx` | `.fbx` | 4.05 MB | — | ملف مصدر صالح |
| `Pistol_-_reload-1.glb` | `.glb` | 2.41 MB | 57,586 | صالح للويب (غير مستخدم بعد) |
| `Pistol_-_reload.glb` | `.glb` | 2.39 MB | 57,586 | صالح للويب (غير مستخدم بعد) |
| `Rigged_FBX-1.zip` | `.zip` | 21.37 MB | — | أرشيف محفوظ |
| `Walk Crouching Right.fbx` | `.fbx` | 3.89 MB | — | ملف مصدر صالح |
| `Walk Forward Left.fbx` | `.fbx` | 3.89 MB | — | ملف مصدر صالح |
| `Walk With Rifle.fbx` | `.fbx` | 1.89 MB | — | جاهز ومحقق في public/ |
| `combat-mech-v1-lod0.glb` | `.glb` | 2.69 MB | 37,502 | صالح (KTX2/Meshopt — غير منسوخ) |
| `female-sci-fi-soldier.glb` | `.glb` | 2.06 MB | 19,672 | جاهز ومحقق في public/ |
| `model (3).glb` | `.glb` | 7.84 MB | 382,592 | صالح للويب (غير مستخدم بعد) |
| `model.glb` | `.glb` | 0.25 MB | 5,432 | صالح للويب (غير مستخدم بعد) |
| `model_light.fbx` | `.fbx` | 16.26 MB | — | ملف مصدر صالح |
| `riot-police-officer.glb` | `.glb` | 1.21 MB | 19,462 | جاهز ومحقق في public/ |
| `robot-soldier-1.glb` | `.glb` | 2.37 MB | 19,784 | جاهز ومحقق في public/ |
| `sci-fi-combat-armor-suit-obj.zip` | `.zip` | 1.24 MB | — | أرشيف محفوظ |
| `space-marine-character.glb` | `.glb` | 2.26 MB | 19,788 | جاهز ومحقق في public/ |
| `swat-police-officer.glb` | `.glb` | 1.15 MB | 19,984 | جاهز ومحقق في public/ |

## الأرشيفات والملفات المساندة (Archives & Misc) — 16 فريد (1 جاهز ومحقق)

| الاسم | الصيغة | الحجم | المثلثات | الحالة الفعلية |
|---|---|---:|---:|---|
| `Formats-1.rar` | `.rar` | 2.15 MB | — | يحتاج تصدير خارجي (Blender/UE) |
| `FreeSurvivalZombieKit-master.zip` | `.zip` | 19.71 MB | — | أرشيف محفوظ |
| `Military_Assets_Shooter_30MB.zip` | `.zip` | 26.07 MB | — | أرشيف محفوظ |
| `Non confirmé 71811.crdownload` | `.crdownload` | 1.25 MB | — | تحميل غير مكتمل |
| `anthill-v2-lod0.glb` | `.glb` | 2.68 MB | 20,730 | صالح (KTX2/Meshopt — غير منسوخ) |
| `bun.lock` | `.lock` | 67.6 KB | — | أصل/مستند |
| `compound-microscope-v1-lod0.glb` | `.glb` | 0.36 MB | 3,914 | صالح (KTX2/Meshopt — غير منسوخ) |
| `faa59c8d-59c4-4e66-9e3d-59526a61fa4f.zip` | `.zip` | 6.27 MB | — | أرشيف محفوظ |
| `license.txt` | `.txt` | 0.5 KB | — | أصل/مستند |
| `opentop-main.zip` | `.zip` | 14.06 MB | — | أرشيف محفوظ |
| `preview.png` | `.png` | 75.2 KB | — | جاهز ومحقق في public/ |
| `sample.png` | `.png` | 73.8 KB | — | ملف مصدر صالح |
| `shooter-asset-library-main_30mo (1).zip` | `.zip` | 27.89 MB | — | أرشيف محفوظ |
| `three-military-tps-main.zip` | `.zip` | 24.85 MB | — | أرشيف محفوظ |
| `valle-morta-main_30mo-1.zip` | `.zip` | 26.22 MB | — | أرشيف محفوظ |
| `zombieland-master_30mo.zip` | `.zip` | 27.67 MB | — | أرشيف محفوظ |

## خامات PBR المستخرجة والمحققة للمدينة المهجورة (24 ملف)

- `/models/worlds/abandoned_city/tex/cobblestone_arh.jpg` (199.6 KB — محقق)
- `/models/worlds/abandoned_city/tex/cobblestone_col.jpg` (89.5 KB — محقق)
- `/models/worlds/abandoned_city/tex/cobblestone_nrm.jpg` (283.1 KB — محقق)
- `/models/worlds/abandoned_city/tex/concrete_old_arh.jpg` (56.3 KB — محقق)
- `/models/worlds/abandoned_city/tex/concrete_old_col.jpg` (37.3 KB — محقق)
- `/models/worlds/abandoned_city/tex/concrete_old_nrm.jpg` (167.5 KB — محقق)
- `/models/worlds/abandoned_city/tex/dirt_mud_arh.jpg` (149.3 KB — محقق)
- `/models/worlds/abandoned_city/tex/dirt_mud_col.jpg` (45.9 KB — محقق)
- `/models/worlds/abandoned_city/tex/dirt_mud_nrm.jpg` (212.3 KB — محقق)
- `/models/worlds/abandoned_city/tex/grass_ground_arh.jpg` (161.0 KB — محقق)
- `/models/worlds/abandoned_city/tex/grass_ground_col.jpg` (72.4 KB — محقق)
- `/models/worlds/abandoned_city/tex/grass_ground_nrm.jpg` (277.6 KB — محقق)
- `/models/worlds/abandoned_city/tex/gravel_road_arh.jpg` (159.6 KB — محقق)
- `/models/worlds/abandoned_city/tex/gravel_road_col.jpg` (75.9 KB — محقق)
- `/models/worlds/abandoned_city/tex/gravel_road_nrm.jpg` (253.7 KB — محقق)
- `/models/worlds/abandoned_city/tex/plaster_damaged_arh.jpg` (91.0 KB — محقق)
- `/models/worlds/abandoned_city/tex/plaster_damaged_col.jpg` (59.0 KB — محقق)
- `/models/worlds/abandoned_city/tex/plaster_damaged_nrm.jpg` (180.4 KB — محقق)
- `/models/worlds/abandoned_city/tex/rubble_arh.jpg` (138.4 KB — محقق)
- `/models/worlds/abandoned_city/tex/rubble_col.jpg` (83.3 KB — محقق)
- `/models/worlds/abandoned_city/tex/rubble_nrm.jpg` (290.0 KB — محقق)
- `/models/worlds/abandoned_city/tex/rust_metal_arh.jpg` (100.4 KB — محقق)
- `/models/worlds/abandoned_city/tex/rust_metal_col.jpg` (64.4 KB — محقق)
- `/models/worlds/abandoned_city/tex/rust_metal_nrm.jpg` (196.7 KB — محقق)

## تصنيف منفصل للمهمات المستقبلية (غير مبنية حالياً)

### المدينة الحديثة (Modern City) (16 أصل فريد)
- `blue-wedge-sports-coupe-optimized-1.glb` (2.07 MB)
- `bumper-cars-v2-lod0-1.glb` (2.75 MB)
- `city-bicycle-v1-lod0.glb` (2.82 MB)
- `city-litter-bin-v1-lod0 (1).glb` (6.28 MB)
- `classic-coupe-v1-lod0 (1).glb` (1.44 MB)
- `classroom-v2-lod0.glb` (2.66 MB)
- `coaster-loading-station-v1-lod0 (2).glb` (1.47 MB)
- `coaster-track-crest-v1-lod0.glb` (0.98 MB)
- `coaster-track-drop-v1-lod0 (1).glb` (1.01 MB)
- `coaster-track-lift-hill-v1-lod0.glb` (1.18 MB)
- `coaster-track-straight-8-m-v1-lod0 (1).glb` (0.95 MB)
- `coaster-track-vertical-loop-v1-lod0 (1).glb` (1.21 MB)
- `commercial-range-v1-lod0.glb` (1.21 MB)
- `elevated-expressway-sound-barrier-v1-lod0-1.glb` (0.88 MB)
- `elevated-expressway-straight-v1-lod0 (1)-1.glb` (0.82 MB)
- `ferris-wheel-v2-lod0-1.glb` (1.79 MB)

### المتاهة (Maze) (4 أصل فريد)
- `bored-metro-tunnel-curve-right-v1-lod0-1.glb` (1.21 MB)
- `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` (2.47 MB)
- `clipped-hedge-end-v1-lod0 (1).glb` (1.53 MB)
- `clipped-hedge-gap-v1-lod0.glb` (1.52 MB)

### الآثار (Ruins) (15 أصل فريد)
- `agra-fort-1.glb` (2.67 MB)
- `balinese-split-gate-1.glb` (3.19 MB)
- `bronze-field-cannon-v1-lod0 (1)-1.glb` (0.90 MB)
- `castle-curtain-wall-corner-turret-v1-lod0.glb` (1.83 MB)
- `castle-curtain-wall-end-cap-v1-lod0.glb` (1.27 MB)
- `castle-curtain-wall-stairs-v1-lod0.glb` (1.32 MB)
- `castle-curtain-wall-step-down-v1-lod0.glb` (1.24 MB)
- `castle-curtain-wall-step-up-v1-lod0.glb` (1.24 MB)
- `castle-curtain-wall-straight-v1-lod0.glb` (1.23 MB)
- `castle-gatehouse.glb` (2.87 MB)
- `castle-keep-v2-lod0.glb` (3.60 MB)
- `flanged-mace-v1-lod0 (1)-1.glb` (5.79 MB)
- `gyeongbokgung-palace-gate-extra-low-poly.glb` (0.07 MB)
- `knightly-longsword-v1-lod0 (1)-1.glb` (2.08 MB)
- `medieval-crossbow-v1-lod0-1.glb` (4.45 MB)

### الزنزانة (Dungeon) (11 أصل فريد)
- `cemetery-fence-v1-lod0 (1).glb` (0.73 MB)
- `cemetery-gate-v1-lod0 (1).glb` (1.34 MB)
- `dungeon-ceiling-vault-v1-lod0 (1).glb` (1.00 MB)
- `dungeon-hanging-cage-v1-lod0 (2).glb` (0.16 MB)
- `dungeon-oak-door-v1-lod0.glb` (0.42 MB)
- `dungeon-pit-edge-v1-lod0 (1).glb` (0.87 MB)
- `dungeon-spike-trap-v1-lod0 (1).glb` (0.90 MB)
- `dungeon-stone-stairs-v1-lod0.glb` (1.14 MB)
- `dungeon-wall-arch-v1-lod0.glb` (0.89 MB)
- `dungeon-wall-corner-outer-v1-lod0.glb` (0.66 MB)
- `dungeon-wall-end-cap-v1-lod0 (1)-1.glb` (0.68 MB)

## سجل التحذيرات والأصول التي لا يمكن تصنيفها كجاهزة

- **خامات فارغة (0 بايت) في `/textures/`:** mossy_stone_wall_diff_2k.jpg, mossy_stone_wall_disp_2k.png, mossy_stone_wall_nor_gl_2k.exr, mossy_stone_wall_rough_2k.exr, rocky_terrain_02_diff_4k.jpg, rocky_terrain_02_disp_4k.png, rocky_terrain_02_nor_gl_4k.exr, rocky_terrain_02_rough_4k.exr, rocky_terrain_02_spec_4k.png, rustic_stone_wall_diff_2k.jpg, rustic_stone_wall_disp_2k.png, rustic_stone_wall_nor_gl_2k.exr, rustic_stone_wall_rough_2k.exr
- **`Non confirmé 71811.crdownload` (1.25 MB):** تحميل غير مكتمل — محفوظ دون حذف.
- **`Military_Assets_Shooter_30MB.zip`:** ملفات Unreal `.uasset` تتطلب تصدير من UE إلى GLB.
- **`FreeSurvivalZombieKit-master.zip` / `HK416-Blender-v003-2.zip` / `*.blend`:** تتطلب تصدير من Blender إلى GLB.
- **`zombieland-master_30mo.zip`:** أصول Windows/C++ قديمة (`.3ds`/`.ms3d`/`.bmp`).
