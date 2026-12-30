import { isGrounded } from "./effectsHandler.js";

function findOpponent(pokemon, battleState = {}, explicitOpponent = null) {
  if (explicitOpponent) return explicitOpponent;
  const active = battleState.active;
  if (!active || !pokemon?.side) return null;
  return pokemon.side === "player" ? active.enemy : active.player;
}

export function getEffectiveSpeed(pokemon, battleState = {}, opponent = null) {
  const baseSpe = pokemon.stats?.spe ?? 100;
  let stage = pokemon.stages?.spe ?? 0;

  // じくうのくさび：相手の素早さ上昇ランクを無効化
  const opp = findOpponent(pokemon, battleState, opponent);
  if (stage > 0 && opp?.ability === "jiku_no_kusabi") {
    stage = 0;
  }

  const stageMult = stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);
  let mult = stageMult;

  if (pokemon.item === "choice_scarf") mult *= 1.5;
  if (pokemon.status === "par" && pokemon.ability !== "quick_feet") mult *= 0.5;
  if (pokemon.tailwind || battleState.tailwind?.[pokemon.side]) mult *= 2;
  if (pokemon.ability === "slow_start" && (pokemon.slowStartTurns ?? 0) > 0) mult *= 0.5;

  // 天候による素早さ特性（snow / hail 共通でゆきかき2倍）
  const weather = battleState.weather;
  if (pokemon.ability === "slush_rush" && (weather === "snow" || weather === "hail")) {
    mult *= 2;
  } else if (pokemon.ability === "swift_swim" && weather === "rain") {
    mult *= 2;
  } else if (pokemon.ability === "chlorophyll" && weather === "sun") {
    mult *= 2;
  } else if (pokemon.ability === "sand_rush" && weather === "sand") {
    mult *= 2;
  }

  // フロストフィールド：接地しているこおりタイプ以外の素早さ0.75倍
  if (
    battleState.terrain === "frost" &&
    isGrounded(pokemon, battleState) &&
    !(pokemon.types || []).includes("ice")
  ) {
    mult *= 0.75;
  }

  return Math.floor(baseSpe * mult);
}

function getEffectivePriority(action) {
  if (action.burst?.allowed) {
    if (action.burst.mode === "recover") return 4; // いたずらごころ補正なし
    if (action.burst.mode === "impact") return 0;
    return action.move?.priority ?? 0;
  }
  const basePrio = action.move?.priority ?? 0;
  if (action.actor?.ability === "prankster" && action.move?.category === "status") {
    return basePrio + 1;
  }
  return basePrio;
}

function getQuickBracket(action) {
  // バースト中はツメ・イバンより常に優先されるため、ここでは非バーストのみ判定
  if (action.burst?.allowed) return 0;
  if (action.quickClawActivated) return 1;
  const mon = action.actor;
  if (
    mon?.item === "custap_berry" &&
    !mon._custapUsed &&
    mon.currentHp > 0 &&
    mon.currentHp <= mon.maxHp / 4
  ) {
    return 1;
  }
  return 0;
}

export function resolveTurnOrder(actions, battleState = {}) {
  const burstActions = actions.filter((a) => a.type === "move" && a.burst?.allowed);
  const clash = burstActions.length >= 2;
  const trickRoom = Boolean(battleState.trickRoom);
  const tieRng = battleState.rng ?? Math.random;

  const decorated = actions.map((action, index) => ({
    action,
    index,
    tieBreak: tieRng()
  }));

  decorated.sort((ea, eb) => {
    const a = ea.action;
    const b = eb.action;

    // 交代・アイテムは技より先
    if (a.type !== "move" && b.type === "move") return -1;
    if (a.type === "move" && b.type !== "move") return 1;
    if (a.type !== "move" && b.type !== "move") return ea.index - eb.index;

    // 1. 優先度比較（変換後の優先度を含む）
    const prioA = getEffectivePriority(a);
    const prioB = getEffectivePriority(b);
    if (prioA !== prioB) return prioB - prioA;

    // 2. 同優先度で片方のみバースト → 素早さ・トリル・ツメ・イバンを無視して最速
    const burstA = Boolean(a.burst?.allowed);
    const burstB = Boolean(b.burst?.allowed);
    if (burstA !== burstB) {
      return burstA ? -1 : 1;
    }

    // 3. 非バースト同士ならツメ／イバン優先ブラケットを比較
    if (!burstA && !burstB) {
      const quickA = getQuickBracket(a);
      const quickB = getQuickBracket(b);
      if (quickA !== quickB) return quickB - quickA;
    }

    // 4. 実数値素早さ比較（同時発動クラッシュ時はトリル込み）
    const speA = getEffectiveSpeed(a.actor, battleState, b.actor);
    const speB = getEffectiveSpeed(b.actor, battleState, a.actor);
    if (speA !== speB) {
      return trickRoom ? speA - speB : speB - speA;
    }

    // 5. 完全同速：50%乱数（同値時のみ安定順）
    if (ea.tieBreak !== eb.tieBreak) {
      return ea.tieBreak < eb.tieBreak ? -1 : 1;
    }
    return ea.index - eb.index;
  });

  return {
    clash,
    clashingSides: clash ? burstActions.map((a) => a.actor.side) : [],
    order: decorated.map((entry) => entry.action)
  };
}