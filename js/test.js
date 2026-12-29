function cloneObj(o) { return typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o)); }

// js/test.js — ポケットモンスター カオス / ロゴス UI単体テスト用（index.htmlとは完全分離）
// ※ localStorage（pcl_save_chaos / pcl_save_logos）や既存 battleEngine には一切干渉しません。

const BATTLE_BASE = "./assets/images/ui/battle";
const MENU_BASE = "./assets/images/ui/menu";

// ===== 1. TYPE CHART (18 types — standard defensive multipliers) =====
const TYPE_CHART = {
  normal:   { rock: 0.5, ghost: 0, steel: 0.5 },
  fire:     { fire: 0.5, water: 0.5, grass: 2, ice: 2, bug: 2, rock: 0.5, dragon: 0.5, steel: 2 },
  water:    { fire: 2, water: 0.5, grass: 0.5, ground: 2, rock: 2, dragon: 0.5 },
  grass:    { fire: 0.5, water: 2, grass: 0.5, poison: 0.5, ground: 2, flying: 0.5, bug: 0.5, rock: 2, dragon: 0.5, steel: 0.5 },
  electric: { water: 2, electric: 0.5, grass: 0.5, ground: 0, flying: 2, dragon: 0.5 },
  ice:      { fire: 0.5, water: 0.5, grass: 2, ice: 0.5, ground: 2, flying: 2, dragon: 2, steel: 0.5 },
  fighting: { normal: 2, ice: 2, poison: 0.5, flying: 0.5, psychic: 0.5, bug: 0.5, rock: 2, ghost: 0, dark: 2, steel: 2, fairy: 0.5 },
  poison:   { grass: 2, poison: 0.5, ground: 0.5, rock: 0.5, ghost: 0.5, steel: 0, fairy: 2 },
  ground:   { fire: 2, electric: 2, grass: 0.5, poison: 2, flying: 0, bug: 0.5, rock: 2, steel: 2 },
  flying:   { electric: 0.5, grass: 2, fighting: 2, bug: 2, rock: 0.5, steel: 0.5 },
  psychic:  { fighting: 2, poison: 2, psychic: 0.5, dark: 0, steel: 0.5 },
  bug:      { fire: 0.5, grass: 2, fighting: 0.5, poison: 0.5, flying: 0.5, psychic: 2, ghost: 0.5, dark: 2, steel: 0.5, fairy: 0.5 },
  rock:     { fire: 2, ice: 2, fighting: 0.5, ground: 0.5, flying: 2, bug: 2, steel: 0.5 },
  ghost:    { normal: 0, psychic: 2, ghost: 2, dark: 0.5 },
  dragon:   { dragon: 2, steel: 0.5, fairy: 0 },
  dark:     { fighting: 0.5, psychic: 2, ghost: 2, dark: 0.5, fairy: 0.5 },
  steel:    { fire: 0.5, water: 0.5, electric: 0.5, ice: 2, rock: 2, steel: 0.5, fairy: 2 },
  fairy:    { fire: 0.5, fighting: 2, poison: 0.5, dragon: 2, dark: 2, steel: 0.5 },
};

// ===== 2. FALLBACK STYLE TABLES (overridden if battle_ui_manifest.json loads) =====
const FALLBACK_TYPES = {
  normal:   { name: "ノーマル",   bg: "#F1F3F6", border: "#90979F", lip: "#666D76", accent: "#90979F" },
  fire:     { name: "ほのお",     bg: "#FEF0E3", border: "#EB8E44", lip: "#BA6222", accent: "#F19A4E" },
  water:    { name: "みず",       bg: "#E7F2FD", border: "#588DD1", lip: "#3662A2", accent: "#588DD1" },
  grass:    { name: "くさ",       bg: "#EAF6E6", border: "#74AC61", lip: "#4A7C3E", accent: "#74AC61" },
  electric: { name: "でんき",     bg: "#FEF9E0", border: "#DEB62E", lip: "#B08A16", accent: "#E8C23E" },
  ice:      { name: "こおり",     bg: "#E6F6F6", border: "#70B8B8", lip: "#48888A", accent: "#7CC0C0" },
  fighting: { name: "かくとう",   bg: "#FAE9EC", border: "#C95969", lip: "#923644", accent: "#C95969" },
  poison:   { name: "どく",       bg: "#F4EAFA", border: "#A675C4", lip: "#764A94", accent: "#A675C4" },
  ground:   { name: "じめん",     bg: "#F9EDE4", border: "#D28050", lip: "#9A562E", accent: "#D28050" },
  flying:   { name: "ひこう",     bg: "#ECF1FC", border: "#8CA2D6", lip: "#5E72A8", accent: "#92A8D9" },
  psychic:  { name: "エスパー",   bg: "#FDECEA", border: "#E8786C", lip: "#B64E44", accent: "#EE8276" },
  bug:      { name: "むし",       bg: "#F2F7E4", border: "#94AE3E", lip: "#6A8026", accent: "#98B244" },
  rock:     { name: "いわ",       bg: "#F7F2E7", border: "#B8A276", lip: "#887650", accent: "#C2AE84" },
  ghost:    { name: "ゴースト",   bg: "#E8ECF8", border: "#566BAC", lip: "#38487E", accent: "#566BAC" },
  dragon:   { name: "ドラゴン",   bg: "#E4EEFC", border: "#2D6BC2", lip: "#1C4890", accent: "#2D6BC2" },
  dark:     { name: "あく",       bg: "#EAE9EF", border: "#595563", lip: "#383442", accent: "#595563" },
  steel:    { name: "はがね",     bg: "#EAF2F6", border: "#628BA1", lip: "#426276", accent: "#628BA1" },
  fairy:    { name: "フェアリー", bg: "#FDEEFC", border: "#DA8AD6", lip: "#A85EA6", accent: "#E298DE" },
};

const FALLBACK_EFF = {
  super4:  { label: "★ちょうばつぐん",   mult: "4×",  bg: "#C42434", border: "#76101A", fg: "#FFEE88" },
  super:   { label: "◎こうかばつぐん",   mult: "2×",  bg: "#E04838", border: "#92221A", fg: "#FFFFFF" },
  normal:  { label: "○こうかあり",       mult: "1×",  bg: "#486888", border: "#2A4058", fg: "#FFFFFF" },
  resist:  { label: "△いまひとつ",       mult: "1/2", bg: "#6C7E96", border: "#445266", fg: "#FFFFFF" },
  resist4: { label: "▲かなりいまひとつ", mult: "1/4", bg: "#4A5880", border: "#2A3452", fg: "#E0EAFC" },
  immune:  { label: "×こうかなし",       mult: "0×",  bg: "#383E48", border: "#1E222A", fg: "#E8ECF2" },
  status:  { label: "―へんか技",         mult: "",    bg: "#808C9C", border: "#545E6E", fg: "#FFFFFF" },
  recover: { label: "―防御・回復",       mult: "",    bg: "#2C76CC", border: "#184A8C", fg: "#FFFFFF" },
};

const STATUS_BADGES = {
  psn: { label: "どく",   bg: "#9C4CC4", fg: "#FFFFFF" },
  brn: { label: "やけど", bg: "#E25C3A", fg: "#FFFFFF" },
  par: { label: "まひ",   bg: "#E8AE22", fg: "#302208" },
  slp: { label: "ねむり", bg: "#6A7C94", fg: "#FFFFFF" },
  frz: { label: "こおり", bg: "#48B6E0", fg: "#122A3E" },
};

const WEATHER_OPTIONS = [
  { id: "none",                 label: "なし",             accent: "#909EB2", bg: "#EEF2F8", rem: "なし" },
  { id: "weather_sun",          label: "晴れ",             accent: "#E89424", bg: "#FEF3DA", rem: "あと 4T" },
  { id: "weather_harsh_sun",    label: "快晴",             accent: "#E06026", bg: "#FDECE2", rem: "あと 4T" },
  { id: "weather_cloudy",       label: "曇り",             accent: "#8694A8", bg: "#ECEFF4", rem: "あと 4T" },
  { id: "weather_rain",         label: "雨",               accent: "#3A88DA", bg: "#E4F1FE", rem: "あと 4T" },
  { id: "weather_thunderstorm", label: "雷雨",             accent: "#4C5CA8", bg: "#E7EAF8", rem: "あと 4T" },
  { id: "weather_snow",         label: "雪",               accent: "#6CBADA", bg: "#E6F5FB", rem: "あと 4T" },
  { id: "weather_blizzard",     label: "吹雪",             accent: "#4C9ECC", bg: "#E2F2FA", rem: "あと 4T" },
  { id: "weather_hail",         label: "霰（あられ）",     accent: "#5690C0", bg: "#E8F4FC", rem: "あと 4T" },
  { id: "weather_sand",         label: "砂嵐",             accent: "#BC8444", bg: "#F8EFE0", rem: "あと 4T" },
  { id: "weather_fog",          label: "霧",               accent: "#94A4B6", bg: "#EDF1F5", rem: "あと 4T" },
  { id: "weather_dense_fog",    label: "濃霧（のうむ）",   accent: "#627284", bg: "#E6EBF0", rem: "あと 4T" },
  { id: "weather_ashfall",      label: "降灰（こうはい）", accent: "#6C5A52", bg: "#EFEAE8", rem: "あと 4T" },
];

const TERRAIN_OPTIONS = [
  { id: "none",             label: "なし",         accent: "#909EB2", bg: "#EEF2F8", rem: "なし" },
  { id: "terrain_electric", label: "エレキF",      accent: "#DEAE24", bg: "#FEF8E0", rem: "あと 3T" },
  { id: "terrain_grass",    label: "グラスF",      accent: "#48A85E", bg: "#E4F6E8", rem: "あと 3T" },
  { id: "terrain_misty",    label: "ミストF",      accent: "#DE80C4", bg: "#FDEEF8", rem: "あと 3T" },
  { id: "terrain_psychic",  label: "サイコF",      accent: "#E2668A", bg: "#FDEBF0", rem: "あと 3T" },
  { id: "terrain_frost",    label: "フロストF",    accent: "#4AB2CC", bg: "#E2F6FA", rem: "あと 3T" },
  { id: "terrain_metal",    label: "メタルF",      accent: "#68849E", bg: "#E8EFF4", rem: "あと 3T" },
];

const FALLBACK_FLAGS = {
  contact:     { label: "接触",       bg: "#FEECE4", border: "#DE663A", fg: "#B03A18" },
  non_contact: { label: "非接触",     bg: "#F0F4F8", border: "#98A6B8", fg: "#4E5C70" },
  sound:       { label: "音",         bg: "#E2F6F6", border: "#3AA6AE", fg: "#186C74" },
  pulse:       { label: "波動",       bg: "#E4F2FE", border: "#408ED6", fg: "#1C5698" },
  bullet:      { label: "弾・爆弾",   bg: "#FEF4DE", border: "#D8942A", fg: "#945C0E" },
  punch:       { label: "パンチ",     bg: "#FCE8EC", border: "#CE4E60", fg: "#942638" },
  biting:      { label: "牙・あご",   bg: "#FAEEE2", border: "#B87240", fg: "#80441C" },
  slicing:     { label: "切る",       bg: "#E8F0F8", border: "#6080A2", fg: "#304C6C" },
  powder:      { label: "粉・胞子",   bg: "#E8F6E4", border: "#62A452", fg: "#346C28" },
  wind:        { label: "風",         bg: "#E8F6F2", border: "#4AA894", fg: "#206E60" },
  recoil:      { label: "反動あり",   bg: "#FDE6EA", border: "#D24450", fg: "#9E202C" },
  drain:       { label: "吸収",       bg: "#E4F7EA", border: "#3EA868", fg: "#1C703E" },
  multihit:    { label: "連続技",     bg: "#ECECFC", border: "#6668C6", fg: "#3A3A8E" },
  sub_bypass:  { label: "身代り貫通", bg: "#F4EAFC", border: "#9862C6", fg: "#62308E" },
  defrost:     { label: "こおり解除", bg: "#FEF0E0", border: "#E48436", fg: "#A24E12" },
  protect_ok:  { label: "まもる可",   bg: "#EEF3F8", border: "#8494A8", fg: "#425268" },
  protect_brk: { label: "まもる貫通", bg: "#FDE8EA", border: "#CC3E4C", fg: "#961C2A" },
  charge:      { label: "溜め技",     bg: "#F8F0E0", border: "#B88838", fg: "#7A5214" },
  ohko:        { label: "一撃必殺",   bg: "#F8E0E4", border: "#B02432", fg: "#84121E" },
  self_move:   { label: "自分対象",   bg: "#E8F2FE", border: "#4A8AD4", fg: "#205498" },
};

const FALLBACK_TARGETS = {
  single:     { label: "相手1体" },
  all_foes:   { label: "相手全体" },
  all_others: { label: "自分以外全体" },
  self:       { label: "自分" },
  allies:     { label: "味方全体" },
  field:      { label: "場全体" },
};

const MENU_ITEMS = [
  { id: "pokemon",  label: "ポケモン" },
  { id: "pokedex",  label: "ポケモン図鑑" },
  { id: "bag",      label: "バッグ" },
  { id: "map",      label: "タウンマップ" },
  { id: "trainer",  label: "トレーナー" },
  { id: "report",   label: "レポート" },
  { id: "craft",    label: "ちょうごう" },
  { id: "settings", label: "設定" },
  { id: "portal",   label: "ポケポータル" },
  { id: "close",    label: "とじる" },
];

// ===== 3. TEST MOVES & POKEMON DATA (aligned with notebook spec) =====
const TEST_MOVES = {
  flare_blitz: {
    id: "flare_blitz",
    name: "フレアドライブ",
    type: "fire",
    category: "physical",
    power: 120,
    accuracy: 100,
    pp: 15,
    ppCur: 12,
    priority: 0,
    target: "single",
    recoil: 1 / 3,
    secondary: { text: "やけど状態にする（＋与ダメ1/3の反動）", chance: "10%" },
    description: "ほのおを まとって とっしんする。じぶんも かなり ダメージを うける。",
    flags: ["contact", "recoil", "defrost", "protect_ok"],
    burstRule: "standard",
  },
  snarl: {
    id: "snarl",
    name: "バークアウト",
    type: "dark",
    category: "special",
    power: 55,
    accuracy: 95,
    pp: 15,
    ppCur: 15,
    priority: 0,
    target: "all_foes",
    secondary: { text: "相手の とくこう(C)を 1段階さげる", chance: "100%" },
    description: "はげしい どなりごえで あいてぜんたいを おびえさせて こうげきする。",
    flags: ["non_contact", "sound", "sub_bypass", "protect_ok"],
    burstRule: "standard",
  },
  counter: {
    id: "counter",
    name: "カウンター",
    type: "fighting",
    category: "physical",
    power: null,
    accuracy: 100,
    pp: 20,
    ppCur: 20,
    priority: -5,
    target: "single",
    secondary: { text: "追加効果なし（受けた物理ダメ2倍返し）", chance: "なし" },
    description: "あいてから うけた ぶつりこうげきの ダメージを 2ばいにして かえす。",
    flags: ["contact", "protect_ok"],
    burstRule: "impact",
  },
  protect: {
    id: "protect",
    name: "まもる",
    type: "normal",
    category: "status",
    power: null,
    accuracy: null,
    pp: 10,
    ppCur: 10,
    priority: 4,
    target: "self",
    secondary: { text: "連続でだすと しっぱいしやすい", chance: "なし" },
    description: "そのターンの あいての こうげきを まったく うけなくする。",
    flags: ["non_contact", "self_move"],
    burstRule: "recover",
  },
  moonblast: {
    id: "moonblast",
    name: "ムーンフォース",
    type: "fairy",
    category: "special",
    power: 95,
    accuracy: 100,
    pp: 15,
    ppCur: 14,
    priority: 0,
    target: "single",
    secondary: { text: "相手の とくこう(C)を 1段階さげる", chance: "30%" },
    description: "つきの ちからを かりて こうげきする。",
    flags: ["non_contact", "protect_ok"],
    burstRule: "standard",
  },
  earthquake: {
    id: "earthquake",
    name: "じしん",
    type: "ground",
    category: "physical",
    power: 100,
    accuracy: 100,
    pp: 10,
    ppCur: 10,
    priority: 0,
    target: "all_others",
    secondary: { text: "追加効果なし（あなをほる中2倍）", chance: "なし" },
    description: "じしんの いりょくで じぶんの まわりに いるものを こうげきする。",
    flags: ["non_contact", "protect_ok"],
    burstRule: "standard",
  },
};

const TEST_ENEMIES = {
  "151": {
    id: "151",
    name: "クロノヴァ",
    gender: "",
    level: 50,
    types: ["psychic", "steel"],
    maxHp: 175,
    curHp: 105, // 60%
    ability: "じくうのくさび",
    item: "ブレイクガード",
    status: "par",
    stages: { atk: 0, def: 1, spa: 1, spd: 1, spe: 0 },
    partyBalls: ["ok", "ok", "status", "empty", "empty", "empty"],
    spriteFile: "./assets/images/pokemon/151.gif",
    fallbackNote: "※ 相手HPは残量％表示。未発動の特性・持ち物は『？？？』表示",
  },
  "002": {
    id: "002",
    name: "ルミナーガ",
    gender: "F",
    level: 50,
    types: ["water", "fairy"],
    maxHp: 160,
    curHp: 148, // 93%
    ability: "すいめんきょう",
    item: "？？？",
    status: null,
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    partyBalls: ["ok", "ok", "faint", "empty", "empty", "empty"],
    spriteFile: "./assets/images/pokemon/002.gif",
    fallbackNote: "※ すいめんきょう：バースト攻撃ダメージを半減",
  },
  "003": {
    id: "003",
    name: "ヴォイドラス",
    gender: "M",
    level: 50,
    types: ["dark", "dragon"],
    maxHp: 163,
    curHp: 163,
    ability: "きょうめいしん",
    item: "ねばりのバンド",
    status: null,
    stages: { atk: 1, def: 0, spa: 0, spd: 0, spe: 1 },
    partyBalls: ["ok", "ok", "ok", "empty", "empty", "empty"],
    spriteFile: "./assets/images/pokemon/003.gif",
    fallbackNote: "※ きょうめいしん：相手がバーストすると自分のS+1",
  },
  "150": {
    id: "150",
    name: "イグニヴェイン",
    gender: "M",
    level: 50,
    types: ["fire", "dragon"],
    maxHp: 168,
    curHp: 44, // 26% red!
    ability: "れっかのこどう",
    item: "ねばりのバンド",
    status: null,
    stages: { atk: 1, def: 0, spa: 0, spd: 0, spe: 0 },
    partyBalls: ["ok", "status", "faint", "empty", "empty", "empty"],
    spriteFile: "./assets/images/pokemon/150.gif",
    fallbackNote: "※ れっかのこどう：HP1/2以下で毎ターンA+1",
  },
};

function createInitialState() {
  const enemy = cloneObj(TEST_ENEMIES["151"]);
  return {
    turn: 3,
    screenView: "command", // 'command' | 'moves'
    burstArmed: false,
    burstUsed: false,
    enemyBurstUsed: false,
    forceEnemyClash: false,
    moveDescOpen: false,
    moveDescTab: 0,
    statusModalOpen: false,
    statusModalSide: "player", // 'player' | 'enemy'
    discMode: "black_disc",
    weather: "weather_hail",
    terrain: "terrain_frost",
    trickRoom: false,
    sideEffects: {
      player: { tailwind: 2, reflect: 0, lightScreen: 0, stealthRock: false },
      enemy:  { tailwind: 0, reflect: 3, lightScreen: 0, stealthRock: true },
    },
    player: {
      id: "001",
      name: "レグニオン",
      gender: "M",
      level: 50,
      types: ["fire", "fighting"],
      maxHp: 145,
      curHp: 38, // red gauge ready for immediate Soul Burst testing!
      expRatio: 0.72,
      ability: "ねっしょう",
      item: "ソウルレンズ",
      status: null,
      stages: { atk: 2, def: 0, spa: 0, spd: -1, spe: 0 },
      subRanks: { acc: 0, eva: 0, crit: 0 },
      partyBalls: ["ok", "ok", "ok", "empty", "empty", "empty"],
      spriteFile: "./assets/images/pokemon/001.gif",
      moveIds: ["flare_blitz", "snarl", "counter", "protect"],
      moves: cloneObj(TEST_MOVES),
    },
    enemy,
    logs: [
      { turn: "T3", tag: "進行",   color: "#4C688A", text: "ターン3：コマンド選択中（ソウル・バースト発動可）" },
      { turn: "T2", tag: "反動",   color: "#D6444E", text: "味方 レグニオンは反動を受けた！（残り 38/145・赤ゲージ）" },
      { turn: "T2", tag: "ばつぐん", color: "#E26030", text: "レグニオンの『フレアドライブ』→ 相手 残り60%（壁で軽減）" },
      { turn: "T2", tag: "補助",   color: "#3A88D6", text: "相手 クロノヴァは『リフレクター』を展開！（あと3T）" },
      { turn: "T1", tag: "設置",   color: "#A87C44", text: "相手側に『ステルスロック』がまかれた！" },
      { turn: "場", tag: "展開",   color: "#4CAE8C", text: "フロストF（あと3T）・天候：あられ（あと4T）展開中" },
    ],
    miniLog: "テスト戦闘開始！『たたかう』を押して技・戦況・技説明を確認できます。",
    dialogueStyle: "dual",
    choiceMode: "yn",
    choiceSelected: 0,
    menuTheme: "light",
    menuMode: "tap",
    menuSelectedId: "settings",
  };
}

let state = createInitialState();
let battleManifest = null;
let menuManifest = null;

// ===== 4. HELPERS =====
function getTypeStyle(tkey) {
  return (battleManifest?.typeIcons?.[tkey]) || FALLBACK_TYPES[tkey] || FALLBACK_TYPES.normal;
}
function getEffStyle(ekey) {
  return (battleManifest?.effectivenessPills?.[ekey]) || FALLBACK_EFF[ekey] || FALLBACK_EFF.normal;
}
function getFlagStyle(fkey) {
  return (battleManifest?.moveFlags?.[fkey]) || FALLBACK_FLAGS[fkey] || { label: fkey, bg: "#EEF3F8", border: "#98A6B8", fg: "#4E5C70" };
}
function getTargetLabel(tkey) {
  return (battleManifest?.targetDiagrams?.[tkey]?.label) || FALLBACK_TARGETS[tkey]?.label || "相手1体";
}
function calcHpPercent(cur, max) {
  if (max <= 0 || cur <= 0) return 0;
  if (cur >= max) return 100;
  return Math.max(1, Math.min(99, Math.floor((cur * 100) / max + 0.5)));
}
function isRedGauge(cur, max) {
  return max > 0 && cur > 0 && cur / max <= 1 / 3 + 0.001;
}
function stageMultText(stage) {
  const m = stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
  return Math.abs(m - Math.round(m)) < 0.01 ? `${Math.round(m)}.0×` : `${m.toFixed(2)}×`;
}
function getEffectivenessMultiplier(moveType, defTypes) {
  const row = TYPE_CHART[moveType] || {};
  return defTypes.reduce((acc, dt) => acc * (row[dt] !== undefined ? row[dt] : 1), 1);
}
function getEffectivenessKey(move, defTypes, burstOn) {
  if (burstOn && move.burstRule === "recover") return "recover";
  if (move.category === "status") return "status";
  const mult = getEffectivenessMultiplier(move.type, defTypes);
  if (mult === 0) return "immune";
  if (mult >= 4) return "super4";
  if (mult >= 2) return "super";
  if (mult <= 0.25) return "resist4";
  if (mult < 1) return "resist";
  return "normal";
}
function getPriorityStyle(prio) {
  if (prio >= 4) return { fg: "#2A7AD6", bg: "#E4F0FE", text: `+${prio}` };
  if (prio >= 1) return { fg: "#24987A", bg: "#E2F6F0", text: `+${prio}` };
  if (prio === 0) return { fg: "#4A5C72", bg: "#F2F5F9", text: "0" };
  return { fg: "#744CAE", bg: "#F0EAFC", text: `${prio}` };
}
function getWeatherMeta(id) {
  return WEATHER_OPTIONS.find((w) => w.id === id) || WEATHER_OPTIONS[0];
}
function getTerrainMeta(id) {
  return TERRAIN_OPTIONS.find((t) => t.id === id) || TERRAIN_OPTIONS[0];
}
function pushLog(tag, color, text, turnTag) {
  state.logs.unshift({ turn: turnTag || `T${state.turn}`, tag, color, text });
  if (state.logs.length > 24) state.logs.pop();
  state.miniLog = text;
}
function showFlash(text, ms = 850) {
  const el = document.getElementById("stage-flash-banner");
  if (!el) return;
  el.textContent = text;
  el.classList.add("is-show");
  clearTimeout(showFlash._timer);
  showFlash._timer = setTimeout(() => el.classList.remove("is-show"), ms);
}

// ===== 5. MANIFEST LOADER =====
async function loadManifests() {
  const banner = document.getElementById("manifest-banner");
  const txtEl = document.getElementById("manifest-status-text");
  const verEl = document.getElementById("manifest-version-tag");
  const results = { battle: false, menu: false };

  try {
    const r = await fetch(`${BATTLE_BASE}/battle_ui_manifest.json`, { cache: "no-store" });
    if (r.ok) { battleManifest = await r.json(); results.battle = true; }
  } catch { /* fallback embedded */ }

  try {
    const r = await fetch(`${MENU_BASE}/menu_ui_manifest.json`, { cache: "no-store" });
    if (r.ok) { menuManifest = await r.json(); results.menu = true; }
  } catch { /* fallback embedded */ }

  if (results.battle && results.menu) {
    banner.className = "manifest-banner is-ok";
    txtEl.textContent = "battle / menu マニフェスト読込OK";
    verEl.textContent = `battle v${battleManifest.version} / menu v${menuManifest.version}`;
  } else {
    banner.className = "manifest-banner is-warn";
    const miss = [];
    if (!results.battle) miss.push("battle");
    if (!results.menu) miss.push("menu");
    txtEl.textContent = `フォールバック動作中（未検出: ${miss.join(", ")}）`;
    verEl.textContent = "LOCAL/OFFLINE";
  }
}

// ===== 6. RENDERERS =====
function buildHpBarHtml(cur, max) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const cls = ratio <= 1 / 3 + 0.001 ? "is-red" : (ratio <= 0.501 ? "is-yellow" : "");
  return `
    <div class="hp-capsule">
      <div class="hp-tag">HP</div>
      <div class="hp-track"><div class="hp-fill ${cls}" style="width:${(ratio * 100).toFixed(1)}%"></div></div>
    </div>
  `;
}

function renderStatusPlate(side) {
  const mon = side === "enemy" ? state.enemy : state.player;
  const isRed = isRedGauge(mon.curHp, mon.maxHp);
  const el = document.getElementById(`plate-${side}`);
  if (!el) return;
  el.className = `status-plate ${side} ${isRed ? "is-red" : ""}`;

  const ballsHtml = `
    <div class="party-balls-row ${side === "player" ? "is-right" : ""}">
      ${(mon.partyBalls || []).map((st) => `<span class="party-ball-dot ${st}"></span>`).join("")}
    </div>
  `;

  const genderHtml = mon.gender === "M"
    ? `<span class="plate-gender-m">♂</span>`
    : (mon.gender === "F" ? `<span class="plate-gender-f">♀</span>` : "");

  let badgeHtml = "";
  if (mon.status && STATUS_BADGES[mon.status]) {
    const sb = STATUS_BADGES[mon.status];
    badgeHtml = `<span class="status-pill" style="background:${sb.bg};color:${sb.fg}">${sb.label}</span>`;
  } else if (isRed) {
    badgeHtml = `<span class="status-pill burst-alert">最大1.5×</span>`;
  }

  let bandHtml = "";
  if (side === "enemy") {
    const pct = calcHpPercent(mon.curHp, mon.maxHp);
    bandHtml = `
      <div class="plate-band">
        <span class="plate-sub-note ${isRed ? "is-alert" : ""}">${isRed ? "バースト警戒" : "残りHP"}</span>
        <span class="plate-hp-num">${pct}%</span>
      </div>
    `;
  } else {
    bandHtml = `
      <div class="plate-band">
        <span class="plate-sub-note ${isRed ? "is-alert" : ""}">${isRed ? "赤ゲージ覚醒" : ""}</span>
        <span class="plate-hp-num">${mon.curHp} / ${mon.maxHp}</span>
      </div>
      <div class="exp-row">
        <span class="exp-label">EXP</span>
        <div class="exp-track"><div class="exp-fill" style="width:${Math.round((mon.expRatio || 0.7) * 100)}%"></div></div>
      </div>
    `;
  }

  el.innerHTML = `
    ${ballsHtml}
    <div class="plate-body">
      <div class="plate-top">
        <span class="plate-name">${mon.name}${genderHtml}</span>
        <span class="plate-lv">Lv.${mon.level}</span>
      </div>
      <div class="plate-hp-row">
        ${badgeHtml}
        ${buildHpBarHtml(mon.curHp, mon.maxHp)}
      </div>
      ${bandHtml}
    </div>
  `;
}

function renderSpriteSlot(side) {
  const mon = side === "enemy" ? state.enemy : state.player;
  const el = document.getElementById(`sprite-${side}`);
  if (!el) return;
  el.classList.toggle("is-faint", mon.curHp <= 0);

  const primaryType = mon.types[0] || "normal";
  const ts = getTypeStyle(primaryType);
  const badgeSrc = `${BATTLE_BASE}/type_icons/badge_${primaryType}.png`;

  el.innerHTML = `<img class="pixelated" src="${mon.spriteFile}" alt="${mon.name}" />`;
  const img = el.querySelector("img");
  img.addEventListener("error", () => {
    el.innerHTML = `
      <div class="sprite-placeholder" style="border-color:${ts.lip};background:${ts.bg}">
        <img src="${badgeSrc}" alt="${ts.name}" />
        <span>${mon.name}</span>
      </div>
    `;
  }, { once: true });
}

function renderStageEnv() {
  const stage = document.getElementById("battle-stage");
  stage.dataset.weather = state.weather;
  const chipsEl = document.getElementById("stage-env-chips");
  const chips = [];
  if (state.weather !== "none") {
    chips.push(`<div class="stage-env-chip" title="${getWeatherMeta(state.weather).label}"><img src="${BATTLE_BASE}/weather_terrain_icons/${state.discMode}/${state.weather}.png" alt="" /></div>`);
  }
  if (state.terrain !== "none") {
    chips.push(`<div class="stage-env-chip" title="${getTerrainMeta(state.terrain).label}"><img src="${BATTLE_BASE}/weather_terrain_icons/${state.discMode}/${state.terrain}.png" alt="" /></div>`);
  }
  if (state.trickRoom) {
    chips.push(`<div class="stage-env-chip" title="トリックルーム"><img src="${BATTLE_BASE}/weather_terrain_icons/${state.discMode}/room_trick.png" alt="" /></div>`);
  }
  chipsEl.innerHTML = chips.join("");
}

function renderMoveCards() {
  const grid = document.getElementById("moves-grid");
  const player = state.player;
  const burstOn = state.burstArmed && !state.burstUsed;

  grid.innerHTML = player.moveIds.map((mid, idx) => {
    const m = player.moves[mid];
    const ts = getTypeStyle(m.type);
    const isImpact = burstOn && m.burstRule === "impact";
    const isRec = burstOn && m.burstRule === "recover";
    const isStd = burstOn && m.burstRule === "standard";
    const dispName = isImpact ? "ソウル・インパクト" : (isRec ? "ソウル・リカバー" : m.name);

    const effKey = getEffectivenessKey(m, state.enemy.types, burstOn);
    const es = getEffStyle(effKey);

    let micro = "";
    if (isStd) micro = `<span class="move-micro-tag">最大1.5×</span>`;
    else if (isImpact) micro = `<span class="move-micro-tag">威力100</span>`;
    else if (isRec) micro = `<span class="move-micro-tag is-rec">HP1/2+防御</span>`;
    else if (effKey === "super4") micro = `<span class="move-micro-tag is-s4">4×</span>`;
    else if (effKey === "resist4") micro = `<span class="move-micro-tag is-r4">1/4</span>`;

    const ppRatio = m.ppCur / Math.max(1, m.pp);
    const ppCls = ppRatio <= 0.25 ? "is-low" : (ppRatio <= 0.5 ? "is-warn" : "");
    const wmUrl = `${BATTLE_BASE}/type_icons/glyph_${m.type}.png`;

    return `
      <button type="button"
        class="move-card ${isStd || isImpact ? "is-burst-atk" : ""} ${isRec ? "is-burst-rec" : ""} ${m.ppCur <= 0 ? "is-disabled" : ""}"
        data-move-idx="${idx}"
        style="--mc-accent:${ts.accent};--mc-bg:${ts.bg};border-color:${isStd || isImpact ? "#D1424E" : (isRec ? "#2D7FD6" : ts.border)}"
        ${m.ppCur <= 0 ? "disabled" : ""}>
        <span class="move-wm" style="-webkit-mask-image:url('${wmUrl}');mask-image:url('${wmUrl}')"></span>
        <div class="move-card-top">
          <span class="move-card-name ${dispName.length >= 8 ? "is-long" : ""}">${dispName}</span>
          ${micro}
        </div>
        <div class="move-card-bot">
          <span class="eff-pill" style="background:${es.bg};border-color:${es.border};color:${es.fg}">${es.label}</span>
          <img class="cat-mini-img" src="${BATTLE_BASE}/category_icons/cat_${m.category}_badge.png" alt="${m.category}" />
          <span class="move-pp ${ppCls}">${m.ppCur}/${m.pp}</span>
        </div>
      </button>
    `;
  }).join("");

  grid.querySelectorAll("[data-move-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = Number(btn.dataset.moveIdx);
      executeTestMove(idx);
    });
  });
}

function renderSoulBurstButton() {
  const btn = document.getElementById("btn-soul-burst");
  const img = document.getElementById("img-soul-burst");
  const red = isRedGauge(state.player.curHp, state.player.maxHp);
  if (state.burstUsed) {
    btn.disabled = true;
    img.src = `${BATTLE_BASE}/command/btn_soul_burst_used.png`;
  } else {
    btn.disabled = false;
    if (state.burstArmed) {
      img.src = `${BATTLE_BASE}/command/${red ? "btn_soul_burst_on_red.png" : "btn_soul_burst_on.png"}`;
    } else {
      img.src = `${BATTLE_BASE}/command/${red ? "btn_soul_burst_off_red.png" : "btn_soul_burst_off.png"}`;
    }
  }
  const backImg = document.getElementById("img-moves-back");
  backImg.src = `${BATTLE_BASE}/command/${state.burstArmed ? "btn_cmd_cancel_wide_normal.png" : "btn_cmd_back_normal.png"}`;
}

function renderBattle() {
  renderStageEnv();
  renderStatusPlate("enemy");
  renderStatusPlate("player");
  renderSpriteSlot("enemy");
  renderSpriteSlot("player");

  document.getElementById("aura-player").classList.toggle("is-on", state.burstArmed && !state.burstUsed);
  document.getElementById("aura-enemy").classList.toggle("is-on", state.forceEnemyClash && !state.enemyBurstUsed);

  document.getElementById("mini-log-text").textContent = state.miniLog;
  document.getElementById("mini-log-turn").textContent = `T${state.turn}`;

  const isMoves = state.screenView === "moves";
  document.getElementById("cmd-view").classList.toggle("is-hidden", isMoves);
  document.getElementById("moves-view").classList.toggle("is-hidden", !isMoves);

  renderMoveCards();
  renderSoulBurstButton();
  renderMoveDescPopup();
  renderStatusModal();
}

// ===== 7. MOVE DESCRIPTION POPUP (v5) =====
function renderMoveDescPopup() {
  const scrim = document.getElementById("move-desc-scrim");
  const card = document.getElementById("move-desc-card");
  scrim.classList.toggle("is-hidden", !state.moveDescOpen);
  if (!state.moveDescOpen) return;

  const burstOn = state.burstArmed && !state.burstUsed;
  card.classList.toggle("is-burst", burstOn);

  const player = state.player;
  const mid = player.moveIds[state.moveDescTab] || player.moveIds[0];
  const m = player.moves[mid];
  const ts = getTypeStyle(m.type);
  const isImpact = burstOn && m.burstRule === "impact";
  const isRec = burstOn && m.burstRule === "recover";
  const isStd = burstOn && m.burstRule === "standard";

  const dispName = isImpact ? "ソウル・インパクト" : (isRec ? "ソウル・リカバー" : m.name);
  const effKey = getEffectivenessKey(m, state.enemy.types, burstOn);
  const es = getEffStyle(effKey);

  const prioNum = isRec ? 4 : (isImpact ? 0 : m.priority);
  const pStyle = getPriorityStyle(prioNum);
  const prioSub = isRec ? "最速優先" : ((isStd || isImpact) ? "同優先最速" : (prioNum > 0 ? "先制" : (prioNum < 0 ? "後攻" : "通常")));

  const powVal = isImpact ? "100" : (isRec ? "—" : (m.power ?? "—"));
  const powSub = isImpact ? "変換後" : (isRec ? "防御・回復" : (isStd && m.power ? "赤1.5×" : "威力"));
  const accVal = isImpact ? "100%" : (isRec ? "—" : (m.accuracy != null ? `${m.accuracy}%` : "—"));
  const accSub = isImpact ? "変換後" : (isRec ? "自分対象" : (m.accuracy != null ? "命中率" : "確定"));

  const tgtKey = isRec ? "self" : m.target;
  const tgtLabel = getTargetLabel(tgtKey);

  const probText = isRec ? "確定" : (isImpact ? "なし" : (m.secondary?.chance || "なし"));
  const probBg = isRec ? "#2D7FD6" : (isImpact || probText === "なし" ? "#8E9CAE" : "#E06030");
  const secText = isRec
    ? "HP1/2回復・状態異常全回復 / 低下能力ランクをすべて解除"
    : (isImpact
      ? "バースト変換のため追加効果なし（壁貫通・まもる貫通1/4あり）"
      : (m.secondary?.text || "追加効果なし"));

  const descText = isRec
    ? "そのターンの こうげき・へんかわざを かんぜんにふせぐ。HPを はんぶんかいふくし、いじょうと さがったのうりょくをもどす。"
    : (isImpact
      ? "もとのわざと おなじタイプの いりょく100・めいちゅう100の こうげきわざに へんかんして ゆうせんど0さいそくで はなつ。"
      : m.description);

  const dispFlags = isRec ? ["non_contact", "self_move"] : (isImpact ? ["non_contact", "protect_brk"] : (m.flags || []));
  const ppRatio = m.ppCur / Math.max(1, m.pp);
  const ppColor = ppRatio <= 0.25 ? "#C82C34" : (ppRatio <= 0.5 ? "#B07A12" : "#1A2638");

  const burstInfo = m.burstRule === "recover"
    ? { title: "ソウル・リカバー（変化変換）", chip: "絶対防御+回復", chipBg: "#2E7AD4", desc: "優先度+4・完全絶対防御＋HP1/2回復＋状態異常全回復＋低下能力ランク解除" }
    : (m.burstRule === "impact"
      ? { title: "ソウル・インパクト（特殊変換）", chip: "—→威力100", chipBg: "#D63846", desc: "同タイプ威力100・命中100・優先度0最速へ変換（最大1.5×・壁貫通・まもる貫通1/4）" }
      : { title: "ソウル・バースト（通常強化）", chip: `${m.power ?? "—"}→最大${m.power ? Math.floor(m.power * 1.5) : "—"}`, chipBg: "#D63846", desc: "同優先度最速・赤ゲージ最大1.5×・壁貫通・まもる貫通1/4（怯み無効・急所補正なし）" });

  const catLabel = { physical: "物理", special: "特殊", status: "変化" }[m.category] || "";
  const wmUrl = `${BATTLE_BASE}/type_icons/glyph_${m.type}.png`;

  card.innerHTML = `
    <div class="md-header">
      <img src="${BATTLE_BASE}/icons_simple/icon_simple_move_info.png" alt="" />
      <span class="md-header-title">技説明</span>
      ${burstOn ? `<span class="md-burst-badge">バーストON表示中</span>` : ""}
      <button type="button" id="md-close-btn" class="md-close-btn">
        <img src="${BATTLE_BASE}/icons_simple/icon_simple_back.png" alt="" />とじる
      </button>
    </div>
    <div class="md-body">
      <div class="md-tabs">
        ${player.moveIds.map((id, i) => `
          <button type="button" class="md-tab ${i === state.moveDescTab ? "is-active" : ""}" data-md-tab="${i}">${player.moves[id].name}</button>
        `).join("")}
      </div>
      <div class="md-identity" style="--mc-accent:${ts.accent};--mc-bg:${ts.bg};border-color:${burstOn ? (isRec ? "#2D7FD6" : "#D1424E") : ts.border}">
        <span class="move-wm" style="width:74px;height:74px;-webkit-mask-image:url('${wmUrl}');mask-image:url('${wmUrl}')"></span>
        <img class="md-id-badge" src="${BATTLE_BASE}/type_icons/badge_${m.type}.png" alt="${ts.name}" />
        <div class="md-id-info">
          <div class="md-id-name-row">
            <span class="md-id-name">${dispName}</span>
            ${(isImpact || isRec) ? `<span class="md-id-orig">元技：${m.name}</span>` : ""}
          </div>
          <div class="md-id-pills">
            <span class="type-pill-sm" style="background:${ts.accent}">${ts.name}</span>
            <img class="cat-mini-img" src="${BATTLE_BASE}/category_icons/cat_${m.category}_badge.png" alt="${catLabel}" />
            <span class="md-cat-lbl">${catLabel}</span>
            <span class="eff-pill" style="background:${es.bg};border-color:${es.border};color:${es.fg}">${es.label}</span>
          </div>
        </div>
      </div>
      <div class="md-stats-grid">
        <div class="md-stat-cell"><small>威力</small><strong>${powVal}</strong><em>${powSub}</em></div>
        <div class="md-stat-cell"><small>命中</small><strong>${accVal}</strong><em>${accSub}</em></div>
        <div class="md-stat-cell"><small>PP</small><strong style="color:${ppColor}">${m.ppCur}/${m.pp}</strong><em>残量</em></div>
        <div class="md-stat-cell" style="background:${pStyle.bg};border-color:${pStyle.fg}">
          <small>優先度</small><strong style="color:${pStyle.fg}">${pStyle.text}</strong><em style="color:${pStyle.fg}">${prioSub}</em>
        </div>
      </div>
      <div class="md-two-col">
        <div class="md-box">
          <div class="md-box-head"><span>■ 効果範囲</span></div>
          <div class="md-target-body">
            <img src="${BATTLE_BASE}/target_diagrams/target_${tgtKey}.png" alt="${tgtLabel}" />
            <span>${tgtLabel}</span>
          </div>
        </div>
        <div class="md-box">
          <div class="md-box-head">
            <span>■ 追加効果</span>
            <span class="md-prob-pill" style="background:${probBg}">${probText === "なし" ? "なし" : `発動 ${probText}`}</span>
          </div>
          <div class="md-sec-text">${secText}</div>
        </div>
      </div>
      <div class="md-box">
        <div class="md-box-head"><span>■ 効果テキスト ／ 技分類タグ</span></div>
        <div class="md-desc-text">${descText}</div>
        <div class="md-flags">
          ${dispFlags.map((fk) => {
            const f = getFlagStyle(fk);
            return `<span class="flag-pill" style="background:${f.bg};border-color:${f.border};color:${f.fg}"><img src="${BATTLE_BASE}/move_flag_icons/flag_${fk}.png" alt="" />${f.label}</span>`;
          }).join("")}
        </div>
      </div>
      <div class="md-burst-box">
        <div class="md-burst-top">
          <span>◆ バースト時：${burstInfo.title}</span>
          <span class="md-burst-chip" style="background:${burstInfo.chipBg}">${burstInfo.chip}</span>
        </div>
        <div class="md-burst-desc">${burstInfo.desc}</div>
      </div>
    </div>
  `;

  document.getElementById("md-close-btn").addEventListener("click", () => {
    state.moveDescOpen = false;
    renderMoveDescPopup();
  });
  card.querySelectorAll("[data-md-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.moveDescTab = Number(btn.dataset.mdTab);
      renderMoveDescPopup();
    });
  });
}

// ===== 8. FULL-SCREEN 戦況確認 MODAL (v4) =====
function renderRankBarHtml(stage) {
  let html = "";
  for (let i = 5; i >= 0; i--) {
    html += `<span class="rank-seg ${stage < 0 && i < Math.abs(stage) ? "is-neg" : ""}"></span>`;
  }
  html += `<span class="rank-center"></span>`;
  for (let i = 0; i < 6; i++) {
    html += `<span class="rank-seg ${stage > 0 && i < stage ? "is-pos" : ""}"></span>`;
  }
  return `<div class="rank-bar-track">${html}</div>`;
}

function renderStatusModal() {
  const modal = document.getElementById("status-modal");
  modal.classList.toggle("is-hidden", !state.statusModalOpen);
  if (!state.statusModalOpen) return;

  const isP = state.statusModalSide === "player";
  const mon = isP ? state.player : state.enemy;
  const sideEff = isP ? state.sideEffects.player : state.sideEffects.enemy;
  const isRed = isRedGauge(mon.curHp, mon.maxHp);

  const wMeta = getWeatherMeta(state.weather);
  const tMeta = getTerrainMeta(state.terrain);
  const rMeta = state.trickRoom
    ? { id: "room_trick", label: "トリックルーム", accent: "#865EBA", bg: "#F2EBF8", rem: "あと 4T" }
    : { id: "none", label: "トリックルーム", accent: "#909EB2", bg: "#EEF2F8", rem: "なし" };

  // Conditional active-only field/hazard chips (hide unset walls/hazards!)
  const activeFieldPills = [];
  if (sideEff.reflect > 0) activeFieldPills.push(`<span class="sm-mini-pill is-wall">リフレクター:あと${sideEff.reflect}T</span>`);
  if (sideEff.lightScreen > 0) activeFieldPills.push(`<span class="sm-mini-pill is-wall">ひかりのかべ:あと${sideEff.lightScreen}T</span>`);
  if (sideEff.tailwind > 0) activeFieldPills.push(`<span class="sm-mini-pill is-wall">おいかぜ:あと${sideEff.tailwind}T</span>`);
  if (sideEff.stealthRock) activeFieldPills.push(`<span class="sm-mini-pill is-hazard">ステルスロック</span>`);

  const burstTxt = isP
    ? (state.burstUsed ? "使用済み" : (isRed ? "覚醒1.5×待機" : (state.burstArmed ? "発動ON中" : "待機（あと1回）")))
    : (state.enemyBurstUsed ? "使用済み" : (isRed ? "赤ゲージ警戒" : "未使用（警戒）"));

  const burstChipCol = (isP ? state.burstUsed : state.enemyBurstUsed) ? "#8A96A8" : (isRed ? "#CE303C" : "#B07616");
  const hpDisplay = isP ? `${mon.curHp} / ${mon.maxHp}` : `残りHP ${calcHpPercent(mon.curHp, mon.maxHp)}%`;

  const rankDefs = [
    ["こうげき", "A", "atk"],
    ["ぼうぎょ", "B", "def"],
    ["とくこう", "C", "spa"],
    ["とくぼう", "D", "spd"],
    ["すばやさ", "S", "spe"],
  ];

  modal.innerHTML = `
    <div class="sm-header">
      <img src="${BATTLE_BASE}/icons_simple/icon_simple_battle_status.png" alt="" />
      <span class="sm-title">戦況確認</span>
      <span class="sm-turn-pill">TURN ${state.turn}</span>
      <button type="button" id="sm-close-top" class="md-close-btn">
        <img src="${BATTLE_BASE}/icons_simple/icon_simple_back.png" alt="" />とじる
      </button>
    </div>
    <div class="sm-body">
      <div class="sm-env-grid">
        ${[
          ["天候", wMeta],
          ["フィールド", tMeta],
          ["空間", rMeta],
        ].map(([title, m]) => `
          <div class="sm-env-card" style="background:${m.bg};border-color:${m.accent}">
            <img src="${BATTLE_BASE}/weather_terrain_icons/${state.discMode}/${m.id}.png" alt="${m.label}" />
            <div class="sm-env-meta">
              <small>${title}</small>
              <strong style="color:${m.rem === "なし" ? "#768292" : "#1A2638"}">${m.label}</strong>
              <span class="sm-env-rem" style="background:${m.rem === "なし" ? "#9AA6B6" : m.accent}">${m.rem}</span>
            </div>
          </div>
        `).join("")}
      </div>

      <div class="sm-swap-bar">
        <button type="button" class="sm-swap-tab ${isP ? "is-active-player" : ""}" data-sm-side="player">味方：${state.player.name}</button>
        <button type="button" class="sm-swap-tab ${!isP ? "is-active-enemy" : ""}" data-sm-side="enemy">相手：${state.enemy.name}</button>
        <button type="button" id="sm-swap-toggle" class="sm-swap-circle" aria-label="表示切替">
          <img src="${BATTLE_BASE}/icons_simple/icon_simple_swap.png" alt="⇄" />
        </button>
      </div>

      <div class="sm-poke-card">
        <div class="sm-poke-head ${isP ? "" : "is-enemy"}">
          <div class="sm-poke-id">
            ${mon.types.map((tk) => `<img src="${BATTLE_BASE}/type_icons/badge_${tk}.png" alt="${tk}" />`).join("")}
            <span class="sm-poke-name">${mon.name}${mon.gender === "M" ? `<span class="plate-gender-m">♂</span>` : (mon.gender === "F" ? `<span class="plate-gender-f">♀</span>` : "")}</span>
            <span class="sm-poke-lv">Lv.${mon.level}</span>
          </div>
          <div class="sm-hp-line">
            ${buildHpBarHtml(mon.curHp, mon.maxHp)}
            ${mon.status && STATUS_BADGES[mon.status]
              ? `<span class="status-pill" style="background:${STATUS_BADGES[mon.status].bg};color:${STATUS_BADGES[mon.status].fg}">${STATUS_BADGES[mon.status].label}</span>`
              : (isRed ? `<span class="status-pill burst-alert">赤ゲージ覚醒</span>` : "")}
            <span class="sm-hp-text" style="color:${isRed ? "#C42632" : "#1A2638"}">${hpDisplay}</span>
          </div>
        </div>
        <div class="sm-poke-body">
          <div class="sm-traits-row">
            <div class="sm-trait-chip"><span class="sm-trait-tag" style="background:#405C86">特性</span><span class="sm-trait-val">${mon.ability || "？？？"}</span></div>
            <div class="sm-trait-chip" style="background:#FAF4EC;border-color:rgba(134,92,52,0.5)"><span class="sm-trait-tag" style="background:#865C34">持ち物</span><span class="sm-trait-val">${mon.item || "なし"}</span></div>
            <div class="sm-trait-chip" style="background:#FEECEF;border-color:${burstChipCol}"><span class="sm-trait-tag" style="background:${burstChipCol}">バースト</span><span class="sm-trait-val" style="color:${burstChipCol}">${burstTxt}</span></div>
          </div>

          <div class="sm-ranks-title"><span>■ 能力ランク（-6 〜 +6）</span><small>左：低下(青) ／ 右：上昇(赤)</small></div>
          ${rankDefs.map(([lbl, code, key]) => {
            const v = mon.stages[key] || 0;
            const vc = v > 0 ? "#CC342C" : (v < 0 ? "#2A6CC4" : "#707E90");
            const vs = v > 0 ? `+${v}` : (v < 0 ? `${v}` : "±0");
            return `
              <div class="sm-rank-row">
                <span class="sm-rank-label">${lbl}<span class="sm-rank-code">${code}</span></span>
                ${renderRankBarHtml(v)}
                <span class="sm-rank-val" style="color:${vc}">${vs}</span>
                <span class="sm-rank-mult" style="color:${v !== 0 ? vc : "#7E8A9C"}">(${stageMultText(v)})</span>
              </div>
            `;
          }).join("")}

          <div class="sm-sub-effects">
            <span class="sm-mini-pill">めいちゅう ±0</span>
            <span class="sm-mini-pill">かいひ ±0</span>
            <span class="sm-mini-pill">きゅうしょ ±0</span>
            ${activeFieldPills.join("")}
          </div>
        </div>
      </div>

      <div class="sm-log-card">
        <div class="sm-log-head">
          <span>■ 行動履歴（バトルログ）</span>
          <small>壁・設置物は展開中のみ表示</small>
        </div>
        <div class="sm-log-list">
          ${state.logs.map((l) => `
            <div class="sm-log-item">
              <span class="sm-log-turn">${l.turn}</span>
              <span class="sm-log-tag" style="background:${l.color}">${l.tag}</span>
              <span>${l.text}</span>
            </div>
          `).join("")}
        </div>
      </div>
    </div>
    <button type="button" id="sm-close-bot" class="img-btn sm-footer-btn">
      <img src="${BATTLE_BASE}/command/btn_cmd_cancel_wide_normal.png" alt="もどる" />
    </button>
  `;

  const close = () => { state.statusModalOpen = false; renderStatusModal(); };
  document.getElementById("sm-close-top").addEventListener("click", close);
  document.getElementById("sm-close-bot").addEventListener("click", close);
  document.getElementById("sm-swap-toggle").addEventListener("click", () => {
    state.statusModalSide = state.statusModalSide === "player" ? "enemy" : "player";
    renderStatusModal();
  });
  modal.querySelectorAll("[data-sm-side]").forEach((b) => {
    b.addEventListener("click", () => {
      state.statusModalSide = b.dataset.smSide;
      renderStatusModal();
    });
  });
}

// ===== 9. SIMPLIFIED INTERACTIVE TURN EXECUTION =====
function executeTestMove(idx) {
  const player = state.player;
  const enemy = state.enemy;
  if (player.curHp <= 0 || enemy.curHp <= 0) {
    state.miniLog = "勝負あり！テストパネルの『リセット』で再開できます。";
    renderBattle();
    return;
  }

  const mid = player.moveIds[idx];
  const m = player.moves[mid];
  if (!m || m.ppCur <= 0) return;
  m.ppCur = Math.max(0, m.ppCur - 1);

  const usedBurst = state.burstArmed && !state.burstUsed;
  const enemyBurst = state.forceEnemyClash && !state.enemyBurstUsed;

  if (usedBurst && enemyBurst) {
    showFlash("バースト・クラッシュ！", 1100);
    pushLog("クラッシュ", "#9B4DCA", "【バースト・クラッシュ！】お互いのオーラが激突した！");
  }

  const spP = document.getElementById("sprite-player");
  const spE = document.getElementById("sprite-enemy");

  if (usedBurst) {
    state.burstUsed = true;
    state.burstArmed = false;
  }
  if (enemyBurst) {
    state.enemyBurstUsed = true;
    state.forceEnemyClash = false;
    document.getElementById("chk-e-clash").checked = false;
  }

  if (usedBurst && m.burstRule === "recover") {
    const heal = Math.floor(player.maxHp / 2);
    player.curHp = Math.min(player.maxHp, player.curHp + heal);
    player.status = null;
    for (const k of Object.keys(player.stages)) {
      if (player.stages[k] < 0) player.stages[k] = 0;
    }
    pushLog("回復", "#2D7FD6", `${player.name}の『ソウル・リカバー』！完全絶対防御＋HP${heal}回復＆低下ランク解除！`);
  } else if (m.category === "status") {
    pushLog("変化", "#74869E", `${player.name}の『${m.name}』！（テスト：通常変化技実行）`);
  } else {
    spP.classList.add("is-lunge-player");
    setTimeout(() => spP.classList.remove("is-lunge-player"), 220);
    setTimeout(() => {
      spE.classList.add("is-hit");
      setTimeout(() => spE.classList.remove("is-hit"), 500);
    }, 100);

    const effMult = getEffectivenessMultiplier(m.type, enemy.types);
    const basePow = (usedBurst && m.burstRule === "impact") ? 100 : (m.power || 70);
    const redMul = (usedBurst && isRedGauge(player.curHp, player.maxHp)) ? 1.5 : 1.0;
    const wallMul = (!usedBurst && (
      (m.category === "physical" && state.sideEffects.enemy.reflect > 0) ||
      (m.category === "special" && state.sideEffects.enemy.lightScreen > 0)
    )) ? 0.5 : 1.0;
    const guardMul = (enemy.item === "ブレイクガード" && usedBurst) ? 0.5 : 1.0;
    const dmg = Math.max(0, Math.round(basePow * 0.42 * effMult * redMul * wallMul * guardMul));

    enemy.curHp = Math.max(0, enemy.curHp - dmg);
    const dispName = (usedBurst && m.burstRule === "impact") ? "ソウル・インパクト" : m.name;
    const effTag = effMult >= 4 ? "★超抜群" : (effMult >= 2 ? "◎抜群" : (effMult === 0 ? "無効" : (effMult < 1 ? "半減" : "通常")));
    const effCol = effMult >= 2 ? "#E04838" : (effMult === 0 ? "#383E48" : "#486888");
    pushLog(effTag, effCol, `${player.name}の『${dispName}』${usedBurst ? "（バースト）" : ""}！相手 残りHP ${calcHpPercent(enemy.curHp, enemy.maxHp)}%`);

    if (m.recoil && dmg > 0) {
      const rec = Math.max(1, Math.floor(dmg * m.recoil));
      player.curHp = Math.max(1, player.curHp - rec);
      pushLog("反動", "#D6444E", `${player.name}は反動で ${rec} ダメージ！（残り ${player.curHp}/${player.maxHp}）`);
    }
    if (enemy.curHp <= 0) {
      pushLog("決着", "#C42434", `${enemy.name}は たおれた！（テスト勝利）`);
    }
  }

  // Decrement turn & active timers gently
  state.turn += 1;
  if (state.sideEffects.player.tailwind > 0) state.sideEffects.player.tailwind -= 1;
  if (state.sideEffects.enemy.reflect > 0) state.sideEffects.enemy.reflect -= 1;
  if (state.sideEffects.enemy.lightScreen > 0) state.sideEffects.enemy.lightScreen -= 1;
  syncDebugChecksFromState();
  state.screenView = "command";
  renderBattle();
}

function syncDebugChecksFromState() {
  document.getElementById("chk-trickroom").checked = state.trickRoom;
  document.getElementById("chk-p-tailwind").checked = state.sideEffects.player.tailwind > 0;
  document.getElementById("chk-e-reflect").checked = state.sideEffects.enemy.reflect > 0;
  document.getElementById("chk-e-screen").checked = state.sideEffects.enemy.lightScreen > 0;
  document.getElementById("chk-e-stealth").checked = state.sideEffects.enemy.stealthRock;
  document.getElementById("chk-e-clash").checked = state.forceEnemyClash;
}

// ===== 10. DIALOGUE & CHOICE TEST TAB =====
function renderDialogueTab() {
  const style = state.dialogueStyle;
  const cMode = state.choiceMode;
  const preview = document.getElementById("dlg-stage-preview");
  preview.classList.toggle("is-dark", style === "battle");

  const samples = {
    dual:   { speaker: "",       lines: ["セイランタウンに　たどりついた！", "ジムから　あつい　ねっきが　つたわってくる……。"], cls: "" },
    chaos:  { speaker: "カガリ", lines: ["よし！　いいめを　しているな！", "ほんきの　ほのおと　ソウル・バースト、みせてやる！"], cls: "accent-chaos" },
    logos:  { speaker: "セイラ", lines: ["あせって　うっても　うけとめられるわ。", "どのターンで　きるか……それが　しょうぶのわかれめよ。"], cls: "accent-logos" },
    battle: { speaker: "",       lines: ["【バースト・クラッシュ！】お互いのオーラが　激突した！", "レグニオンの　『ソウル・バースト』！　こうかは　ばつぐんだ！"], cls: "is-battle" },
  };
  const s = samples[style] || samples.dual;
  const opts = cMode === "yn" ? ["はい", "いいえ"] : (cMode === "four" ? ["しょうぶする", "こうかんする", "きそをおしえて", "やめる"] : []);
  if (state.choiceSelected >= opts.length) state.choiceSelected = 0;

  preview.innerHTML = `
    ${opts.length ? `
      <div class="choice-win ${style === "battle" ? "is-dark" : ""}">
        ${opts.map((o, i) => `
          <button type="button" class="choice-opt ${i === state.choiceSelected ? "is-selected" : ""}" data-ch-idx="${i}">
            ${i === state.choiceSelected ? `<span class="choice-arrow">▶</span>` : ""}<span>${o}</span>
          </button>
        `).join("")}
      </div>
    ` : ""}
    <div class="dlg-wrap ${s.speaker ? "" : "no-speaker"}">
      ${s.speaker ? `<div class="dlg-speaker" style="border-bottom-color:${style === "logos" ? "#2D7FD6" : "#D1424E"}">${s.speaker}</div>` : ""}
      <div class="dlg-box ${s.cls}">
        ${s.lines.map((l) => `<div>${l}</div>`).join("")}
        <span class="dlg-cursor">▼</span>
      </div>
    </div>
  `;

  preview.querySelectorAll("[data-ch-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.choiceSelected = Number(btn.dataset.chIdx);
      renderDialogueTab();
    });
  });
}

// ===== 11. MENU TYPE D TEST TAB =====
function renderMenuTab() {
  const box = document.getElementById("menu-preview-box");
  box.classList.toggle("is-dark", state.menuTheme === "dark");
  const grid = document.getElementById("menu-grid");
  const theme = state.menuTheme;

  grid.innerHTML = MENU_ITEMS.map((item) => {
    const st = state.menuMode === "tap"
      ? (state.menuSelectedId === item.id ? "selected" : "normal")
      : state.menuMode;
    return `
      <button type="button" class="menu-item-btn" data-menu-id="${item.id}" aria-label="${item.label}">
        <img src="${MENU_BASE}/buttons_type_d/${theme}/btn_${item.id}_${st}.png" alt="${item.label}" />
      </button>
    `;
  }).join("");

  const giftSt = state.menuMode === "tap"
    ? (state.menuSelectedId === "gift" ? "selected" : "normal")
    : state.menuMode;
  const giftImg = document.getElementById("menu-gift-img");
  giftImg.src = `${MENU_BASE}/buttons_type_d/${theme}/btn_gift_${giftSt}.png`;

  grid.querySelectorAll("[data-menu-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.menuSelectedId = btn.dataset.menuId;
      const found = MENU_ITEMS.find((m) => m.id === state.menuSelectedId);
      document.getElementById("menu-tap-log").textContent = `選択中：${found?.label || state.menuSelectedId}（id: ${state.menuSelectedId} / theme: ${theme}）`;
      renderMenuTab();
    });
  });
}

// ===== 12. ASSET CHECK & GALLERY TAB =====
function runAssetCheck() {
  const root = document.getElementById("asset-sections");
  const summaryEl = document.getElementById("asset-check-summary");
  let okCount = 0;
  let failCount = 0;
  let totalCount = 0;

  const updateSummary = () => {
    summaryEl.textContent = `読み込み確認：OK ${okCount} ／ NG ${failCount}（計 ${totalCount} 枚）`;
    summaryEl.style.color = failCount > 0 ? "#FF9C9C" : "#94F2AE";
  };

  const groups = [
    {
      title: "メニューアイコン（18×18px）",
      items: [...MENU_ITEMS, { id: "gift", label: "不思議な贈り物" }].map((m) => ({
        label: m.label,
        src: `${MENU_BASE}/icons_18x18/icon_${m.id}_18x18.png`,
        pixelated: true,
      })),
    },
    {
      title: "全18タイプ 丸バッジ（type_icons/）",
      items: Object.keys(FALLBACK_TYPES).map((tk) => ({
        label: FALLBACK_TYPES[tk].name,
        src: `${BATTLE_BASE}/type_icons/badge_${tk}.png`,
      })),
    },
    {
      title: "技の分類マーク（category_icons/）",
      items: ["physical", "special", "status"].map((ck) => ({
        label: { physical: "物理", special: "特殊", status: "変化" }[ck],
        src: `${BATTLE_BASE}/category_icons/cat_${ck}_badge.png`,
        wide: true,
      })),
    },
    {
      title: "天候・フィールド・空間（黒丸＋白抜き）",
      items: [
        ...WEATHER_OPTIONS.filter((w) => w.id !== "none").map((w) => ({ label: w.label, src: `${BATTLE_BASE}/weather_terrain_icons/black_disc/${w.id}.png` })),
        ...TERRAIN_OPTIONS.filter((t) => t.id !== "none").map((t) => ({ label: t.label, src: `${BATTLE_BASE}/weather_terrain_icons/black_disc/${t.id}.png` })),
        { label: "トリル", src: `${BATTLE_BASE}/weather_terrain_icons/black_disc/room_trick.png` },
        { label: "なし", src: `${BATTLE_BASE}/weather_terrain_icons/black_disc/none.png` },
      ],
    },
    {
      title: "シンプル白線アイコン（icons_simple/）",
      dark: true,
      items: ["pokeball", "bag", "run", "back", "battle_status", "move_info", "swap"].map((k) => ({
        label: k,
        src: `${BATTLE_BASE}/icons_simple/icon_simple_${k}.png`,
      })),
    },
    {
      title: "技分類タグ ミニアイコン（20種）",
      items: Object.keys(FALLBACK_FLAGS).map((fk) => ({
        label: FALLBACK_FLAGS[fk].label,
        src: `${BATTLE_BASE}/move_flag_icons/flag_${fk}.png`,
      })),
    },
    {
      title: "効果範囲ミニ図解（6種）",
      items: Object.keys(FALLBACK_TARGETS).map((tk) => ({
        label: FALLBACK_TARGETS[tk].label,
        src: `${BATTLE_BASE}/target_diagrams/target_${tk}.png`,
        wide: true,
      })),
    },
  ];

  root.innerHTML = groups.map((g, gi) => `
    <div style="margin-bottom: 12px;">
      <div style="font-size: 12px; font-weight: 800; color: #263448; margin: 0 0 6px;">■ ${g.title}</div>
      <div class="asset-grid" data-ag="${gi}">
        ${g.items.map((it, ii) => `
          <div class="asset-tile ${g.dark ? "is-dark-bg" : ""} ${it.wide ? "is-wide" : ""}" data-at="${gi}-${ii}" title="${it.src}">
            <img class="${it.pixelated ? "pixelated" : ""}" src="${it.src}" alt="${it.label}" />
            <div>${it.label}</div>
          </div>
        `).join("")}
      </div>
    </div>
  `).join("");

  root.querySelectorAll(".asset-tile img").forEach((img) => {
    totalCount += 1;
    const tile = img.closest(".asset-tile");
    const onOk = () => { okCount += 1; tile.classList.add("is-ok"); updateSummary(); };
    const onErr = () => { failCount += 1; tile.classList.add("is-fail"); updateSummary(); };
    if (img.complete) {
      if (img.naturalWidth > 0) onOk();
      else onErr();
    } else {
      img.addEventListener("load", onOk, { once: true });
      img.addEventListener("error", onErr, { once: true });
    }
  });
  updateSummary();
}

// ===== 13. WIRE CONTROLS & BOOT =====
function wireControls() {
  // Top tabs
  document.querySelectorAll(".test-tab").forEach((tabBtn) => {
    tabBtn.addEventListener("click", () => {
      const target = tabBtn.dataset.tab;
      document.querySelectorAll(".test-tab").forEach((b) => b.classList.toggle("is-active", b === tabBtn));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("is-active", p.id === `panel-${target}`));
      if (target === "assets" && !wireControls._assetsChecked) {
        wireControls._assetsChecked = true;
        runAssetCheck();
      }
    });
  });

  // Battle buttons
  document.getElementById("btn-fight").addEventListener("click", () => {
    state.screenView = "moves";
    renderBattle();
  });
  document.getElementById("btn-cmd-bag").addEventListener("click", () => {
    pushLog("バッグ", "#4E927E", "『バッグ』ボタン確認OK（テスト画面のためアイテム処理は省略）");
    renderBattle();
  });
  document.getElementById("btn-cmd-pokemon").addEventListener("click", () => {
    pushLog("手持ち", "#2D7FD6", "『ポケモン』ボタン確認OK（交代画面は次フェーズ接続）");
    renderBattle();
  });
  document.getElementById("btn-cmd-run").addEventListener("click", () => {
    pushLog("にげる", "#607088", "『にげる』ボタン確認OK（トレーナー戦では逃げられません）");
    renderBattle();
  });
  document.getElementById("btn-moves-back").addEventListener("click", () => {
    if (state.burstArmed) {
      state.burstArmed = false;
      state.miniLog = "ソウル・バーストの発動をキャンセルしました。";
    } else {
      state.screenView = "command";
    }
    renderBattle();
  });
  document.getElementById("btn-soul-burst").addEventListener("click", () => {
    if (state.burstUsed) return;
    state.burstArmed = !state.burstArmed;
    state.miniLog = state.burstArmed
      ? "ソウル・バーストON！変換後の技説明・相性もそのまま確認できます。"
      : "ソウル・バーストを待機状態に戻しました。";
    renderBattle();
  });

  document.querySelectorAll("[data-open-status]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.statusModalOpen = true;
      renderStatusModal();
    });
  });
  document.querySelectorAll("[data-open-movedesc]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.moveDescOpen = true;
      renderMoveDescPopup();
    });
  });
  document.getElementById("move-desc-scrim").addEventListener("click", (e) => {
    if (e.target.id === "move-desc-scrim") {
      state.moveDescOpen = false;
      renderMoveDescPopup();
    }
  });

  // Populate Debug Selects
  const selEnemy = document.getElementById("sel-enemy");
  selEnemy.innerHTML = Object.values(TEST_ENEMIES).map((e) =>
    `<option value="${e.id}">${e.name}（${e.types.map((t) => getTypeStyle(t).name).join("／")}）</option>`
  ).join("");
  selEnemy.addEventListener("change", () => {
    state.enemy = cloneObj(TEST_ENEMIES[selEnemy.value]);
    state.enemyBurstUsed = false;
    pushLog("交代", "#74869E", `相手を『${state.enemy.name}』に切り替え（相性表示を再計算）`);
    renderBattle();
  });

  const selWeather = document.getElementById("sel-weather");
  selWeather.innerHTML = WEATHER_OPTIONS.map((w) => `<option value="${w.id}">${w.label}</option>`).join("");
  selWeather.value = state.weather;
  selWeather.addEventListener("change", () => {
    state.weather = selWeather.value;
    pushLog("天候", getWeatherMeta(state.weather).accent, `天候を『${getWeatherMeta(state.weather).label}』に変更`, "場");
    renderBattle();
  });

  const selTerrain = document.getElementById("sel-terrain");
  selTerrain.innerHTML = TERRAIN_OPTIONS.map((t) => `<option value="${t.id}">${t.label}</option>`).join("");
  selTerrain.value = state.terrain;
  selTerrain.addEventListener("change", () => {
    state.terrain = selTerrain.value;
    pushLog("場", getTerrainMeta(state.terrain).accent, `フィールドを『${getTerrainMeta(state.terrain).label}』に変更`, "場");
    renderBattle();
  });

  const selDisc = document.getElementById("sel-disc-mode");
  selDisc.addEventListener("change", () => {
    state.discMode = selDisc.value;
    renderBattle();
  });

  const selStatusP = document.getElementById("sel-status-p");
  selStatusP.addEventListener("change", () => {
    state.player.status = selStatusP.value || null;
    renderBattle();
  });

  document.getElementById("chk-trickroom").addEventListener("change", (e) => { state.trickRoom = e.target.checked; renderBattle(); });
  document.getElementById("chk-p-tailwind").addEventListener("change", (e) => { state.sideEffects.player.tailwind = e.target.checked ? 2 : 0; renderBattle(); });
  document.getElementById("chk-e-reflect").addEventListener("change", (e) => { state.sideEffects.enemy.reflect = e.target.checked ? 3 : 0; renderBattle(); });
  document.getElementById("chk-e-screen").addEventListener("change", (e) => { state.sideEffects.enemy.lightScreen = e.target.checked ? 3 : 0; renderBattle(); });
  document.getElementById("chk-e-stealth").addEventListener("change", (e) => { state.sideEffects.enemy.stealthRock = e.target.checked; renderBattle(); });
  document.getElementById("chk-e-clash").addEventListener("change", (e) => { state.forceEnemyClash = e.target.checked; renderBattle(); });

  document.getElementById("dbg-red-player").addEventListener("click", () => {
    state.player.curHp = 38;
    state.burstUsed = false;
    pushLog("調整", "#D6444E", "味方レグニオンを赤ゲージ(38/145)に設定しました");
    renderBattle();
  });
  document.getElementById("dbg-red-enemy").addEventListener("click", () => {
    state.enemy.curHp = Math.max(1, Math.round(state.enemy.maxHp * 0.26));
    pushLog("調整", "#D6444E", `相手${state.enemy.name}を残りHP 26%（赤ゲージ）に設定しました`);
    renderBattle();
  });
  document.getElementById("dbg-open-moves").addEventListener("click", () => {
    state.screenView = "moves";
    renderBattle();
  });
  document.getElementById("dbg-reset").addEventListener("click", () => {
    state = createInitialState();
    selEnemy.value = state.enemy.id;
    selWeather.value = state.weather;
    selTerrain.value = state.terrain;
    selDisc.value = state.discMode;
    selStatusP.value = "";
    syncDebugChecksFromState();
    renderBattle();
    renderDialogueTab();
    renderMenuTab();
  });

  // Dialogue controls
  document.getElementById("sel-dlg-style").addEventListener("change", (e) => { state.dialogueStyle = e.target.value; renderDialogueTab(); });
  document.getElementById("sel-choice-mode").addEventListener("change", (e) => { state.choiceMode = e.target.value; state.choiceSelected = 0; renderDialogueTab(); });

  // Menu controls
  document.getElementById("menu-theme-light").addEventListener("click", () => {
    state.menuTheme = "light";
    document.getElementById("menu-theme-light").classList.add("is-active");
    document.getElementById("menu-theme-dark").classList.remove("is-active");
    renderMenuTab();
  });
  document.getElementById("menu-theme-dark").addEventListener("click", () => {
    state.menuTheme = "dark";
    document.getElementById("menu-theme-dark").classList.add("is-active");
    document.getElementById("menu-theme-light").classList.remove("is-active");
    renderMenuTab();
  });
  document.getElementById("menu-gift-btn").addEventListener("click", () => {
    state.menuSelectedId = "gift";
    document.getElementById("menu-tap-log").textContent = `選択中：不思議な贈り物（id: gift / theme: ${state.menuTheme}・ポータル内サブ）`;
    renderMenuTab();
  });
  document.getElementById("menu-state-sel").addEventListener("change", (e) => { state.menuMode = e.target.value; renderMenuTab(); });

  document.getElementById("btn-recheck-assets").addEventListener("click", runAssetCheck);

  syncDebugChecksFromState();
}

async function boot() {
  await loadManifests();
  wireControls();
  renderBattle();
  renderDialogueTab();
  renderMenuTab();
}

boot();
