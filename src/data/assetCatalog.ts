// Auto-generated from real workspace asset audit (see ASSET_CATALOG.md)
export interface AssetGroupSummary { id: string; titleAr: string; total: number; unique: number; mb: number; }
export interface FutureMissionBucket { id: string; titleAr: string; count: number; assets: string[]; }
export const ASSET_AUDIT_SUMMARY = {
  "totalRootFiles": 311,
  "duplicateFiles": 99,
  "groups": [
    {
      "id": "1_WEAPONS",
      "titleAr": "1. الأسلحة (Weapons — منفصلة عن البيئة)",
      "total": 21,
      "unique": 10,
      "mb": 73.6
    },
    {
      "id": "2_VFX",
      "titleAr": "2. المؤثرات البصرية والجسيمات (VFX & Particles — منفصلة عن البيئة)",
      "total": 20,
      "unique": 20,
      "mb": 24.4
    },
    {
      "id": "3_NATURE",
      "titleAr": "3. الطبيعة والتضاريس (Nature & Terrain)",
      "total": 30,
      "unique": 18,
      "mb": 51.9
    },
    {
      "id": "4_BUILDINGS",
      "titleAr": "4. المباني والمنشآت (Buildings & Structures)",
      "total": 97,
      "unique": 54,
      "mb": 113.0
    },
    {
      "id": "5_VEHICLES",
      "titleAr": "5. المركبات والآليات العسكرية والمدنية (Vehicles & Machinery)",
      "total": 41,
      "unique": 24,
      "mb": 48.6
    },
    {
      "id": "6_PROPS_AND_KITS",
      "titleAr": "6. العناصر وأثاث الشارع وحزم الأصول (Props, Barricades & Asset Kits)",
      "total": 45,
      "unique": 36,
      "mb": 241.0
    },
    {
      "id": "7_CHAR_ANIM_AUDIO",
      "titleAr": "7. الشخصيات والحركات والصوتيات (Characters, Animations & Audio)",
      "total": 57,
      "unique": 50,
      "mb": 240.5
    }
  ],
  "futureMissions": [
    {
      "id": "modern_city",
      "titleAr": "Modern City (المدينة الحديثة)",
      "assets": [
        "blue-wedge-sports-coupe-optimized-1.glb",
        "bumper-cars-v2-lod0-1.glb",
        "city-bicycle-v1-lod0.glb",
        "city-bus-v1-lod0.glb",
        "city-litter-bin-v1-lod0 (1).glb",
        "city-taxi-v1-lod0.glb",
        "classic-coupe-v1-lod0 (1).glb",
        "classroom-v2-lod0.glb",
        "coaster-loading-station-v1-lod0 (2).glb",
        "coaster-track-crest-v1-lod0.glb",
        "coaster-track-drop-v1-lod0 (1).glb",
        "coaster-track-lift-hill-v1-lod0.glb",
        "coaster-track-straight-8-m-v1-lod0 (1).glb",
        "coaster-track-vertical-loop-v1-lod0 (1).glb",
        "commercial-range-v1-lod0.glb",
        "delivery-van-v1-lod0.glb"
      ],
      "count": 20
    },
    {
      "id": "maze",
      "titleAr": "Maze (المتاهة)",
      "assets": [
        "bored-metro-tunnel-curve-right-v1-lod0-1.glb",
        "brick-sewer-tunnel-straight-v1-lod0 (2)-1.glb",
        "catch-fence-v1-lod0.glb",
        "clipped-hedge-end-v1-lod0 (1).glb",
        "clipped-hedge-gap-v1-lod0.glb"
      ],
      "count": 5
    },
    {
      "id": "ruins",
      "titleAr": "Ruins (الآثار)",
      "assets": [
        "Ruin-1.obj",
        "Ruin.FBX",
        "Ruin.mtl",
        "War_ruintextures.rar",
        "agra-fort-1.glb",
        "balinese-split-gate-1.glb",
        "bronze-field-cannon-v1-lod0 (1)-1.glb",
        "castle-curtain-wall-corner-turret-v1-lod0.glb",
        "castle-curtain-wall-end-cap-v1-lod0.glb",
        "castle-curtain-wall-stairs-v1-lod0.glb",
        "castle-curtain-wall-step-down-v1-lod0.glb",
        "castle-curtain-wall-step-up-v1-lod0.glb",
        "castle-curtain-wall-straight-v1-lod0.glb",
        "castle-gatehouse.glb",
        "castle-keep-v2-lod0.glb",
        "flanged-mace-v1-lod0 (1)-1.glb"
      ],
      "count": 20
    },
    {
      "id": "dungeon",
      "titleAr": "Dungeon (الزنزانة)",
      "assets": [
        "cemetery-fence-v1-lod0 (1).glb",
        "cemetery-gate-v1-lod0 (1).glb",
        "dungeon-ceiling-vault-v1-lod0 (1).glb",
        "dungeon-hanging-cage-v1-lod0 (2).glb",
        "dungeon-oak-door-v1-lod0.glb",
        "dungeon-pit-edge-v1-lod0 (1).glb",
        "dungeon-spike-trap-v1-lod0 (1).glb",
        "dungeon-stone-stairs-v1-lod0.glb",
        "dungeon-wall-arch-v1-lod0.glb",
        "dungeon-wall-corner-outer-v1-lod0.glb",
        "dungeon-wall-end-cap-v1-lod0 (1)-1.glb"
      ],
      "count": 11
    }
  ],
  "warnings": [
    "13 ملف خامات داخل /textures/ بحجم 0 بايت — تم تعويضها بخامات PBR حقيقية مستخرجة.",
    "ملف Non confirmé 71811.crdownload (1.25 MB) غير مكتمل — محفوظ دون حذف.",
    "تم الحفاظ على فصل الأسلحة (Weapons) والمؤثرات (VFX) عن أصول البيئة بالكامل."
  ]
} as const;
