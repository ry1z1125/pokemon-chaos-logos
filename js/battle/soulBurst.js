const IMPACT_MOVES = new Set([
  "fissure", "sheer_cold", "guillotine", "horn_drill",
  "counter", "mirror_coat", "metal_burst",
  "ruination", "super_fang", "nature_madness", "endeavor",
  "seismic_toss", "night_shade", "sonic_boom",
  "fly", "dig", "dive", "phantom_force", "solar_beam", "solar_blade", "meteor_beam", "sky_attack",
  "focus_punch", "revenge", "avalanche", "dragon_tail", "circle_throw"
]);

const RANDOM_OR_COPY_STATUS_MOVES = new Set([
  "metronome", "sleep_talk", "copycat", "me_first", "assist"
]);

export function isRedGauge(pokemon) {
  if (!pokemon || !pokemon.maxHp || pokemon.currentHp <= 0) return false;
  return pokemon.currentHp <= pokemon.maxHp / 3;
}

export function isStatusBurstTarget(move) {
  if (!move) return false;
  return (
    move.burstRule === "recover" ||
    move.category === "status" ||
    RANDOM_OR_COPY_STATUS_MOVES.has(move.id)
  );
}

export function isImpactBurstTarget(move) {
  if (!move || isStatusBurstTarget(move)) return false;
  return (
    move.burstRule === "impact" ||
    IMPACT_MOVES.has(move.id) ||
    (move.priority ?? 0) < 0
  );
}

export function canUseSoulBurst(user, move, battleState = {}) {
  if (!user || !move) return { allowed: false, reason: "invalid_input" };
  if (battleState.burstUsed?.[user.side]) {
    return { allowed: false, reason: "already_used" };
  }
  if (move.id === "struggle" || move.burstRule === "disabled") {
    return { allowed: false, reason: "struggle_forbidden" };
  }
  if (isStatusBurstTarget(move) && user.item === "assault_vest") {
    return { allowed: false, reason: "assault_vest_blocks_recover" };
  }
  return { allowed: true, reason: null };
}

export function resolveSoulBurstMove(user, move, battleState = {}) {
  const check = canUseSoulBurst(user, move, battleState);
  if (!check.allowed) {
    return { mode: "none", allowed: false, reason: check.reason, move };
  }

  const choiceLocked = Boolean(user.choiceLockedMoveId);
  const unlockedChoice = choiceLocked && user.choiceLockedMoveId !== move.id;

  // 1. ソウル・リカバー（すべての変化技・ランダム／コピー系変化技）
  if (isStatusBurstTarget(move)) {
    return {
      mode: "recover",
      allowed: true,
      priority: 4,
      ignoreChoiceLock: unlockedChoice,
      healRatio: 0.5,
      bypassAshHealCut: true,
      absoluteGuard: true,
      stanceShift: "shield",
      move: {
        ...move,
        category: "status",
        priority: 4,
        target: "self",
        flags: [...(move.flags || [])]
      }
    };
  }

  // 2. ソウル・インパクト（一撃必殺／カウンター／割合・固定／溜め／優先度マイナス）
  if (isImpactBurstTarget(move)) {
    return {
      mode: "impact",
      allowed: true,
      priority: 0,
      ignoreChoiceLock: unlockedChoice,
      redGauge: isRedGauge(user),
      stanceShift: "blade",
      move: {
        ...move,
        power: 100,
        accuracy: 100,
        priority: 0,
        contact: false, // UI仕様見本に合わせて仮で非接触
        bypassProtect: true,
        flinchDisabled: true,
        noCritBoost: true,
        flags: [...(move.flags || [])],
        burstConvertedFrom: move.id
      }
    };
  }

  // 3. ソウル・バースト（通常攻撃強化・威力変動技・連続技）
  return {
    mode: "burst",
    allowed: true,
    priority: move.priority ?? 0,
    ignoreChoiceLock: unlockedChoice,
    redGauge: isRedGauge(user),
    stanceShift: "blade",
    move: {
      ...move,
      bypassProtect: true,
      flinchDisabled: true,
      noCritBoost: true,
      flags: [...(move.flags || [])]
    }
  };
}