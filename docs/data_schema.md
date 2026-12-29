# データスキーマ定義（data_schema.md）

すべてのJSONは `base` → `versions/{chaos|logos}` → `dlc1` → `dlc2` の順で読み込み、同じ `id` があれば後発のデータで上書きマージする。

## 1. ポケモン（`data/base/pokemon.json`）
配列ではなく、`id` をキーにしたオブジェクト形式で管理する。

```json
{
  "001": {
    "id": "001",
    "name": "レグニオン",
    "types": ["fire", "fighting"],
    "baseStats": { "hp": 85, "atk": 115, "def": 80, "spa": 70, "spd": 75, "spe": 105 },
    "abilities": ["nessho"],
    "evolution": { "level": 36, "to": "002" },
    "learnset": {
      "levelUp": [
        { "level": 1, "move": "ember" },
        { "level": 18, "move": "flame_charge" }
      ],
      "tm": ["protect", "swords_dance"]
    },
    "sprite": {
      "frontGif": "001.gif",
      "frontPng": "001.png"
    }
  }
}