import { isRedGauge, canUseSoulBurst } from "./soulBurst.js";

export function chooseEnemyAction(enemy, player, battleState = {}, movesData = {}) {
  const moves = (enemy.moves || [])
    .map((id) => movesData[id])
    .filter((m) => m && m.pp > 0);

  const selectedMove = moves[0] || movesData.struggle || { id: "struggle", category: "physical", power: 50, priority: 0 };
  const profile = enemy.aiProfile || "default"; // "kagari_red_gauge" | "seira_counter" | "default"

  let useBurst = false;
  const burstCheck = canUseSoulBurst(enemy, selectedMove, battleState);

  if (burstCheck.allowed) {
    if (profile === "kagari_red_gauge") {
      // カガリ型：赤ゲージ（1/3以下）で必ず攻撃バースト
      useBurst = isRedGauge(enemy) && selectedMove.category !== "status";
    } else if (profile === "seira_counter") {
      // セイラ型：相手がバーストを切った後、またはピンチ時に反撃・リカバー
      const playerUsedBurst = Boolean(battleState.burstUsed?.[player.side]);
      useBurst = playerUsedBurst || isRedGauge(enemy);
    } else {
      useBurst = isRedGauge(enemy) && selectedMove.category !== "status";
    }
  }

  return {
    type: "move",
    actor: enemy,
    target: player,
    move: selectedMove,
    useBurst
  };
}