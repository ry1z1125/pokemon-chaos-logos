const IMPACT_MOVES = new Set([
  "fissure", "sheer_cold", "guillotine", "horn_drill",
  "counter", "mirror_coat", "metal_burst",
  "ruination", "super_fang", "nature_madness", "endeavor",
  "seismic_toss", "night_shade", "sonic_boom",
  "fly", "dig", "dive", "phantom_force", "solar_beam", "meteor_beam", "sky_attack",
  "focus_punch", "revenge", "avalanche", "dragon_tail", "circle_throw"
]);

const RANDOM_OR_COPY_STATUS_MOVES = new Set([
  "metronome", "sleep_talk", "copycat", "me_first", "assist"
]);

export function isRedGauge(pokemon) {
  if (!pokemon || !pokemon.maxHp) return false;
  return pokemon.currentHp <= pokemon.maxHp / 3;
}

export function canUseSoulBurst(user, move, battleState = {}) {
  if (!user || !move) return { allowed: false, reason: "invalid_input" };
  if (battleState.burstUsed?.[user.side]) {
    return { allowed: false, reason: "already_used" };
  }
  if (move.id === "struggle" || move.burstRule === "disabled") {
    return { allowed: false, reason: "struggle_forbidden" };
  }
  return { allowed: true, reason: null };
}

export function resolveSoulBurstMove(user, move, battleState = {}) {
  const check = canUseSoulBurst(user, move, battleState);
  if (!check.allowed) {
    return { mode: "none", allowed: false, reason: check.reason, move };
  }

  const isStatus = move.category === "status" || RANDOM_OR_COPY_STATUS_MOVES.has(move.id);
  const choiceLocked = Boolean(user.choiceLockedMoveId);
  const unlockedChoice = choiceLocked && user.choiceLockedMoveId !== move.id;

  if (isStatus) {
    if (user.item === "assault_vest") {
      return { mode: "none", allowed: false, reason: "assault_vest_blocks_recover", move };
    }
    return {
      mode: "recover",
      allowed: true,
      priority: 4,
      ignoreChoiceLock: unlockedChoice,
      healRatio: 0.5,
      absoluteGuard: true,
      move: { ...move, category: "status", priority: 4 }
    };
  }

  const isImpact =
    move.burstRule === "impact" ||
    IMPACT_MOVES.has(move.id) ||
    (move.category !== "status" && (move.priority ?? 0) < 0);

  if (isImpact) {
    return {
      mode: "impact",
      allowed: true,
      priority: 0,
      ignoreChoiceLock: unlockedChoice,
      redGauge: isRedGauge(user),
      move: {
        ...move,
        power: 100,
        accuracy: 100,
        priority: 0,
        burstConvertedFrom: move.id
      }
    };
  }

  return {
    mode: "burst",
    allowed: true,
    priority: move.priority ?? 0,
    ignoreChoiceLock: unlockedChoice,
    redGauge: isRedGauge(user),
    move: { ...move }
  };
}