function getEffectiveSpeed(pokemon, battleState = {}) {
  const baseSpe = pokemon.stats?.spe ?? 100;
  const stage = pokemon.stages?.spe ?? 0;
  const stageMult = stage >= 0 ? (2 + stage) / 2 : 2 / (2 - stage);

  let mult = stageMult;
  if (pokemon.item === "choice_scarf") mult *= 1.5;
  if (pokemon.status === "par") mult *= 0.5;
  if (pokemon.tailwind) mult *= 2;

  return Math.floor(baseSpe * mult);
}

function getBurstPriority(action) {
  if (!action.burst || !action.burst.allowed) {
    return action.move?.priority ?? 0;
  }
  if (action.burst.mode === "recover") return 4;
  if (action.burst.mode === "impact") return 0;
  return action.move?.priority ?? 0;
}

export function resolveTurnOrder(actions, battleState = {}) {
  const burstActions = actions.filter((a) => a.type === "move" && a.burst?.allowed);
  const clash = burstActions.length >= 2;

  const trickRoom = Boolean(battleState.trickRoom);
  const tieRng = battleState.rng ?? Math.random;

  const sorted = [...actions].sort((a, b) => {
    // 交代・アイテム使用は技より先（基本仕様準拠）
    if (a.type !== "move" && b.type === "move") return -1;
    if (a.type === "move" && b.type !== "move") return 1;
    if (a.type !== "move" && b.type !== "move") return 0;

    // 1. 優先度比較（バースト変換後の優先度を含む）
    const prioA = getBurstPriority(a);
    const prioB = getBurstPriority(b);
    if (prioA !== prioB) return prioB - prioA;

    // 2. 同優先度：実数値素早さ比較（トリックルーム中は遅い方が先）
    const speA = getEffectiveSpeed(a.actor, battleState);
    const speB = getEffectiveSpeed(b.actor, battleState);
    if (speA !== speB) {
      return trickRoom ? speA - speB : speB - speA;
    }

    // 3. 完全同速：50%乱数
    return tieRng() < 0.5 ? -1 : 1;
  });

  return {
    clash,
    clashingSides: clash ? burstActions.map((a) => a.actor.side) : [],
    order: sorted
  };
}