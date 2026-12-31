# فهرس وتدقيق أصول مشروع محارب الصحراء (Desert Warrior — Asset Catalog)

تم إنشاء هذا الفهرس مباشرة من فحص فعلي للملفات المستوردة داخل المشروع دون حذف أو استبدال أي ملف.

- **إجمالي ملفات الأصول في الجذر:** 311
- **النسخ المكررة المطابقة (MD5):** 99 ملف (تم تجاهلها في الاستخدام مع الإبقاء على الأصل محفوظاً)
- **تحذير ملفات فارغة (0 بايت):** جميع الملفات داخل `/textures/` (13 ملفاً: `mossy_stone_wall_*`, `rocky_terrain_02_*`, `rustic_stone_wall_*`) حجمها **0 بايت**، وتم تعويضها بخامات PBR حقيقية مستخرجة من `valle-morta-main_30mo-1.zip` و`fps-buildings-env-kit-main_30mo.zip`.
- **تحذير ملف غير مكتمل:** `Non confirmé 71811.crdownload` (1.25 MB) تحميل غير مكتمل محفوظ دون حذف.
- **تم تفعيل دعم ضغط Meshopt وKTX2/Basis محلياً** عبر `/public/basis/` (`basis_transcoder.js` + `basis_transcoder.wasm`) و`MeshoptDecoder` المدمج في Three.js لتشغيل الأصول المضغوطة بكفاءة عالية على Android دون الاعتماد على الإنترنت.

## 1. الأسلحة (Weapons — منفصلة عن البيئة) (21 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `Bullets_Source-1.blend` | `/Bullets_Source-1.blend` | `.blend` | 3.37 MB | — | High | جاهز |
| `Bullets_Source.blend` | `/Bullets_Source.blend` | `.blend` | 3.37 MB | — | High | مكرر من `Bullets_Source-1.blend` |
| `HK416-Blender-v003-2.zip` | `/HK416-Blender-v003-2.zip` | `.zip` | 27.38 MB | — | Large / Archive | جاهز |
| `SS2V5_rigging-2.blend` | `/SS2V5_rigging-2.blend` | `.blend` | 3.31 MB | — | High | جاهز |
| `camp-hatchet-v1-lod0.glb` | `/camp-hatchet-v1-lod0.glb` | `.glb` | 0.11 MB | 2,656 | Medium | meshopt,mat:specular,quant,ktx2 |
| `chainsaw-v1-lod0.glb` | `/chainsaw-v1-lod0.glb` | `.glb` | 3.24 MB | 21,216 | High-Med | meshopt,quant,ktx2 |
| `flanged-mace-v1-lod0 (1)-1.glb` | `/flanged-mace-v1-lod0 (1)-1.glb` | `.glb` | 5.79 MB | 15,464 | High-Med | meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `flanged-mace-v1-lod0 (1).glb` | `/flanged-mace-v1-lod0 (1).glb` | `.glb` | 5.79 MB | 15,464 | High-Med | مكرر من `flanged-mace-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `flanged-mace-v1-lod0-1.glb` | `/flanged-mace-v1-lod0-1.glb` | `.glb` | 5.79 MB | 15,464 | High-Med | مكرر من `flanged-mace-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `flanged-mace-v1-lod0.glb` | `/flanged-mace-v1-lod0.glb` | `.glb` | 5.79 MB | 15,464 | High-Med | مكرر من `flanged-mace-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `knightly-longsword-v1-lod0 (1)-1.glb` | `/knightly-longsword-v1-lod0 (1)-1.glb` | `.glb` | 2.08 MB | 20,900 | High-Med | meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `knightly-longsword-v1-lod0 (1).glb` | `/knightly-longsword-v1-lod0 (1).glb` | `.glb` | 2.08 MB | 20,900 | High-Med | مكرر من `knightly-longsword-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `knightly-longsword-v1-lod0-1.glb` | `/knightly-longsword-v1-lod0-1.glb` | `.glb` | 2.08 MB | 20,900 | High-Med | مكرر من `knightly-longsword-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `knightly-longsword-v1-lod0.glb` | `/knightly-longsword-v1-lod0.glb` | `.glb` | 2.08 MB | 20,900 | High-Med | مكرر من `knightly-longsword-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `lock-back-folding-knife-v1-lod0 (1)-1.glb` | `/lock-back-folding-knife-v1-lod0 (1)-1.glb` | `.glb` | 41.5 KB | 2,008 | Medium | meshopt,mat:specular,quant,ktx2 |
| `lock-back-folding-knife-v1-lod0 (1).glb` | `/lock-back-folding-knife-v1-lod0 (1).glb` | `.glb` | 41.5 KB | 2,008 | Medium | مكرر من `lock-back-folding-knife-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `lock-back-folding-knife-v1-lod0-1.glb` | `/lock-back-folding-knife-v1-lod0-1.glb` | `.glb` | 41.5 KB | 2,008 | Medium | مكرر من `lock-back-folding-knife-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `lock-back-folding-knife-v1-lod0.glb` | `/lock-back-folding-knife-v1-lod0.glb` | `.glb` | 41.5 KB | 2,008 | Medium | مكرر من `lock-back-folding-knife-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `medieval-crossbow-v1-lod0-1.glb` | `/medieval-crossbow-v1-lod0-1.glb` | `.glb` | 4.45 MB | 38,344 | High / Hero | meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `medieval-crossbow-v1-lod0.glb` | `/medieval-crossbow-v1-lod0.glb` | `.glb` | 4.45 MB | 38,344 | High / Hero | مكرر من `medieval-crossbow-v1-lod0-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `r4-c.glb` | `/r4-c.glb` | `.glb` | 23.82 MB | 78,965 | High / Hero | جاهز |

## 2. المؤثرات البصرية والجسيمات (VFX & Particles — منفصلة عن البيئة) (20 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `Great Sword Slash-1.fbx` | `/Great Sword Slash-1.fbx` | `.fbx` | 3.95 MB | — | High | جاهز |
| `claw_slash_sheet_2048.png` | `/claw_slash_sheet_2048.png` | `.png` | 0.66 MB | — | Compact | جاهز |
| `frost-sword-trail-1.zip` | `/frost-sword-trail-1.zip` | `.zip` | 0.19 MB | — | Compact | جاهز |
| `heavy-slash-1.zip` | `/heavy-slash-1.zip` | `.zip` | 0.74 MB | — | Compact | جاهز |
| `impact-sparks.zip` | `/impact-sparks.zip` | `.zip` | 0.19 MB | — | Compact | جاهز |
| `impact.blade-hit-source-1.zip` | `/impact.blade-hit-source-1.zip` | `.zip` | 1.16 MB | — | High | جاهز |
| `impact.snap-kick-whip-glow-source (1)-1.zip` | `/impact.snap-kick-whip-glow-source (1)-1.zip` | `.zip` | 1.16 MB | — | High | جاهز |
| `impact.snap-kick-whip-glow-source-1.zip` | `/impact.snap-kick-whip-glow-source-1.zip` | `.zip` | 1.16 MB | — | High | جاهز |
| `impact.spinning-back-kick-slipstream-source.zip` | `/impact.spinning-back-kick-slipstream-source.zip` | `.zip` | 1.17 MB | — | High | جاهز |
| `kenney-particle-pack-master.zip` | `/kenney-particle-pack-master.zip` | `.zip` | 4.79 MB | — | High | جاهز |
| `kick-impact.gif` | `/kick-impact.gif` | `.gif` | 93.1 KB | — | Compact | جاهز |
| `projectile.tracer-source (1).zip` | `/projectile.tracer-source (1).zip` | `.zip` | 1.15 MB | — | High | جاهز |
| `sand_kick_sheet_2048.png` | `/sand_kick_sheet_2048.png` | `.png` | 1.06 MB | — | High | جاهز |
| `slash.arc-source.zip` | `/slash.arc-source.zip` | `.zip` | 1.16 MB | — | High | جاهز |
| `slash.flurry-source (1).zip` | `/slash.flurry-source (1).zip` | `.zip` | 1.16 MB | — | High | جاهز |
| `slash.flurry-source.zip` | `/slash.flurry-source.zip` | `.zip` | 1.16 MB | — | High | جاهز |
| `trail.hook-kick-curved-banner-source-1.zip` | `/trail.hook-kick-curved-banner-source-1.zip` | `.zip` | 1.17 MB | — | High | جاهز |
| `trail.hook-kick-curved-banner-source.zip` | `/trail.hook-kick-curved-banner-source.zip` | `.zip` | 1.17 MB | — | High | جاهز |
| `trail.split-spin-smear-source.zip` | `/trail.split-spin-smear-source.zip` | `.zip` | 1.15 MB | — | High | جاهز |
| `unity-labs-vfx-flipbooks.md` | `/unity-labs-vfx-flipbooks.md` | `.md` | 1.6 KB | — | Compact | جاهز |

## 3. الطبيعة والتضاريس (Nature & Terrain) (30 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `anthill-v2-lod0.glb` | `/anthill-v2-lod0.glb` | `.glb` | 2.68 MB | 20,730 | High-Med | meshopt,mat:specular,quant,ktx2 |
| `apple-tree-v1-lod0 (1).glb` | `/apple-tree-v1-lod0 (1).glb` | `.glb` | 2.86 MB | 42,582 | High / Hero | meshopt,mat:specular,quant,ktx2 |
| `aspen-v1-lod0-1.glb` | `/aspen-v1-lod0-1.glb` | `.glb` | 1.34 MB | 20,358 | High-Med | meshopt,mat:specular,quant,ktx2 |
| `aspen-v1-lod0.glb` | `/aspen-v1-lod0.glb` | `.glb` | 1.34 MB | 20,358 | High-Med | مكرر من `aspen-v1-lod0-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `bald-cypress-v1-lod0 (1)-1.glb` | `/bald-cypress-v1-lod0 (1)-1.glb` | `.glb` | 3.74 MB | 67,200 | High / Hero | meshopt,mat:specular,quant,ktx2 |
| `bald-cypress-v1-lod0 (1).glb` | `/bald-cypress-v1-lod0 (1).glb` | `.glb` | 3.74 MB | 67,200 | High / Hero | مكرر من `bald-cypress-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `bald-cypress-v1-lod0-1.glb` | `/bald-cypress-v1-lod0-1.glb` | `.glb` | 3.74 MB | 67,200 | High / Hero | مكرر من `bald-cypress-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `bald-cypress-v1-lod0.glb` | `/bald-cypress-v1-lod0.glb` | `.glb` | 3.74 MB | 67,200 | High / Hero | مكرر من `bald-cypress-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `bamboo-clump-v1-lod0-1.glb` | `/bamboo-clump-v1-lod0-1.glb` | `.glb` | 2.07 MB | 43,658 | High / Hero | meshopt,mat:specular,quant,ktx2 |
| `bamboo-clump-v1-lod0-2.glb` | `/bamboo-clump-v1-lod0-2.glb` | `.glb` | 2.07 MB | 43,658 | High / Hero | مكرر من `bamboo-clump-v1-lod0-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `bamboo-clump-v1-lod0.glb` | `/bamboo-clump-v1-lod0.glb` | `.glb` | 2.07 MB | 43,658 | High / Hero | مكرر من `bamboo-clump-v1-lod0-1.glb` • meshopt,mat:specular,quant,ktx2 |
| `cattail-clump-v1-lod0 (1).glb` | `/cattail-clump-v1-lod0 (1).glb` | `.glb` | 0.53 MB | 12,814 | High-Med | meshopt,mat:specular,quant,ktx2 |
| `cattail-clump-v1-lod0 (2).glb` | `/cattail-clump-v1-lod0 (2).glb` | `.glb` | 0.53 MB | 12,814 | High-Med | مكرر من `cattail-clump-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `cattail-clump-v1-lod0 (3).glb` | `/cattail-clump-v1-lod0 (3).glb` | `.glb` | 0.53 MB | 12,814 | High-Med | مكرر من `cattail-clump-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `cattail-clump-v1-lod0.glb` | `/cattail-clump-v1-lod0.glb` | `.glb` | 0.53 MB | 12,814 | High-Med | مكرر من `cattail-clump-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `cattail-shoreline-strip-v1-lod0.glb` | `/cattail-shoreline-strip-v1-lod0.glb` | `.glb` | 0.69 MB | 17,672 | High-Med | meshopt,mat:specular,quant,ktx2 |
| `cliff-face-v1-lod0.glb` | `/cliff-face-v1-lod0.glb` | `.glb` | 2.59 MB | 35,999 | High / Hero | meshopt,mat:specular,quant,ktx2 |
| `coconut-palm-tree.glb` | `/coconut-palm-tree.glb` | `.glb` | 3.46 MB | 19,584 | High-Med | جاهز |
| `cratered-stony-asteroid-v1-lod0 (1).glb` | `/cratered-stony-asteroid-v1-lod0 (1).glb` | `.glb` | 0.45 MB | 8,000 | Medium | meshopt,mat:specular,quant,ktx2 |
| `cratered-stony-asteroid-v1-lod0.glb` | `/cratered-stony-asteroid-v1-lod0.glb` | `.glb` | 0.45 MB | 8,000 | Medium | مكرر من `cratered-stony-asteroid-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `creeping-ivy-v1-lod0 (1).glb` | `/creeping-ivy-v1-lod0 (1).glb` | `.glb` | 0.53 MB | 8,672 | Medium | meshopt,mat:specular,quant,ktx2 |
| `creeping-ivy-v1-lod0 (2).glb` | `/creeping-ivy-v1-lod0 (2).glb` | `.glb` | 0.53 MB | 8,672 | Medium | مكرر من `creeping-ivy-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `creeping-ivy-v1-lod0.glb` | `/creeping-ivy-v1-lod0.glb` | `.glb` | 0.53 MB | 8,672 | Medium | مكرر من `creeping-ivy-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `italian-cypress-tree (1).glb` | `/italian-cypress-tree (1).glb` | `.glb` | 2.66 MB | 18,498 | High-Med | جاهز |
| `mountain-peak-v1-lod0.glb` | `/mountain-peak-v1-lod0.glb` | `.glb` | 2.09 MB | 39,999 | High / Hero | meshopt,mat:specular,quant,ktx2 |
| `mountain-ridge-v1-lod0 (2).glb` | `/mountain-ridge-v1-lod0 (2).glb` | `.glb` | 1.37 MB | 39,999 | High / Hero | meshopt,mat:specular,quant,ktx2 |
| `old-oak-tree.glb` | `/old-oak-tree.glb` | `.glb` | 3.58 MB | 19,190 | High-Med | جاهز |
| `rocks_ground_06_2k.blend.zip` | `/rocks_ground_06_2k.blend.zip` | `.zip` | 20.56 MB | — | Large / Archive | جاهز |
| `rocky_terrain_02_4k.blend` | `/rocky_terrain_02_4k.blend` | `.blend` | 0.0 KB | — | EMPTY (0 B) | جاهز |
| `weathered-boulder.glb` | `/weathered-boulder.glb` | `.glb` | 0.70 MB | 14,844 | High-Med | webp |

## 4. المباني والمنشآت (Buildings & Structures) (97 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `Military+Base-1.3ds` | `/Military+Base-1.3ds` | `.3ds` | 8.76 MB | — | Large / Archive | جاهز |
| `Military+Base-1.mtl` | `/Military+Base-1.mtl` | `.mtl` | 13.5 KB | — | Compact | جاهز |
| `Military+Base.3ds` | `/Military+Base.3ds` | `.3ds` | 8.76 MB | — | Large / Archive | مكرر من `Military+Base-1.3ds` |
| `Military+Base.mtl` | `/Military+Base.mtl` | `.mtl` | 13.5 KB | — | Compact | جاهز |
| `Ruin-1.obj` | `/Ruin-1.obj` | `.obj` | 0.50 MB | — | Compact | مهمة مستقبلية: Ruins (الآثار) |
| `Ruin.FBX` | `/Ruin.FBX` | `.fbx` | 0.24 MB | — | Compact | مهمة مستقبلية: Ruins (الآثار) |
| `Ruin.mtl` | `/Ruin.mtl` | `.mtl` | 2.4 KB | — | Compact | مهمة مستقبلية: Ruins (الآثار) |
| `War_ruintextures.rar` | `/War_ruintextures.rar` | `.rar` | 3.46 MB | — | High | مهمة مستقبلية: Ruins (الآثار) |
| `abandoned-apartment-building.glb` | `/abandoned-apartment-building.glb` | `.glb` | 3.20 MB | 19,404 | High-Med | جاهز |
| `agra-fort-1.glb` | `/agra-fort-1.glb` | `.glb` | 2.67 MB | 19,332 | High-Med | مهمة مستقبلية: Ruins (الآثار) |
| `agra-fort.glb` | `/agra-fort.glb` | `.glb` | 2.67 MB | 19,332 | High-Med | مكرر من `agra-fort-1.glb` • مهمة مستقبلية: Ruins (الآثار) |
| `apartment-block-v2-lod0 (1).glb` | `/apartment-block-v2-lod0 (1).glb` | `.glb` | 1.17 MB | 53,690 | High / Hero | meshopt,mat:emissive_strength,mat:specular,quant |
| `apartment-block-v2-lod0 (3)-1.glb` | `/apartment-block-v2-lod0 (3)-1.glb` | `.glb` | 1.17 MB | 53,690 | High / Hero | مكرر من `apartment-block-v2-lod0 (1).glb` • meshopt,mat:emissive_strength,mat:specular,quant |
| `apartment-block-v2-lod0 (3).glb` | `/apartment-block-v2-lod0 (3).glb` | `.glb` | 1.17 MB | 53,690 | High / Hero | مكرر من `apartment-block-v2-lod0 (1).glb` • meshopt,mat:emissive_strength,mat:specular,quant |
| `apartment-block-v2-lod0-1.glb` | `/apartment-block-v2-lod0-1.glb` | `.glb` | 1.17 MB | 53,690 | High / Hero | مكرر من `apartment-block-v2-lod0 (1).glb` • meshopt,mat:emissive_strength,mat:specular,quant |
| `apartment-block-v2-lod0.glb` | `/apartment-block-v2-lod0.glb` | `.glb` | 1.17 MB | 53,690 | High / Hero | مكرر من `apartment-block-v2-lod0 (1).glb` • meshopt,mat:emissive_strength,mat:specular,quant |
| `balinese-split-gate-1.glb` | `/balinese-split-gate-1.glb` | `.glb` | 3.19 MB | 18,722 | High-Med | مهمة مستقبلية: Ruins (الآثار) |
| `balinese-split-gate-2.glb` | `/balinese-split-gate-2.glb` | `.glb` | 3.19 MB | 18,722 | High-Med | مكرر من `balinese-split-gate-1.glb` • مهمة مستقبلية: Ruins (الآثار) |
| `blacksmith-forge-v1-lod0 (1)-1.glb` | `/blacksmith-forge-v1-lod0 (1)-1.glb` | `.glb` | 1.77 MB | 9,334 | Medium | meshopt,mat:emissive_strength,quant,ktx2 |
| `blacksmith-forge-v1-lod0 (1)-2.glb` | `/blacksmith-forge-v1-lod0 (1)-2.glb` | `.glb` | 1.77 MB | 9,334 | Medium | مكرر من `blacksmith-forge-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 |
| `blacksmith-forge-v1-lod0 (1).glb` | `/blacksmith-forge-v1-lod0 (1).glb` | `.glb` | 1.77 MB | 9,334 | Medium | مكرر من `blacksmith-forge-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 |
| `blacksmith-forge-v1-lod0-1.glb` | `/blacksmith-forge-v1-lod0-1.glb` | `.glb` | 1.77 MB | 9,334 | Medium | مكرر من `blacksmith-forge-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 |
| `blacksmith-forge-v1-lod0-2.glb` | `/blacksmith-forge-v1-lod0-2.glb` | `.glb` | 1.77 MB | 9,334 | Medium | مكرر من `blacksmith-forge-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 |
| `blacksmith-forge-v1-lod0.glb` | `/blacksmith-forge-v1-lod0.glb` | `.glb` | 1.77 MB | 9,334 | Medium | مكرر من `blacksmith-forge-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 |
| `boiler-room-v1-lod0-1.glb` | `/boiler-room-v1-lod0-1.glb` | `.glb` | 2.37 MB | 32,836 | High / Hero | meshopt,mat:emissive_strength,mat:specular,mat:transmission |
| `boiler-room-v1-lod0-2.glb` | `/boiler-room-v1-lod0-2.glb` | `.glb` | 2.37 MB | 32,836 | High / Hero | مكرر من `boiler-room-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:specular,mat:transmission |
| `boiler-room-v1-lod0.glb` | `/boiler-room-v1-lod0.glb` | `.glb` | 2.37 MB | 32,836 | High / Hero | مكرر من `boiler-room-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:specular,mat:transmission |
| `bored-metro-tunnel-curve-right-v1-lod0-1.glb` | `/bored-metro-tunnel-curve-right-v1-lod0-1.glb` | `.glb` | 1.21 MB | 12,772 | High-Med | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `bored-metro-tunnel-curve-right-v1-lod0-2.glb` | `/bored-metro-tunnel-curve-right-v1-lod0-2.glb` | `.glb` | 1.21 MB | 12,772 | High-Med | مكرر من `bored-metro-tunnel-curve-right-v1-lod0-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `bored-metro-tunnel-curve-right-v1-lod0.glb` | `/bored-metro-tunnel-curve-right-v1-lod0.glb` | `.glb` | 1.21 MB | 12,772 | High-Med | مكرر من `bored-metro-tunnel-curve-right-v1-lod0-1.glb` • meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` | `/brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` | `.glb` | 2.47 MB | 3,038 | Medium | meshopt,mat:emissive_strength,mat:specular,quant • مهمة مستقبلية: Maze (المتاهة) |
| `brick-sewer-tunnel-straight-v1-lod0 (2).glb` | `/brick-sewer-tunnel-straight-v1-lod0 (2).glb` | `.glb` | 2.47 MB | 3,038 | Medium | مكرر من `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` • meshopt,mat:emissive_strength,mat:specular,quant • مهمة مستقبلية: Maze (المتاهة) |
| `brick-sewer-tunnel-straight-v1-lod0-1.glb` | `/brick-sewer-tunnel-straight-v1-lod0-1.glb` | `.glb` | 2.47 MB | 3,038 | Medium | مكرر من `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` • meshopt,mat:emissive_strength,mat:specular,quant • مهمة مستقبلية: Maze (المتاهة) |
| `brick-sewer-tunnel-straight-v1-lod0.glb` | `/brick-sewer-tunnel-straight-v1-lod0.glb` | `.glb` | 2.47 MB | 3,038 | Medium | مكرر من `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` • meshopt,mat:emissive_strength,mat:specular,quant • مهمة مستقبلية: Maze (المتاهة) |
| `building-a.fbx` | `/building-a.fbx` | `.fbx` | 76.9 KB | — | Compact | جاهز |
| `castle-curtain-wall-corner-turret-v1-lod0.glb` | `/castle-curtain-wall-corner-turret-v1-lod0.glb` | `.glb` | 1.83 MB | 2,112 | Medium | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `castle-curtain-wall-end-cap-v1-lod0.glb` | `/castle-curtain-wall-end-cap-v1-lod0.glb` | `.glb` | 1.27 MB | 1,138 | Low / Far-Prop | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `castle-curtain-wall-stairs-v1-lod0.glb` | `/castle-curtain-wall-stairs-v1-lod0.glb` | `.glb` | 1.32 MB | 4,248 | Medium | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `castle-curtain-wall-step-down-v1-lod0.glb` | `/castle-curtain-wall-step-down-v1-lod0.glb` | `.glb` | 1.24 MB | 1,472 | Low / Far-Prop | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `castle-curtain-wall-step-up-v1-lod0.glb` | `/castle-curtain-wall-step-up-v1-lod0.glb` | `.glb` | 1.24 MB | 1,514 | Low / Far-Prop | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `castle-curtain-wall-straight-v1-lod0.glb` | `/castle-curtain-wall-straight-v1-lod0.glb` | `.glb` | 1.23 MB | 1,344 | Low / Far-Prop | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `castle-gatehouse.glb` | `/castle-gatehouse.glb` | `.glb` | 2.87 MB | 19,900 | High-Med | مهمة مستقبلية: Ruins (الآثار) |
| `castle-keep-v2-lod0.glb` | `/castle-keep-v2-lod0.glb` | `.glb` | 3.60 MB | 31,902 | High / Hero | meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `chicken-coop-v2-lod0 (1).glb` | `/chicken-coop-v2-lod0 (1).glb` | `.glb` | 0.53 MB | 1,124 | Low / Far-Prop | meshopt,mat:specular,quant,ktx2 |
| `chicken-coop-v2-lod0.glb` | `/chicken-coop-v2-lod0.glb` | `.glb` | 0.53 MB | 1,124 | Low / Far-Prop | مكرر من `chicken-coop-v2-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 |
| `classroom-v2-lod0.glb` | `/classroom-v2-lod0.glb` | `.glb` | 2.66 MB | 37,320 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `cleanroom-airlock-v1-lod0 (2).glb` | `/cleanroom-airlock-v1-lod0 (2).glb` | `.glb` | 2.09 MB | 19,842 | High-Med | meshopt,mat:emissive_strength,mat:transmission,quant |
| `cleanroom-airlock-v1-lod0.glb` | `/cleanroom-airlock-v1-lod0.glb` | `.glb` | 2.09 MB | 19,842 | High-Med | مكرر من `cleanroom-airlock-v1-lod0 (2).glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `coaster-loading-station-v1-lod0 (2).glb` | `/coaster-loading-station-v1-lod0 (2).glb` | `.glb` | 1.47 MB | 16,656 | High-Med | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-crest-v1-lod0.glb` | `/coaster-track-crest-v1-lod0.glb` | `.glb` | 0.98 MB | 3,560 | Medium | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-drop-v1-lod0 (1).glb` | `/coaster-track-drop-v1-lod0 (1).glb` | `.glb` | 1.01 MB | 5,248 | Medium | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-drop-v1-lod0.glb` | `/coaster-track-drop-v1-lod0.glb` | `.glb` | 1.01 MB | 5,248 | Medium | مكرر من `coaster-track-drop-v1-lod0 (1).glb` • meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-lift-hill-v1-lod0.glb` | `/coaster-track-lift-hill-v1-lod0.glb` | `.glb` | 1.18 MB | 8,716 | Medium | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-straight-8-m-v1-lod0 (1).glb` | `/coaster-track-straight-8-m-v1-lod0 (1).glb` | `.glb` | 0.95 MB | 2,136 | Medium | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-straight-8-m-v1-lod0.glb` | `/coaster-track-straight-8-m-v1-lod0.glb` | `.glb` | 0.95 MB | 2,136 | Medium | مكرر من `coaster-track-straight-8-m-v1-lod0 (1).glb` • meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-vertical-loop-v1-lod0 (1).glb` | `/coaster-track-vertical-loop-v1-lod0 (1).glb` | `.glb` | 1.21 MB | 15,608 | High-Med | meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-vertical-loop-v1-lod0 (2).glb` | `/coaster-track-vertical-loop-v1-lod0 (2).glb` | `.glb` | 1.21 MB | 15,608 | High-Med | مكرر من `coaster-track-vertical-loop-v1-lod0 (1).glb` • meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `coaster-track-vertical-loop-v1-lod0.glb` | `/coaster-track-vertical-loop-v1-lod0.glb` | `.glb` | 1.21 MB | 15,608 | High-Med | مكرر من `coaster-track-vertical-loop-v1-lod0 (1).glb` • meshopt,mat:emissive_strength,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `commercial-range-v1-lod0.glb` | `/commercial-range-v1-lod0.glb` | `.glb` | 1.21 MB | 12,986 | High-Med | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `covered-wooden-bridge-v1-lod0 (1).glb` | `/covered-wooden-bridge-v1-lod0 (1).glb` | `.glb` | 2.31 MB | 12,310 | High-Med | meshopt,quant,ktx2 |
| `covered-wooden-bridge-v1-lod0.glb` | `/covered-wooden-bridge-v1-lod0.glb` | `.glb` | 2.31 MB | 12,310 | High-Med | مكرر من `covered-wooden-bridge-v1-lod0 (1).glb` • meshopt,quant,ktx2 |
| `dungeon-ceiling-vault-v1-lod0 (1).glb` | `/dungeon-ceiling-vault-v1-lod0 (1).glb` | `.glb` | 1.00 MB | 10,590 | High-Med | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-ceiling-vault-v1-lod0.glb` | `/dungeon-ceiling-vault-v1-lod0.glb` | `.glb` | 1.00 MB | 10,590 | High-Med | مكرر من `dungeon-ceiling-vault-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-hanging-cage-v1-lod0 (2).glb` | `/dungeon-hanging-cage-v1-lod0 (2).glb` | `.glb` | 0.16 MB | 3,568 | Medium | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-oak-door-v1-lod0.glb` | `/dungeon-oak-door-v1-lod0.glb` | `.glb` | 0.42 MB | 1,588 | Low / Far-Prop | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-pit-edge-v1-lod0 (1).glb` | `/dungeon-pit-edge-v1-lod0 (1).glb` | `.glb` | 0.87 MB | 8,782 | Medium | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-pit-edge-v1-lod0 (2).glb` | `/dungeon-pit-edge-v1-lod0 (2).glb` | `.glb` | 0.87 MB | 8,782 | Medium | مكرر من `dungeon-pit-edge-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-pit-edge-v1-lod0.glb` | `/dungeon-pit-edge-v1-lod0.glb` | `.glb` | 0.87 MB | 8,782 | Medium | مكرر من `dungeon-pit-edge-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-spike-trap-v1-lod0 (1).glb` | `/dungeon-spike-trap-v1-lod0 (1).glb` | `.glb` | 0.90 MB | 4,264 | Medium | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-spike-trap-v1-lod0.glb` | `/dungeon-spike-trap-v1-lod0.glb` | `.glb` | 0.90 MB | 4,264 | Medium | مكرر من `dungeon-spike-trap-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-stone-stairs-v1-lod0.glb` | `/dungeon-stone-stairs-v1-lod0.glb` | `.glb` | 1.14 MB | 22,170 | High-Med | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-wall-arch-v1-lod0.glb` | `/dungeon-wall-arch-v1-lod0.glb` | `.glb` | 0.89 MB | 10,684 | High-Med | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-wall-corner-outer-v1-lod0.glb` | `/dungeon-wall-corner-outer-v1-lod0.glb` | `.glb` | 0.66 MB | 2,288 | Medium | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-wall-end-cap-v1-lod0 (1)-1.glb` | `/dungeon-wall-end-cap-v1-lod0 (1)-1.glb` | `.glb` | 0.68 MB | 3,354 | Medium | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-wall-end-cap-v1-lod0 (1).glb` | `/dungeon-wall-end-cap-v1-lod0 (1).glb` | `.glb` | 0.68 MB | 3,354 | Medium | مكرر من `dungeon-wall-end-cap-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-wall-end-cap-v1-lod0-1.glb` | `/dungeon-wall-end-cap-v1-lod0-1.glb` | `.glb` | 0.68 MB | 3,354 | Medium | مكرر من `dungeon-wall-end-cap-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `dungeon-wall-end-cap-v1-lod0.glb` | `/dungeon-wall-end-cap-v1-lod0.glb` | `.glb` | 0.68 MB | 3,354 | Medium | مكرر من `dungeon-wall-end-cap-v1-lod0 (1)-1.glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `elevated-expressway-sound-barrier-v1-lod0-1.glb` | `/elevated-expressway-sound-barrier-v1-lod0-1.glb` | `.glb` | 0.88 MB | 6,380 | Medium | meshopt,mat:emissive_strength,mat:ior,mat:specular • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `elevated-expressway-sound-barrier-v1-lod0.glb` | `/elevated-expressway-sound-barrier-v1-lod0.glb` | `.glb` | 0.88 MB | 6,380 | Medium | مكرر من `elevated-expressway-sound-barrier-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:ior,mat:specular • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `elevated-expressway-straight-v1-lod0 (1)-1.glb` | `/elevated-expressway-straight-v1-lod0 (1)-1.glb` | `.glb` | 0.82 MB | 3,056 | Medium | meshopt,mat:emissive_strength,mat:ior,mat:specular • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `elevated-expressway-straight-v1-lod0 (1).glb` | `/elevated-expressway-straight-v1-lod0 (1).glb` | `.glb` | 0.82 MB | 3,056 | Medium | مكرر من `elevated-expressway-straight-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,mat:ior,mat:specular • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `elevated-expressway-straight-v1-lod0-1.glb` | `/elevated-expressway-straight-v1-lod0-1.glb` | `.glb` | 0.82 MB | 3,056 | Medium | مكرر من `elevated-expressway-straight-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,mat:ior,mat:specular • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `elevated-expressway-straight-v1-lod0.glb` | `/elevated-expressway-straight-v1-lod0.glb` | `.glb` | 0.82 MB | 3,056 | Medium | مكرر من `elevated-expressway-straight-v1-lod0 (1)-1.glb` • meshopt,mat:emissive_strength,mat:ior,mat:specular • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `ferris-wheel-v2-lod0-1.glb` | `/ferris-wheel-v2-lod0-1.glb` | `.glb` | 1.79 MB | 34,664 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `ferris-wheel-v2-lod0.glb` | `/ferris-wheel-v2-lod0.glb` | `.glb` | 1.79 MB | 34,664 | High / Hero | مكرر من `ferris-wheel-v2-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `fps-buildings-env-kit-main_30mo.zip` | `/fps-buildings-env-kit-main_30mo.zip` | `.zip` | 26.80 MB | — | Large / Archive | جاهز |
| `gyeongbokgung-palace-gate-extra-low-poly.glb` | `/gyeongbokgung-palace-gate-extra-low-poly.glb` | `.glb` | 76.7 KB | 800 | Low / Far-Prop | مهمة مستقبلية: Ruins (الآثار) |
| `lighthouse-v2-lod0-1.glb` | `/lighthouse-v2-lod0-1.glb` | `.glb` | 2.67 MB | 19,140 | High-Med | meshopt,mat:emissive_strength,mat:transmission,quant |
| `lighthouse-v2-lod0.glb` | `/lighthouse-v2-lod0.glb` | `.glb` | 2.67 MB | 19,140 | High-Med | مكرر من `lighthouse-v2-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `military-checkpoint (1).glb` | `/military-checkpoint (1).glb` | `.glb` | 2.64 MB | 18,734 | High-Med | جاهز |
| `military-checkpoint-1.glb` | `/military-checkpoint-1.glb` | `.glb` | 2.64 MB | 18,734 | High-Med | مكرر من `military-checkpoint (1).glb` |
| `military-checkpoint-2.glb` | `/military-checkpoint-2.glb` | `.glb` | 2.64 MB | 18,734 | High-Med | مكرر من `military-checkpoint (1).glb` |
| `military-checkpoint.glb` | `/military-checkpoint.glb` | `.glb` | 2.64 MB | 18,734 | High-Med | مكرر من `military-checkpoint (1).glb` |
| `mint-night-abandoned-apartment-building-1.glb` | `/mint-night-abandoned-apartment-building-1.glb` | `.glb` | 3.17 MB | 19,404 | High-Med | mat:emissive_strength |
| `mint-night-abandoned-apartment-building.glb` | `/mint-night-abandoned-apartment-building.glb` | `.glb` | 3.17 MB | 19,404 | High-Med | مكرر من `mint-night-abandoned-apartment-building-1.glb` • mat:emissive_strength |
| `war_ruin_usd.zip` | `/war_ruin_usd.zip` | `.zip` | 4.08 MB | — | High | مهمة مستقبلية: Ruins (الآثار) |
| `watchtower-scrap-v1-lod0.glb` | `/watchtower-scrap-v1-lod0.glb` | `.glb` | 2.02 MB | 40,840 | High / Hero | meshopt,mat:emissive_strength,quant,ktx2 |

## 5. المركبات والآليات العسكرية والمدنية (Vehicles & Machinery) (41 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `armored-black-suv.glb` | `/armored-black-suv.glb` | `.glb` | 2.02 MB | 19,086 | High-Med | جاهز |
| `armored-security-van.glb` | `/armored-security-van.glb` | `.glb` | 2.61 MB | 19,306 | High-Med | جاهز |
| `armoured-scrap-truck-v1-lod0-1.glb` | `/armoured-scrap-truck-v1-lod0-1.glb` | `.glb` | 2.12 MB | 28,624 | High-Med | meshopt,mat:emissive_strength,mat:transmission,quant |
| `armoured-scrap-truck-v1-lod0-2.glb` | `/armoured-scrap-truck-v1-lod0-2.glb` | `.glb` | 2.12 MB | 28,624 | High-Med | مكرر من `armoured-scrap-truck-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `armoured-scrap-truck-v1-lod0.glb` | `/armoured-scrap-truck-v1-lod0.glb` | `.glb` | 2.12 MB | 28,624 | High-Med | مكرر من `armoured-scrap-truck-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `baggage-tractor-v1-lod0.glb` | `/baggage-tractor-v1-lod0.glb` | `.glb` | 2.69 MB | 30,672 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |
| `battle-tank.glb` | `/battle-tank.glb` | `.glb` | 1.87 MB | 23,852 | High-Med | جاهز |
| `blasthole-drill-rig-v1-lod0-1.glb` | `/blasthole-drill-rig-v1-lod0-1.glb` | `.glb` | 5.60 MB | 40,066 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |
| `blasthole-drill-rig-v1-lod0-2.glb` | `/blasthole-drill-rig-v1-lod0-2.glb` | `.glb` | 5.60 MB | 40,066 | High / Hero | مكرر من `blasthole-drill-rig-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `blasthole-drill-rig-v1-lod0.glb` | `/blasthole-drill-rig-v1-lod0.glb` | `.glb` | 5.60 MB | 40,066 | High / Hero | مكرر من `blasthole-drill-rig-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `blue-wedge-sports-coupe-optimized-1.glb` | `/blue-wedge-sports-coupe-optimized-1.glb` | `.glb` | 2.07 MB | 730,268 | High / Hero | webp,KHR_draco_mesh_compression,mat:clearcoat,mat:emissive_strength • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `blue-wedge-sports-coupe-optimized.glb` | `/blue-wedge-sports-coupe-optimized.glb` | `.glb` | 2.07 MB | 730,268 | High / Hero | مكرر من `blue-wedge-sports-coupe-optimized-1.glb` • webp,KHR_draco_mesh_compression,mat:clearcoat,mat:emissive_strength • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `bronze-field-cannon-v1-lod0 (1)-1.glb` | `/bronze-field-cannon-v1-lod0 (1)-1.glb` | `.glb` | 0.90 MB | 7,844 | Medium | meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `bronze-field-cannon-v1-lod0 (1).glb` | `/bronze-field-cannon-v1-lod0 (1).glb` | `.glb` | 0.90 MB | 7,844 | Medium | مكرر من `bronze-field-cannon-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `bronze-field-cannon-v1-lod0-1.glb` | `/bronze-field-cannon-v1-lod0-1.glb` | `.glb` | 0.90 MB | 7,844 | Medium | مكرر من `bronze-field-cannon-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `bronze-field-cannon-v1-lod0.glb` | `/bronze-field-cannon-v1-lod0.glb` | `.glb` | 0.90 MB | 7,844 | Medium | مكرر من `bronze-field-cannon-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Ruins (الآثار) |
| `bumper-cars-v2-lod0-1.glb` | `/bumper-cars-v2-lod0-1.glb` | `.glb` | 2.75 MB | 42,668 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `bumper-cars-v2-lod0.glb` | `/bumper-cars-v2-lod0.glb` | `.glb` | 2.75 MB | 42,668 | High / Hero | مكرر من `bumper-cars-v2-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `burnt-truck-cab-v1-lod0 (1)-1.glb` | `/burnt-truck-cab-v1-lod0 (1)-1.glb` | `.glb` | 2.16 MB | 20,242 | High-Med | meshopt,mat:transmission,quant,ktx2 |
| `burnt-truck-cab-v1-lod0 (1).glb` | `/burnt-truck-cab-v1-lod0 (1).glb` | `.glb` | 2.16 MB | 20,242 | High-Med | مكرر من `burnt-truck-cab-v1-lod0 (1)-1.glb` • meshopt,mat:transmission,quant,ktx2 |
| `burnt-truck-cab-v1-lod0 (2)-1.glb` | `/burnt-truck-cab-v1-lod0 (2)-1.glb` | `.glb` | 2.16 MB | 20,242 | High-Med | مكرر من `burnt-truck-cab-v1-lod0 (1)-1.glb` • meshopt,mat:transmission,quant,ktx2 |
| `burnt-truck-cab-v1-lod0 (2).glb` | `/burnt-truck-cab-v1-lod0 (2).glb` | `.glb` | 2.16 MB | 20,242 | High-Med | مكرر من `burnt-truck-cab-v1-lod0 (1)-1.glb` • meshopt,mat:transmission,quant,ktx2 |
| `burnt-truck-cab-v1-lod0-1.glb` | `/burnt-truck-cab-v1-lod0-1.glb` | `.glb` | 2.16 MB | 20,242 | High-Med | مكرر من `burnt-truck-cab-v1-lod0 (1)-1.glb` • meshopt,mat:transmission,quant,ktx2 |
| `burnt-truck-cab-v1-lod0.glb` | `/burnt-truck-cab-v1-lod0.glb` | `.glb` | 2.16 MB | 20,242 | High-Med | مكرر من `burnt-truck-cab-v1-lod0 (1)-1.glb` • meshopt,mat:transmission,quant,ktx2 |
| `city-bicycle-v1-lod0.glb` | `/city-bicycle-v1-lod0.glb` | `.glb` | 2.82 MB | 45,924 | High / Hero | meshopt,mat:clearcoat,mat:emissive_strength,quant • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `city-bus-v1-lod0.glb` | `/city-bus-v1-lod0.glb` | `.glb` | 0.61 MB | 34,909 | High / Hero | meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `city-taxi-v1-lod0.glb` | `/city-taxi-v1-lod0.glb` | `.glb` | 0.61 MB | 33,282 | High / Hero | meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `classic-coupe-v1-lod0 (1).glb` | `/classic-coupe-v1-lod0 (1).glb` | `.glb` | 1.44 MB | 45,266 | High / Hero | meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `classic-coupe-v1-lod0.glb` | `/classic-coupe-v1-lod0.glb` | `.glb` | 1.44 MB | 45,266 | High / Hero | مكرر من `classic-coupe-v1-lod0 (1).glb` • meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `covered-freight-wagon-v1-lod0.glb` | `/covered-freight-wagon-v1-lod0.glb` | `.glb` | 2.48 MB | 42,980 | High / Hero | meshopt,quant,ktx2 |
| `delivery-van-v1-lod0.glb` | `/delivery-van-v1-lod0.glb` | `.glb` | 0.58 MB | 31,254 | High / Hero | meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `derelict-railcar-v1-lod0.glb` | `/derelict-railcar-v1-lod0.glb` | `.glb` | 2.22 MB | 62,394 | High / Hero | meshopt,mat:transmission,quant,ktx2 |
| `diesel-locomotive-v1-lod0.glb` | `/diesel-locomotive-v1-lod0.glb` | `.glb` | 2.59 MB | 61,808 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |
| `excavator-v1-lod0-1.glb` | `/excavator-v1-lod0-1.glb` | `.glb` | 2.57 MB | 23,306 | High-Med | meshopt,mat:emissive_strength,mat:transmission,quant |
| `excavator-v1-lod0.glb` | `/excavator-v1-lod0.glb` | `.glb` | 2.57 MB | 23,306 | High-Med | مكرر من `excavator-v1-lod0-1.glb` • meshopt,mat:emissive_strength,mat:transmission,quant |
| `green-caf-racer-motorcycle.glb` | `/green-caf-racer-motorcycle.glb` | `.glb` | 0.89 MB | 25,288 | High-Med | جاهز |
| `main-battle-tank-v1-lod0.glb` | `/main-battle-tank-v1-lod0.glb` | `.glb` | 1.96 MB | 63,420 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |
| `muscle-car-v1-lod1-1.glb` | `/muscle-car-v1-lod1-1.glb` | `.glb` | 0.30 MB | 12,555 | High-Med | meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission |
| `muscle-car-v1-lod1.glb` | `/muscle-car-v1-lod1.glb` | `.glb` | 0.30 MB | 12,555 | High-Med | مكرر من `muscle-car-v1-lod1-1.glb` • meshopt,mat:clearcoat,mat:emissive_strength,mat:transmission |
| `stealth-fighter-v1-lod0.glb` | `/stealth-fighter-v1-lod0.glb` | `.glb` | 1.67 MB | 40,467 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |
| `utility-helicopter-v1-lod0.glb` | `/utility-helicopter-v1-lod0.glb` | `.glb` | 3.11 MB | 72,116 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |

## 6. العناصر وأثاث الشارع وحزم الأصول (Props, Barricades & Asset Kits) (45 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `ANIMATION.md` | `/ANIMATION.md` | `.md` | 17.8 KB | — | Compact | جاهز |
| `Formats-1.rar` | `/Formats-1.rar` | `.rar` | 2.15 MB | — | High | جاهز |
| `FreeSurvivalZombieKit-master.zip` | `/FreeSurvivalZombieKit-master.zip` | `.zip` | 19.71 MB | — | Large / Archive | جاهز |
| `Military_Assets_Shooter_30MB.zip` | `/Military_Assets_Shooter_30MB.zip` | `.zip` | 26.07 MB | — | Large / Archive | جاهز |
| `Non confirmé 71811.crdownload` | `/Non confirmé 71811.crdownload` | `.crdownload` | 1.25 MB | — | High | تحميل غير مكتمل |
| `Rail-A.obj` | `/Rail-A.obj` | `.obj` | 26.2 KB | — | Compact | جاهز |
| `Rail-B-short.fbx` | `/Rail-B-short.fbx` | `.fbx` | 39.3 KB | — | Compact | جاهز |
| `Textures_Barricade_30mo-1.zip` | `/Textures_Barricade_30mo-1.zip` | `.zip` | 19.59 MB | — | Large / Archive | جاهز |
| `Textures_Barricade_30mo.zip` | `/Textures_Barricade_30mo.zip` | `.zip` | 19.59 MB | — | Large / Archive | مكرر من `Textures_Barricade_30mo-1.zip` |
| `ammo-can-v1-lod0 (1)-1.glb` | `/ammo-can-v1-lod0 (1)-1.glb` | `.glb` | 0.86 MB | 10,472 | High-Med | meshopt,quant,ktx2 |
| `ammo-can-v1-lod0 (1).glb` | `/ammo-can-v1-lod0 (1).glb` | `.glb` | 0.86 MB | 10,472 | High-Med | مكرر من `ammo-can-v1-lod0 (1)-1.glb` • meshopt,quant,ktx2 |
| `bun.lock` | `/bun.lock` | `.lock` | 67.6 KB | — | Compact | جاهز |
| `catch-fence-v1-lod0.glb` | `/catch-fence-v1-lod0.glb` | `.glb` | 0.37 MB | 1,092 | Low / Far-Prop | meshopt,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `cemetery-fence-v1-lod0 (1).glb` | `/cemetery-fence-v1-lod0 (1).glb` | `.glb` | 0.73 MB | 3,536 | Medium | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `cemetery-fence-v1-lod0.glb` | `/cemetery-fence-v1-lod0.glb` | `.glb` | 0.73 MB | 3,536 | Medium | مكرر من `cemetery-fence-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `cemetery-gate-v1-lod0 (1).glb` | `/cemetery-gate-v1-lod0 (1).glb` | `.glb` | 1.34 MB | 14,508 | High-Med | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `cemetery-gate-v1-lod0 (2).glb` | `/cemetery-gate-v1-lod0 (2).glb` | `.glb` | 1.34 MB | 14,508 | High-Med | مكرر من `cemetery-gate-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `cemetery-gate-v1-lod0.glb` | `/cemetery-gate-v1-lod0.glb` | `.glb` | 1.34 MB | 14,508 | High-Med | مكرر من `cemetery-gate-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Dungeon (الزنزانة) |
| `city-litter-bin-v1-lod0 (1).glb` | `/city-litter-bin-v1-lod0 (1).glb` | `.glb` | 6.28 MB | 56,790 | High / Hero | meshopt,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `city-litter-bin-v1-lod0.glb` | `/city-litter-bin-v1-lod0.glb` | `.glb` | 6.28 MB | 56,790 | High / Hero | مكرر من `city-litter-bin-v1-lod0 (1).glb` • meshopt,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `clipped-hedge-end-v1-lod0 (1).glb` | `/clipped-hedge-end-v1-lod0 (1).glb` | `.glb` | 1.53 MB | 1,918 | Low / Far-Prop | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `clipped-hedge-end-v1-lod0 (2).glb` | `/clipped-hedge-end-v1-lod0 (2).glb` | `.glb` | 1.53 MB | 1,918 | Low / Far-Prop | مكرر من `clipped-hedge-end-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `clipped-hedge-end-v1-lod0.glb` | `/clipped-hedge-end-v1-lod0.glb` | `.glb` | 1.53 MB | 1,918 | Low / Far-Prop | مكرر من `clipped-hedge-end-v1-lod0 (1).glb` • meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `clipped-hedge-gap-v1-lod0.glb` | `/clipped-hedge-gap-v1-lod0.glb` | `.glb` | 1.52 MB | 1,564 | Low / Far-Prop | meshopt,mat:specular,quant,ktx2 • مهمة مستقبلية: Maze (المتاهة) |
| `compound-microscope-v1-lod0.glb` | `/compound-microscope-v1-lod0.glb` | `.glb` | 0.36 MB | 3,914 | Medium | meshopt,mat:emissive_strength,mat:ior,mat:transmission |
| `corrugated-sheet-barricade-fence-v1-lod0 (1).glb` | `/corrugated-sheet-barricade-fence-v1-lod0 (1).glb` | `.glb` | 1.06 MB | 3,464 | Medium | meshopt,mat:transmission,quant,ktx2 |
| `corrugated-sheet-barricade-fence-v1-lod0.glb` | `/corrugated-sheet-barricade-fence-v1-lod0.glb` | `.glb` | 1.06 MB | 3,464 | Medium | مكرر من `corrugated-sheet-barricade-fence-v1-lod0 (1).glb` • meshopt,mat:transmission,quant,ktx2 |
| `double-traffic-mirror-post-v1-lod0.glb` | `/double-traffic-mirror-post-v1-lod0.glb` | `.glb` | 0.25 MB | 2,788 | Medium | meshopt,quant,ktx2 • مهمة مستقبلية: Modern City (المدينة الحديثة) |
| `dumpster-v1-lod0.glb` | `/dumpster-v1-lod0.glb` | `.glb` | 1.07 MB | 9,452 | Medium | meshopt,quant,ktx2 |
| `explosive-barrel-v1-lod0 (1).glb` | `/explosive-barrel-v1-lod0 (1).glb` | `.glb` | 2.59 MB | 10,218 | High-Med | meshopt,quant,ktx2 |
| `faa59c8d-59c4-4e66-9e3d-59526a61fa4f.zip` | `/faa59c8d-59c4-4e66-9e3d-59526a61fa4f.zip` | `.zip` | 6.27 MB | — | Large / Archive | جاهز |
| `license.txt` | `/license.txt` | `.txt` | 0.5 KB | — | Compact | جاهز |
| `mossy_stone_wall_2k.blend` | `/mossy_stone_wall_2k.blend` | `.blend` | 0.0 KB | — | EMPTY (0 B) | جاهز |
| `opentop-main.zip` | `/opentop-main.zip` | `.zip` | 14.06 MB | — | Large / Archive | جاهز |
| `preview.png` | `/preview.png` | `.png` | 75.2 KB | — | Compact | جاهز |
| `red_brick_floor_2k.blend.zip` | `/red_brick_floor_2k.blend.zip` | `.zip` | 16.37 MB | — | Large / Archive | جاهز |
| `rustic_stone_wall_2k.blend` | `/rustic_stone_wall_2k.blend` | `.blend` | 0.0 KB | — | EMPTY (0 B) | جاهز |
| `sample.png` | `/sample.png` | `.png` | 73.8 KB | — | Compact | جاهز |
| `shooter-asset-library-main_30mo (1).zip` | `/shooter-asset-library-main_30mo (1).zip` | `.zip` | 27.89 MB | — | Large / Archive | جاهز |
| `stone-garden-bench.glb` | `/stone-garden-bench.glb` | `.glb` | 3.86 MB | 19,962 | High-Med | جاهز |
| `texture_Railcover-A-B_Unrealengine4-1.rar` | `/texture_Railcover-A-B_Unrealengine4-1.rar` | `.rar` | 5.88 MB | — | Large / Archive | جاهز |
| `three-military-tps-main.zip` | `/three-military-tps-main.zip` | `.zip` | 24.85 MB | — | Large / Archive | جاهز |
| `valle-morta-main_30mo-1.zip` | `/valle-morta-main_30mo-1.zip` | `.zip` | 26.22 MB | — | Large / Archive | جاهز |
| `wooden-military-crate.glb` | `/wooden-military-crate.glb` | `.glb` | 0.92 MB | 19,397 | High-Med | webp |
| `zombieland-master_30mo.zip` | `/zombieland-master_30mo.zip` | `.zip` | 27.67 MB | — | Large / Archive | جاهز |

## 7. الشخصيات والحركات والصوتيات (Characters, Animations & Audio) (57 ملف)

| الاسم | المسار | الصيغة | الحجم | المثلثات | الجودة | ملاحظات / تكرار |
|---|---|---|---|---:|---|---|
| `Breakdance Ending 1-1.fbx` | `/Breakdance Ending 1-1.fbx` | `.fbx` | 4.20 MB | — | High | جاهز |
| `Breakdance Freeze Var 3-1.fbx` | `/Breakdance Freeze Var 3-1.fbx` | `.fbx` | 4.18 MB | — | High | جاهز |
| `Catwalk Twist R To Walk 180-1.fbx` | `/Catwalk Twist R To Walk 180-1.fbx` | `.fbx` | 4.03 MB | — | High | جاهز |
| `Center Block.fbx` | `/Center Block.fbx` | `.fbx` | 3.96 MB | — | High | جاهز |
| `Change Direction-2.fbx` | `/Change Direction-2.fbx` | `.fbx` | 3.99 MB | — | High | جاهز |
| `Change Direction.fbx` | `/Change Direction.fbx` | `.fbx` | 3.99 MB | — | High | مكرر من `Change Direction-2.fbx` |
| `Chapa-Giratoria (1)-1.fbx` | `/Chapa-Giratoria (1)-1.fbx` | `.fbx` | 4.05 MB | — | High | جاهز |
| `Chapa-Giratoria-1.fbx` | `/Chapa-Giratoria-1.fbx` | `.fbx` | 4.05 MB | — | High | جاهز |
| `Crouch Idle 03 Looking Over-1.fbx` | `/Crouch Idle 03 Looking Over-1.fbx` | `.fbx` | 4.11 MB | — | High | جاهز |
| `Death From Right.fbx` | `/Death From Right.fbx` | `.fbx` | 4.05 MB | — | High | جاهز |
| `Death From The Front.fbx` | `/Death From The Front.fbx` | `.fbx` | 4.05 MB | — | High | جاهز |
| `Dodging.fbx` | `/Dodging.fbx` | `.fbx` | 3.95 MB | — | High | جاهز |
| `Dying.fbx` | `/Dying.fbx` | `.fbx` | 4.06 MB | — | High | جاهز |
| `Female Dance Pose-1.fbx` | `/Female Dance Pose-1.fbx` | `.fbx` | 3.84 MB | — | High | جاهز |
| `Firing Rifle.fbx` | `/Firing Rifle.fbx` | `.fbx` | 3.92 MB | — | High | جاهز |
| `Fist Fight A.fbx` | `/Fist Fight A.fbx` | `.fbx` | 4.10 MB | — | High | جاهز |
| `Fist Fight B.fbx` | `/Fist Fight B.fbx` | `.fbx` | 4.10 MB | — | High | جاهز |
| `Flying Kick.fbx` | `/Flying Kick.fbx` | `.fbx` | 3.95 MB | — | High | جاهز |
| `Grab And Put Back Rifle-1.fbx` | `/Grab And Put Back Rifle-1.fbx` | `.fbx` | 4.25 MB | — | High | جاهز |
| `Grab Rifle From The Side-1.fbx` | `/Grab Rifle From The Side-1.fbx` | `.fbx` | 4.01 MB | — | High | جاهز |
| `Gunplay-2.fbx` | `/Gunplay-2.fbx` | `.fbx` | 4.03 MB | — | High | جاهز |
| `Gunplay.fbx` | `/Gunplay.fbx` | `.fbx` | 4.03 MB | — | High | مكرر من `Gunplay-2.fbx` |
| `Hitem3d_30MB-1.glb` | `/Hitem3d_30MB-1.glb` | `.glb` | 25.75 MB | 500,000 | High / Hero | جاهز |
| `Hitem3d_30MB-3.glb` | `/Hitem3d_30MB-3.glb` | `.glb` | 25.75 MB | 500,000 | High / Hero | مكرر من `Hitem3d_30MB-1.glb` |
| `Hitem3d_30MB.glb` | `/Hitem3d_30MB.glb` | `.glb` | 25.75 MB | 500,000 | High / Hero | مكرر من `Hitem3d_30MB-1.glb` |
| `Illegal Elbow Punch (1)-1.fbx` | `/Illegal Elbow Punch (1)-1.fbx` | `.fbx` | 3.97 MB | — | High | جاهز |
| `Illegal Elbow Punch-2.fbx` | `/Illegal Elbow Punch-2.fbx` | `.fbx` | 3.97 MB | — | High | جاهز |
| `Illegal Elbow Punch.fbx` | `/Illegal Elbow Punch.fbx` | `.fbx` | 3.97 MB | — | High | مكرر من `Illegal Elbow Punch-2.fbx` |
| `Jab Cross.fbx` | `/Jab Cross.fbx` | `.fbx` | 3.96 MB | — | High | جاهز |
| `Jumping Down.fbx` | `/Jumping Down.fbx` | `.fbx` | 4.00 MB | — | High | جاهز |
| `Jumping.fbx` | `/Jumping.fbx` | `.fbx` | 3.92 MB | — | High | جاهز |
| `Left Turn W_Briefcase-1.fbx` | `/Left Turn W_Briefcase-1.fbx` | `.fbx` | 3.98 MB | — | High | جاهز |
| `Left Turn W_Briefcase.fbx` | `/Left Turn W_Briefcase.fbx` | `.fbx` | 3.98 MB | — | High | مكرر من `Left Turn W_Briefcase-1.fbx` |
| `Light Hit To Head-1.fbx` | `/Light Hit To Head-1.fbx` | `.fbx` | 3.89 MB | — | High | جاهز |
| `Light Hit To Head.fbx` | `/Light Hit To Head.fbx` | `.fbx` | 3.89 MB | — | High | مكرر من `Light Hit To Head-1.fbx` |
| `Meshy_AI_Black_Sentinel_20261228_texture (1).zip` | `/Meshy_AI_Black_Sentinel_20261228_texture (1).zip` | `.zip` | 17.72 MB | — | Large / Archive | جاهز |
| `Mutant Punch.fbx` | `/Mutant Punch.fbx` | `.fbx` | 3.91 MB | — | High | جاهز |
| `Pistol Kneeling Idle.fbx` | `/Pistol Kneeling Idle.fbx` | `.fbx` | 4.05 MB | — | High | جاهز |
| `Pistol_-_reload-1.glb` | `/Pistol_-_reload-1.glb` | `.glb` | 2.41 MB | 57,586 | High / Hero | جاهز |
| `Pistol_-_reload.glb` | `/Pistol_-_reload.glb` | `.glb` | 2.39 MB | 57,586 | High / Hero | جاهز |
| `Rigged_FBX-1.zip` | `/Rigged_FBX-1.zip` | `.zip` | 21.37 MB | — | Large / Archive | جاهز |
| `Walk Crouching Right.fbx` | `/Walk Crouching Right.fbx` | `.fbx` | 3.89 MB | — | High | جاهز |
| `Walk Forward Left.fbx` | `/Walk Forward Left.fbx` | `.fbx` | 3.89 MB | — | High | جاهز |
| `Walk With Rifle.fbx` | `/Walk With Rifle.fbx` | `.fbx` | 1.89 MB | — | High | جاهز |
| `combat-mech-v1-lod0.glb` | `/combat-mech-v1-lod0.glb` | `.glb` | 2.69 MB | 37,502 | High / Hero | meshopt,mat:emissive_strength,mat:transmission,quant |
| `dragon-studio-dance-with-demons-fight-music-316548.mp3` | `/dragon-studio-dance-with-demons-fight-music-316548.mp3` | `.mp3` | 7.29 MB | — | Large / Archive | جاهز |
| `female-sci-fi-soldier.glb` | `/female-sci-fi-soldier.glb` | `.glb` | 2.06 MB | 19,672 | High-Med | جاهز |
| `freesound_community-shell-hitting-ground-36-39821.mp3` | `/freesound_community-shell-hitting-ground-36-39821.mp3` | `.mp3` | 33.8 KB | — | Compact | جاهز |
| `model (3).glb` | `/model (3).glb` | `.glb` | 7.84 MB | 382,592 | High / Hero | webp,mat:transmission,quant |
| `model.glb` | `/model.glb` | `.glb` | 0.25 MB | 5,432 | Medium | quant |
| `model_light.fbx` | `/model_light.fbx` | `.fbx` | 16.26 MB | — | Large / Archive | جاهز |
| `riot-police-officer.glb` | `/riot-police-officer.glb` | `.glb` | 1.21 MB | 19,462 | High-Med | جاهز |
| `robot-soldier-1.glb` | `/robot-soldier-1.glb` | `.glb` | 2.37 MB | 19,784 | High-Med | جاهز |
| `sci-fi-combat-armor-suit-obj.zip` | `/sci-fi-combat-armor-suit-obj.zip` | `.zip` | 1.24 MB | — | High | جاهز |
| `space-marine-character.glb` | `/space-marine-character.glb` | `.glb` | 2.26 MB | 19,788 | High-Med | جاهز |
| `swat-police-officer.glb` | `/swat-police-officer.glb` | `.glb` | 1.15 MB | 19,984 | High-Med | جاهز |
| `universfield-fast-body-fall-impact-352725.mp3` | `/universfield-fast-body-fall-impact-352725.mp3` | `.mp3` | 33.0 KB | — | Compact | جاهز |

## تصنيف منفصل للمهمات المستقبلية (غير مبنية حالياً)

### Modern City (المدينة الحديثة) (20 أصل فريد)

- `blue-wedge-sports-coupe-optimized-1.glb` (2.07 MB)
- `bumper-cars-v2-lod0-1.glb` (2.75 MB)
- `city-bicycle-v1-lod0.glb` (2.82 MB)
- `city-bus-v1-lod0.glb` (0.61 MB)
- `city-litter-bin-v1-lod0 (1).glb` (6.28 MB)
- `city-taxi-v1-lod0.glb` (0.61 MB)
- `classic-coupe-v1-lod0 (1).glb` (1.44 MB)
- `classroom-v2-lod0.glb` (2.66 MB)
- `coaster-loading-station-v1-lod0 (2).glb` (1.47 MB)
- `coaster-track-crest-v1-lod0.glb` (0.98 MB)
- `coaster-track-drop-v1-lod0 (1).glb` (1.01 MB)
- `coaster-track-lift-hill-v1-lod0.glb` (1.18 MB)
- `coaster-track-straight-8-m-v1-lod0 (1).glb` (0.95 MB)
- `coaster-track-vertical-loop-v1-lod0 (1).glb` (1.21 MB)
- `commercial-range-v1-lod0.glb` (1.21 MB)
- `delivery-van-v1-lod0.glb` (0.58 MB)
- `double-traffic-mirror-post-v1-lod0.glb` (0.25 MB)
- `elevated-expressway-sound-barrier-v1-lod0-1.glb` (0.88 MB)
- `elevated-expressway-straight-v1-lod0 (1)-1.glb` (0.82 MB)
- `ferris-wheel-v2-lod0-1.glb` (1.79 MB)

### Maze (المتاهة) (5 أصل فريد)

- `bored-metro-tunnel-curve-right-v1-lod0-1.glb` (1.21 MB)
- `brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb` (2.47 MB)
- `catch-fence-v1-lod0.glb` (0.37 MB)
- `clipped-hedge-end-v1-lod0 (1).glb` (1.53 MB)
- `clipped-hedge-gap-v1-lod0.glb` (1.52 MB)

### Ruins (الآثار) (20 أصل فريد)

- `Ruin-1.obj` (0.50 MB)
- `Ruin.FBX` (0.24 MB)
- `Ruin.mtl` (0.00 MB)
- `War_ruintextures.rar` (3.46 MB)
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
- `war_ruin_usd.zip` (4.08 MB)

### Dungeon (الزنزانة) (11 أصل فريد)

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

## محتوى الأرشيفات الكبرى (محفوظة دون حذف)

- `fps-buildings-env-kit-main_30mo.zip` (26.8 MB): 288 GLB + 220 FBX/OBJ + AmbientCG asphalt/concrete/grass PBR.
- `shooter-asset-library-main_30mo (1).zip` (27.9 MB): 1,278 GLB + 3,309 PNG.
- `valle-morta-main_30mo-1.zip` (26.2 MB): 10 GLB (`tank`, `tank_wreck`, `heli`, enemies, weapons) + 73 PBR JPG (تم استخراج 24 خريطة PBR للمدينة المهجورة).
- `three-military-tps-main.zip` (24.8 MB): `Soldier.glb` + 2 HDR sky + 9 PBR textures.
- `Military_Assets_Shooter_30MB.zip` (26.1 MB): أصول Unreal Engine (`.uasset` — تتطلب تصدير من UE إلى GLB).
- `FreeSurvivalZombieKit-master.zip` (19.7 MB): أصول Unity/Blender (`.blend` / `.prefab` — غير مباشرة للويب).
- `zombieland-master_30mo.zip` (27.7 MB): أصول Windows/C++ قديمة (`.3ds`/`.ms3d`/`.bmp`).
- `war_ruin_usd.zip` (4.1 MB): خامات `Ruin` وملف `.usd`.
- `rocks_ground_06_2k.blend.zip` (20.6 MB) & `red_brick_floor_2k.blend.zip` (16.4 MB): حزم Blender + خرائط 2K.
- `Meshy_AI_Black_Sentinel_20261228_texture (1).zip` (17.7 MB): الشخصية الرئيسية محارب الصحراء وخامات PBR.
- `HK416-Blender-v003-2.zip` (27.4 MB): ملف Blender لسلاح HK416 (يُبقى ضمن مجموعة الأسلحة).
