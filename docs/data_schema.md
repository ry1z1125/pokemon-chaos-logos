# データスキーマ定義（docs/data_schema.md）

対象作品：『ポケットモンスター カオス / ロゴス』（本編＋2部作DLC）
ステータス：仮決め正本・最終版（2026-12-30）

## 0. 共通ルール・命名規則

- **読み込み・マージ順**：`base` → `versions/{chaos|logos}` → `dlc1` → `dlc2` の順で読み込み、同じ `id` があれば後発データで上書きマージする。
- **データ構造**：原則として配列ではなく、`id` をキーにしたオブジェクト形式で管理する。
- **ID・ファイル命名規則**：
  - 技・特性・道具・マップ・トレーナーなどのIDは **小文字スネークケース**（例：`flare_blitz` / `soul_lens` / `route_01`）。
  - ポケモンIDは3桁ゼロ埋め文字列（例：`"001"` / `"150"`）。
  - バトル用スプライトは小文字ファイル名でGIF（待機モーション）とPNG（こおり／ねむり／ひんし停止）をペア配置する（例：`001.gif`・`001.png`、背面任意：`001_back.gif`・`001_back.png`）。
- **パス参照原則**：`pokemon.json`・`trainers.json`・`encounters.json`・`recipes.json` からは、必ず `data/base/` に定義済みのIDのみを参照する。
- **天候ID（9種）**：`sun` / `rain` / `sand` / `snow` / `hail` / `ash` / `dense_fog` / `darkness` / `dazzling_light`
- **フィールドID（6種）**：`electric` / `grassy` / `psychic` / `misty` / `metal` / `frost`
- **状態異常ID**：`brn`（やけど）/ `psn`（どく）/ `tox`（もうどく）/ `par`（まひ）/ `slp`（ねむり）/ `frz`（こおり）/ `confusion`（混乱フラグは別管理 `confused`）

---

## 1. ポケモン（`data/base/pokemon.json`）

必須キー・拡張キー：`id`, `name`, `types`, `baseStats`, `abilities`（最大3枠）, `learnset`（`levelUp`, `tm`）, `sprite`（`frontGif`, `frontPng`）
任意キー：`originNote`（異界図鑑メモ）, `evolution`, `abilityConfig`（種族別パラメータ指定用）

```json
{
  "001": {
    "id": "001",
    "name": "レグニオン",
    "types": ["fire", "steel"],
    "baseStats": { "hp": 85, "atk": 115, "def": 80, "spa": 70, "spd": 75, "spe": 105 },
    "abilities": ["nessho"],
    "originNote": "記録にある姿と比べ、窮地で内なる炎が鋼を赤熱させる性質が強い。",
    "evolution": { "level": 36, "to": "002" },
    "abilityConfig": {},
    "learnset": {
      "levelUp": [
        { "level": 1, "move": "flare_blitz" },
        { "level": 1, "move": "counter" },
        { "level": 1, "move": "protect" },
        { "level": 1, "move": "swords_dance" }
      ],
      "tm": ["protect", "swords_dance"]
    },
    "sprite": {
      "frontGif": "001.gif",
      "frontPng": "001.png"
    }
  }
}
```

### 初期テスト主要5体の正本タイプ（仮決め統一）

| ID | ポケモン名 | 仮決め正本タイプ | 旧テストJSON仮値 | 固有特性ID |
| :--- | :--- | :--- | :--- | :--- |
| `001` | レグニオン | `["fire", "steel"]` | `["fire", "fighting"]` | `nessho` |
| `002` | ルミナーガ | `["water", "psychic"]` | `["water", "fairy"]` | `suimenkyo` |
| `003` | ヴォイドラス | `["dragon", "ghost"]` | `["dark", "dragon"]` | `kyomeishin` |
| `150` | イグニヴェイン | `["fire", "dragon"]` | 変更なし | `rekka_no_kodou` |
| `151` | クロノヴァ | `["psychic", "steel"]` | 変更なし | `jiku_no_kusabi` |

---

## 2. 技（`data/base/moves.json`）

必須キー：`id`, `name`, `type`, `category`, `power`, `accuracy`, `pp`, `priority`, `target`, `contact`, `alwaysCrit`, `bypassProtect`, `flags`, `burstRule`
任意キー：`secondary`, `recoil`, `multiHit`, `description`

```json
{
  "ember": {
    "id": "ember",
    "name": "ひのこ",
    "type": "fire",
    "category": "special",
    "power": 40,
    "accuracy": 100,
    "pp": 25,
    "priority": 0,
    "target": "single",
    "contact": false,
    "alwaysCrit": false,
    "bypassProtect": false,
    "flags": [],
    "burstRule": "standard",
    "secondary": { "status": "brn", "chance": 10 },
    "description": "小さな炎を相手に発射して攻撃する。やけど状態にすることがある。"
  }
}
```

- `category`: `"physical" | "special" | "status"`
- `target`: `"single" | "all_foes" | "all" | "self" | "ally"`（UI表示側で `all_others` / `allies` / `field` を使う場合は表示層でマッピング）
- `accuracy`: `number | true | null`（`true` / `null` は必中）
- `contact`: `boolean`（`true`＝接触／ひかり0.75倍対象、`false`＝非接触／くらやみ0.75倍対象）
- `alwaysCrit`: `boolean`（`true`＝技固有の確定急所／のうむ下でも有効）
- `bypassProtect`: `boolean`（`true`＝通常のまもる系貫通。ただし『ソウル・リカバー』の完全絶対防御は貫通不可）
- `flags`: 文字列配列。判定用基本キーは `"sound"` / `"powder"` / `"slice"` / `"bite"`
  - ※UIアイコン側（`move_flag_icons/`）の `slicing` / `biting` と表記差があるため、JSON正本は `"slice"` / `"bite"` とし、UI表示層でアイコンファイル名へ変換する。
- `burstRule`:
  - `"standard"`：そのまま『ソウル・バースト』（威力変動・連続技を含む）
  - `"impact"`：『ソウル・インパクト』へ自動変換（一撃必殺・カウンター系・割合/固定ダメージ・溜め・優先度マイナス攻撃技）
  - `"recover"`：『ソウル・リカバー』へ自動変換（すべての変化技・ランダム／コピー系変化技）
  - `"disabled"`：発動不可（`struggle`／わるあがきのみ）
- `secondary`（任意）：
  - `status`: 状態異常ID（例：`"brn"`, `"par"`, `"psn"`, `"tox"`, `"slp"`, `"frz"`, `"confusion"`）
  - `chance`: 発動確率（0〜100）。てんのめぐみ等で実効確率が上がる場合は、元確率を `baseChance` に保持する（のうむ判定で元確率 `< 100` を無効化）。
  - `flinch`: `boolean`
  - `boosts`: `{ "atk": -1 }` のようなランク変動オブジェクト

---

## 3. 特性（`data/base/abilities.json`）

必須キー：`id`, `name`, `description`, `isCustom`, `hook`
※`hook` の文字列は `js/battle/effectsHandler.js` の `ABILITY_HOOKS` と一致させる。

```json
{
  "nessho": {
    "id": "nessho",
    "name": "ねっしょう",
    "description": "HP1/2以下のとき、攻撃の威力が1.3倍になる。",
    "isCustom": true,
    "hook": "damage_low_hp_atk_1_3"
  }
}
```

- `isCustom`: `boolean`（独自新特性は `true`、既存特性および既存特性の微調整枠は `false`）
- `hook`: エンジン側フック識別子（例：`onSwitchIn_weather_hail`, `ignore_acc_drop_eva_up_and_darkness_penalty`）

---

## 4. 道具（`data/base/items.json`）

必須キー：`id`, `name`, `category`, `consumable`, `description`
任意キー：`price`, `effect`（`type` / `target` / `value` 等）, `battleHook`

```json
{
  "soul_lens": {
    "id": "soul_lens",
    "name": "ソウルレンズ",
    "category": "battle_item",
    "consumable": true,
    "price": 0,
    "description": "HP満タン時に攻撃バーストを使うと威力1.5倍になる。",
    "battleHook": "burst_full_hp_power_1_5"
  },
  "icy_rock": {
    "id": "icy_rock",
    "name": "つめたいいわ",
    "category": "battle_item",
    "consumable": false,
    "price": 4000,
    "description": "天候を「ゆき」にすると8ターン持続する（あられ非対応）。",
    "effect": { "extendsWeather": "snow", "turns": 8 }
  }
}
```

- **天候延長道具（既存4種のみ8T）**：
  - `heat_rock`（`sun`）
  - `damp_rock`（`rain`）
  - `smooth_rock`（`sand`）
  - `icy_rock`（`snow` 専用／`hail` 非対応）
- **新規5天候（`hail` / `ash` / `dense_fog` / `darkness` / `dazzling_light`）**：延長道具なし（基本5T固定）。
- **フィールド延長道具**：`terrain_extender`（全フィールド6種に8T対応）。
- **category 推奨値**：`"battle_item" | "medicine" | "ball" | "material" | "key_item"`

---

## 5. ちょうごうレシピ（`data/base/recipes.json` ※要素6で詳細確定・予約スキーマ）

必須キー（仮）：`id`, `name`, `ingredients`, `result`
任意キー（仮）：`cost`, `unlockFlag`, `description`

```json
{
  "craft_super_potion": {
    "id": "craft_super_potion",
    "name": "いいキズぐすり調合",
    "ingredients": [
      { "itemId": "potion", "count": 2 }
    ],
    "result": { "itemId": "super_potion", "count": 1 },
    "cost": 0,
    "unlockFlag": null,
    "description": "キズぐすりを調合して回復量を高める。"
  }
}
```

※`ingredients[].itemId` と `result.itemId` は、必ず `data/base/items.json` に存在するIDを参照する。

---

## 6. バージョン差分（`data/versions/chaos.json` / `logos.json`）

```json
{
  "version": "chaos",
  "title": "ポケットモンスター カオス",
  "saveKey": "pcl_save_chaos",
  "encounters": {
    "route_01": [
      { "pokemonId": "001", "rate": 50 },
      { "pokemonId": "003", "rate": 50 }
    ]
  },
  "legendaryEvent": {
    "altar_boss": "150",
    "bgm": "bgm_chaos_legend.mp3"
  },
  "shopOverride": {
    "featuredItem": "soul_lens"
  },
  "pokemonOverrides": {}
}
```

- 限定ポケモン本体も `data/base/pokemon.json` に全種収録し、出現・イベント・ショップ差分・世界線特性の上書きのみを `versions/*.json` に記載する。

---

## 7. トレーナー・野生出現・DLCマニフェスト（Phase 2〜5参照枠）

- `data/base/trainers.json`：手持ちの `pokemonId`・`moves`・`item`・`aiProfile`（例：`kagari_red_gauge` / `seira_counter`）を保持するオブジェクト形式。
- `data/base/encounters.json`：マップIDをキーにした出現テーブル（`pokemonId`, `minLv`, `maxLv`, `rate`）。
- `data/dlc1/manifest.json`・`data/dlc2/manifest.json`：DLC有効化スイッチ・バージョン番号・読込ファイル一覧。

---

## 8. 参照正本・禁止事項

- 廃止・参照禁止の旧記述：
  - ×「バースト＝優先度+1」（正本：同優先度内最速）
  - ×「一撃必殺・カウンター等は選択不可」（正本：『ソウル・インパクト』へ自動変換）
  - ×「すいめんきょう＝先制技のダメージ半減」（正本：相手のバースト攻撃ダメージを半減 ※かたやぶり系で貫通可）
- 関連正本ドキュメント：
  - `docs/soul_burst_spec.md`（ソウル・バースト完全仕様書・公式裁定集）
  - 全天候9種・全フィールド6種 完全仕様書・裁定集
  - バタフライエフェクト世界線・特性＆技再設計ガイドライン