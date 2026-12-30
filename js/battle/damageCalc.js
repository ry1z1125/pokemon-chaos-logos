import { isRedGauge } from "./soulBurst.js";
import { isGrounded } from "./effectsHandler.js";

function getStageMultiplier(stage = 0) {
  return stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
}

function getTypeEffectiveness(moveType, defenderTypes = [], typeChart = {}) {
  let mult = 1;
  const row = typeChart[moveType] || {};
  for (const defType of defenderTypes) {
    if (row[defType] !== undefined) {
      mult *= row[defType];
    }
  }
  return mult;
}

export function getTerrainDamageModifier({ attacker, defender, move, battleState = {} }) {
  const terrain = battleState.terrain;
  if (!terrain || !move) return 1;

  let mult = 1;
  const atkGrounded = isGrounded(attacker, battleState);
  const defGrounded = isGrounded(defender, battleState);

  if (atkGrounded) {
    if (terrain === "electric" && move.type === "electric") mult *= 1.3;
    if (terrain === "grassy" && move.type === "grass") mult *= 1.3;
    if (terrain === "psychic" && move.type === "psychic") mult *= 1.3;
  }

  if (defGrounded) {
    if (
      terrain === "grassy" &&
      ["earthquake", "bulldoze", "magnitude"].includes(move.id)
    ) {
      mult *= 0.5;
    }
    if (terrain === "misty" && move.type === "dragon") mult *= 0.5;
    if (terrain === "frost" && move.type === "water") mult *= 0.5;
  }

  // metal はタイプ火力補正なし（1.0）
  return mult;
}

export function getWeatherDamageModifier({ attacker, move, battleState = {}, isBurstAttack = false }) {
  const weather = battleState.weather;
  if (!weather || !move) return 1;

  let mult = 1;
  const isContact = Boolean(move.contact);

  if (weather === "sun") {
    if (move.type === "fire") mult *= 1.5;
    if (move.type === "water") mult *= 0.5;
  } else if (weather === "rain") {
    if (move.type === "water") mult *= 1.5;
    if (move.type === "fire") mult *= 0.5;
  } else if (weather === "darkness") {
    // くらやみ：非接触0.75倍（特性『はっこう』のみ免除）
    if (!isContact && attacker?.ability !== "illuminate") {
      mult *= 0.75;
    }
  } else if (weather === "dazzling_light") {
    // ひかり：接触0.75倍（原則例外なし）
    if (isContact) {
      mult *= 0.75;
    }
  }

  // ソーラー系（通常使用時のみ、悪天候で威力半減）
  if (
    !isBurstAttack &&
    (move.id === "solar_beam" || move.id === "solar_blade") &&
    ["rain", "sand", "snow", "hail"].includes(weather)
  ) {
    mult *= 0.5;
  }

  return mult;
}

export function canCriticalHit({
  attacker,
  defender,
  move,
  burst = { allowed: false, mode: "none" },
  battleState = {},
  isCrit = false,
  critStage = 0,
  rng = Math.random
}) {
  const isBurstAttack = Boolean(burst?.allowed && (burst.mode === "burst" || burst.mode === "impact"));

  // 急所無効（特性・ブレイクガード）
  if (
    ["unshakable_soul", "shell_armor", "battle_armor"].includes(defender?.ability) ||
    (isBurstAttack && defender?.item === "break_guard")
  ) {
    return false;
  }

  // 攻撃バーストは急所補正なし（事故封鎖）
  if (isBurstAttack) return false;

  // のうむ：技固有の確定急所のみ有効、その他（偶発・急所ランク・特性）すべて無効
  if (battleState.weather === "dense_fog") {
    return move?.alwaysCrit === true;
  }

  if (move?.alwaysCrit === true) return true;
  if (isCrit) return true;

  // 簡易急所率（ステージ0: 1/24, 1: 1/8, 2: 1/2, 3+: 確定）
  const chance =
    critStage >= 3 ? 1 :
    critStage === 2 ? 0.5 :
    critStage === 1 ? 1 / 8 :
    1 / 24;
  return rng() < chance;
}

export function getBurstPowerMultiplier(attacker, burst = {}) {
  if (!burst?.allowed) return 1;
  if (attacker.id === "shedinja" || attacker.maxHp === 1) {
    return attacker.item === "soul_lens" ? 1.5 : 1;
  }
  if (attacker.item === "soul_lens" && attacker.currentHp === attacker.maxHp) {
    return 1.5;
  }
  if (!isRedGauge(attacker)) return 1;

  const missingRatio = Math.max(
    0,
    Math.min(1, (attacker.maxHp - attacker.currentHp) / attacker.maxHp)
  );
  return 1 + 0.5 * missingRatio; // 赤ゲージで最大1.5倍
}

export function calculateDamage(context) {
  const {
    attacker,
    defender,
    move,
    burst = { allowed: false, mode: "none" },
    battleState = {},
    typeChart = {},
    isSpreadMove = false,
    isDoubles = false,
    rng = Math.random
  } = context;

  const isBurstAttack = Boolean(burst?.allowed && (burst.mode === "burst" || burst.mode === "impact"));
  const level = attacker.level ?? 50;
  const power = burst.mode === "impact" ? 100 : (move.power ?? 0);
  const moveFlags = move.flags || [];
  const isContact = burst.mode === "impact" ? false : Boolean(move.contact);
  const ignoreDefenderAbility = !isBurstAttack && ["mold_breaker", "teravolt", "turboblaze"].includes(attacker.ability);

  if (move.category === "status" || power <= 0) {
    return {
      damage: 0,
      effectiveness: 1,
      isCrit: false,
      penetratedProtect: false,
      noSecondary: false,
      bypassedSubstitute: false,
      bypassedScreen: false,
      weatherMult: 1,
      terrainMult: 1,
      screenMult: 1
    };
  }

  // 音・粉技無効（せいじゃくのから）
  if (
    !ignoreDefenderAbility &&
    defender.ability === "silent_shell" &&
    (moveFlags.includes("sound") || moveFlags.includes("powder"))
  ) {
    return {
      damage: 0,
      effectiveness: 0,
      isCrit: false,
      penetratedProtect: false,
      noSecondary: true,
      bypassedSubstitute: false,
      bypassedScreen: false,
      weatherMult: 1,
      terrainMult: 1,
      screenMult: 1
    };
  }

  // 完全絶対防御（ソウル・リカバー）：すべて無効化
  if (defender.absoluteGuard) {
    return {
      damage: 0,
      effectiveness: 0,
      isCrit: false,
      penetratedProtect: false,
      noSecondary: true,
      bypassedSubstitute: false,
      bypassedScreen: false,
      weatherMult: 1,
      terrainMult: 1,
      screenMult: 1
    };
  }

  // まもる貫通裁定
  let protectMult = 1;
  let penetratedProtect = false;
  let noSecondary = false;
  if (defender.protecting) {
    if (isBurstAttack) {
      penetratedProtect = true;
      noSecondary = true; // バーストのまもる貫通1/4時は追加効果・特性なし
      protectMult = defender.item === "break_guard" ? 0 : 0.25;
    } else if (move.bypassProtect || (attacker.ability === "unseen_fist" && isContact)) {
      penetratedProtect = true;
      protectMult = 1;
    } else {
      return {
        damage: 0,
        effectiveness: 0,
        isCrit: false,
        penetratedProtect: false,
        noSecondary: true,
        bypassedSubstitute: false,
        bypassedScreen: false,
        weatherMult: 1,
        terrainMult: 1,
        screenMult: 1
      };
    }
  }

  // 急所判定
  const isCrit = canCriticalHit({
    attacker,
    defender,
    move,
    burst,
    battleState,
    isCrit: context.isCrit,
    critStage: context.critStage ?? 0,
    rng
  });

  // 攻撃／防御ランク（てんねん：バースト威力倍率ではなくランク計算のみ無視）
  const isPhysical = move.category === "physical";
  let atkStat = isPhysical ? attacker.stats.atk : attacker.stats.spa;
  let defStat = isPhysical ? defender.stats.def : defender.stats.spd;

  // スロースタート（3T）・よわき（HP1/3以下）
  if (attacker.ability === "slow_start" && (attacker.slowStartTurns ?? 0) > 0 && isPhysical) {
    atkStat = Math.floor(atkStat * 0.5);
  }
  if (attacker.ability === "defeatist" && isRedGauge(attacker)) {
    atkStat = Math.floor(atkStat * 0.5);
  }

  // 天候による防御補正（すなあらし: 岩D1.5 ／ ゆき: 氷B1.5）
  if (battleState.weather === "sand" && !isPhysical && (defender.types || []).includes("rock")) {
    defStat = Math.floor(defStat * 1.5);
  }
  if (battleState.weather === "snow" && isPhysical && (defender.types || []).includes("ice")) {
    defStat = Math.floor(defStat * 1.5);
  }

  let atkStage = (!ignoreDefenderAbility && defender.ability === "unaware")
    ? 0
    : (attacker.stages?.[isPhysical ? "atk" : "spa"] ?? 0);
  let defStage = attacker.ability === "unaware"
    ? 0
    : (defender.stages?.[isPhysical ? "def" : "spd"] ?? 0);

  if (isCrit) {
    if (atkStage < 0) atkStage = 0;
    if (defStage > 0) defStage = 0;
  }

  const effAtk = atkStat * getStageMultiplier(atkStage);
  const effDef = defStat * getStageMultiplier(defStage);

  let base = Math.floor(
    Math.floor((Math.floor((2 * level) / 5 + 2) * power * (effAtk / Math.max(1, effDef))) / 50) + 2
  );

  // 全体技補正
  if (isSpreadMove) base = Math.floor(base * 0.75);

  // 天候補正・壁補正・重複下限（ひかり＋リフレクター＝通常接触下限0.5倍）
  const weatherMult = getWeatherDamageModifier({ attacker, move, battleState, isBurstAttack });
  const hasScreen = Boolean(
    battleState.auroraVeil?.[defender.side] ||
    (isPhysical ? battleState.reflect?.[defender.side] : battleState.lightScreen?.[defender.side])
  );
  const bypassedScreen =
    hasScreen && (isBurstAttack || battleState.weather === "darkness" || isCrit || attacker.ability === "infiltrator");
  const bypassedSubstitute =
    battleState.weather === "darkness" || attacker.ability === "infiltrator" || moveFlags.includes("sound");

  let screenMult = 1;
  if (hasScreen && !bypassedScreen) {
    screenMult = isDoubles ? (2 / 3) : 0.5;
  }

  let combinedEnvMult = weatherMult * screenMult;
  if (
    !isBurstAttack &&
    isContact &&
    battleState.weather === "dazzling_light" &&
    screenMult < 1
  ) {
    combinedEnvMult = Math.max(0.5, combinedEnvMult);
  }
  base = Math.floor(base * combinedEnvMult);

  // 急所倍率
  if (isCrit) base = Math.floor(base * 1.5);

  // 乱数（0.85〜1.00）
  const randomFactor = (85 + Math.floor(rng() * 16)) / 100;
  base = Math.floor(base * randomFactor);

  // タイプ一致（STAB）
  const stab = (attacker.types || []).includes(move.type) ? 1.5 : 1;
  base = Math.floor(base * stab);

  // 相性
  const effectiveness = getTypeEffectiveness(move.type, defender.types || [], typeChart);
  base = Math.floor(base * effectiveness);

  // やけど物理半減
  if (isPhysical && attacker.status === "brn" && attacker.ability !== "guts") {
    base = Math.floor(base * 0.5);
  }

  // フィールド倍率
  const terrainMult = getTerrainDamageModifier({ attacker, defender, move, battleState });
  base = Math.floor(base * terrainMult);

  // 特性補正（攻撃側・防御側）
  if (attacker.ability === "nessho" && attacker.currentHp <= attacker.maxHp * 0.5) {
    base = Math.floor(base * 1.3);
  }
  if (
    attacker.ability === "frost_iron" &&
    attacker.abilityConfig?.boostType === move.type
  ) {
    base = Math.floor(base * 1.3);
  }
  if (
    !ignoreDefenderAbility &&
    ["pure_crystal", "frost_iron"].includes(defender.ability) &&
    defender.abilityConfig?.resistType === move.type
  ) {
    base = Math.floor(base * 0.5);
  }

  // ソウル・バースト倍率
  if (isBurstAttack) {
    base = Math.floor(base * getBurstPowerMultiplier(attacker, burst));
  }

  // 特性／道具によるバースト軽減
  if (isBurstAttack && defender.ability === "suimenkyo" && !["mold_breaker", "teravolt", "turboblaze"].includes(attacker.ability)) {
    base = Math.floor(base * 0.5);
  }
  if (isBurstAttack && !ignoreDefenderAbility && defender.ability === "clear_ward") {
    base = Math.floor(base * 0.75);
  }
  if (isBurstAttack && defender.item === "break_guard") {
    base = Math.floor(base * 0.5);
  }

  // まもる貫通適用
  base = Math.floor(base * protectMult);

  const damage = effectiveness === 0 || protectMult === 0 ? 0 : Math.max(1, base);

  return {
    damage,
    effectiveness,
    isCrit,
    penetratedProtect,
    noSecondary,
    bypassedSubstitute,
    bypassedScreen,
    weatherMult,
    terrainMult,
    screenMult
  };
}