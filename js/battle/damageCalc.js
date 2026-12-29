import { isRedGauge } from "./soulBurst.js";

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

export function getBurstPowerMultiplier(attacker, burst = {}) {
  if (!burst?.allowed) return 1;
  if (attacker.id === "shedinja") {
    return attacker.item === "soul_lens" ? 1.5 : 1;
  }
  if (attacker.item === "soul_lens" && attacker.currentHp === attacker.maxHp) {
    return 1.5;
  }
  if (!isRedGauge(attacker)) return 1;

  const missingRatio = Math.max(0, Math.min(1, (attacker.maxHp - attacker.currentHp) / attacker.maxHp));
  return 1 + 0.5 * missingRatio; // 最大1.5倍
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
    rng = Math.random
  } = context;

  const isBurstAttack = Boolean(burst?.allowed && (burst.mode === "burst" || burst.mode === "impact"));
  const level = attacker.level ?? 50;
  const power = burst.mode === "impact" ? 100 : (move.power ?? 0);

  if (move.category === "status" || power <= 0) {
    return { damage: 0, effectiveness: 1, penetratedProtect: false, noSecondary: false };
  }

  // まもる貫通裁定（バースト攻撃は1/4、ブレイクガード所持時は0）
  let protectMult = 1;
  let penetratedProtect = false;
  if (defender.protecting) {
    if (!isBurstAttack) {
      return { damage: 0, effectiveness: 0, penetratedProtect: false, noSecondary: true };
    }
    penetratedProtect = true;
    protectMult = defender.item === "break_guard" ? 0 : 0.25;
  }

  // 攻撃／防御ランク（てんねんはバースト威力倍率を無視できないが、ランク計算は通常通り）
  const isPhysical = move.category === "physical";
  const atkStat = isPhysical ? attacker.stats.atk : attacker.stats.spa;
  const defStat = isPhysical ? defender.stats.def : defender.stats.spd;

  const atkStage = defender.ability === "unaware" ? 0 : (attacker.stages?.[isPhysical ? "atk" : "spa"] ?? 0);
  const defStage = attacker.ability === "unaware" ? 0 : (defender.stages?.[isPhysical ? "def" : "spd"] ?? 0);

  const effAtk = atkStat * getStageMultiplier(atkStage);
  let effDef = defStat * getStageMultiplier(defStage);

  // 壁補正（バースト攻撃は壁を貫通）
  const hasScreen = isPhysical ? battleState.reflect?.[defender.side] : battleState.lightScreen?.[defender.side];
  if (hasScreen && !isBurstAttack) {
    effDef *= battleState.auroraVeil?.[defender.side] ? 0.5 : 0.5;
  }

  let base = Math.floor(
    Math.floor((Math.floor((2 * level) / 5 + 2) * power * (effAtk / Math.max(1, effDef))) / 50) + 2
  );

  // 全体技補正
  if (isSpreadMove) base = Math.floor(base * 0.75);

  // タイプ一致（STAB）
  const stab = (attacker.types || []).includes(move.type) ? 1.5 : 1;
  base = Math.floor(base * stab);

  // 相性
  const effectiveness = getTypeEffectiveness(move.type, defender.types || [], typeChart);
  base = Math.floor(base * effectiveness);

  // ソウル・バースト倍率（急所補正なし・怯み無効）
  if (isBurstAttack) {
    const burstMult = getBurstPowerMultiplier(attacker, burst);
    base = Math.floor(base * burstMult);
  }

  // 特性／道具によるバースト軽減
  if (isBurstAttack && defender.ability === "suimenkyo" && attacker.ability !== "mold_breaker") {
    base = Math.floor(base * 0.5);
  }
  if (isBurstAttack && defender.item === "break_guard") {
    base = Math.floor(base * 0.5);
  }

  // まもる貫通適用
  base = Math.floor(base * protectMult);

  // 乱数（0.85〜1.00）
  const randomFactor = (85 + Math.floor(rng() * 16)) / 100;
  const damage = effectiveness === 0 ? 0 : Math.max(1, Math.floor(base * randomFactor));

  return {
    damage,
    effectiveness,
    penetratedProtect,
    noSecondary: penetratedProtect
  };
}