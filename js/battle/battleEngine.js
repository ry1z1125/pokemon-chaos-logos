import { resolveSoulBurstMove } from "./soulBurst.js";
import { resolveTurnOrder } from "./turnOrder.js";
import { calculateDamage } from "./damageCalc.js";
import {
  applyOnBurstUsed,
  checkPriorityBlockByItem,
  consumeAfterAttackItems,
  applyEndOfTurnEffects
} from "./effectsHandler.js";
import { chooseEnemyAction } from "./battleAI.js";

export function createBattleState(playerTeam, enemyTeam, options = {}) {
  return {
    turn: 1,
    winner: null,
    playerTeam,
    enemyTeam,
    active: {
      player: playerTeam[0],
      enemy: enemyTeam[0]
    },
    burstUsed: {
      player: false,
      enemy: false
    },
    weather: options.weather ?? null,
    terrain: options.terrain ?? null,
    trickRoom: Boolean(options.trickRoom),
    reflect: { player: false, enemy: false },
    lightScreen: { player: false, enemy: false },
    auroraVeil: { player: false, enemy: false },
    turnsRemaining: { trickRoom: 0, reflect: 0, lightScreen: 0, auroraVeil: 0 },
    rng: options.rng ?? Math.random,
    logs: []
  };
}

function getNextAlive(team) {
  return team.find((p) => p && p.currentHp > 0) || null;
}

export function executeTurn(battleState, playerActionInput, gameData = {}) {
  if (battleState.winner) return battleState;

  const logs = [];
  const movesData = gameData.moves || {};
  const typeChart = gameData.typeChart || {};

  const player = battleState.active.player;
  const enemy = battleState.active.enemy;

  const enemyActionInput = chooseEnemyAction(enemy, player, battleState, movesData);

  // 1. 行動にソウル・バースト変換結果を付与
  const prepareAction = (input) => {
    if (input.type === "switch") {
      return { ...input, burst: { allowed: false, mode: "none" } };
    }
    const move = input.move || movesData[input.moveId];
    const burst = input.useBurst
      ? resolveSoulBurstMove(input.actor, move, battleState)
      : { allowed: false, mode: "none", move };

    return {
      ...input,
      move: burst.allowed ? burst.move : move,
      burst
    };
  };

  const actions = [
    prepareAction({ ...playerActionInput, actor: player, target: enemy }),
    prepareAction(enemyActionInput)
  ];

  // 2. 行動順決定（同時発動なら『バースト・クラッシュ』）
  const { clash, order } = resolveTurnOrder(actions, battleState);
  logs.push(`--- ターン ${battleState.turn} ---`);
  if (clash) {
    logs.push("【バースト・クラッシュ！】お互いのオーラが激突した！");
  }

  // 3. 各行動を順に処理
  for (const action of order) {
    const actor = action.actor;
    const target = action.actor.side === "player" ? battleState.active.enemy : battleState.active.player;

    if (!actor || actor.currentHp <= 0) continue;

    // 交代処理
    if (action.type === "switch") {
      const nextMon = action.switchTo;
      if (nextMon && nextMon.currentHp > 0) {
        battleState.active[actor.side] = nextMon;
        logs.push(`${actor.name}は戻り、${nextMon.name}を繰り出した！`);
      }
      continue;
    }

    if (!target || target.currentHp <= 0) continue;

    const move = action.move;
    const burst = action.burst;

    // バースト使用フラグ消費＆発動時効果
    if (burst?.allowed) {
      battleState.burstUsed[actor.side] = true;
      logs.push(`${actor.name}のソウル・バースト発動！（${burst.mode}）`);
      logs.push(...applyOnBurstUsed(actor, target, burst, battleState));
    }

    // PP消費
    if (move && move.id !== "struggle" && typeof move.pp === "number" && move.pp > 0) {
      move.pp -= 1;
    }

    // リカバーは攻撃処理をスキップ
    if (burst?.mode === "recover") continue;

    // まもる宣言（通常変化技）
    if (move.id === "protect" && !burst?.allowed) {
      actor.protecting = true;
      logs.push(`${actor.name}はまもりの態勢に入った！`);
      continue;
    }

    // 相手のソウル・リカバー（完全絶対防御）はすべて無効化
    if (target.absoluteGuard) {
      logs.push(`${target.name}の完全絶対防御が${actor.name}の攻撃を防いだ！`);
      continue;
    }

    // ねばりのバンドによる先制技無効化
    if (checkPriorityBlockByItem(target, move, burst)) {
      logs.push(`${target.name}の「ねばりのバンド」が先制技を防いだ！`);
      continue;
    }

    // 攻撃・ダメージ計算
    logs.push(`${actor.name}の「${move.name}」！`);
    actor.moveRecoil = move.recoil ?? 0;

    const dmgResult = calculateDamage({
      attacker: actor,
      defender: target,
      move,
      burst,
      battleState,
      typeChart,
      rng: battleState.rng
    });

    if (dmgResult.damage > 0) {
      target.currentHp = Math.max(0, target.currentHp - dmgResult.damage);
      logs.push(`${target.name}に ${dmgResult.damage} のダメージ！（残りHP: ${target.currentHp}/${target.maxHp}）`);
      if (dmgResult.penetratedProtect) {
        logs.push("（まもるを貫通して1/4ダメージ！）");
      }
      if (dmgResult.effectiveness >= 2) logs.push("こうかは ばつぐんだ！");
      if (dmgResult.effectiveness > 0 && dmgResult.effectiveness < 1) logs.push("こうかは いまひとつのようだ…");
    } else {
      logs.push(`${target.name}には効かなかった！`);
    }

    // 使い切りアイテム消費・反動ダメージ
    logs.push(...consumeAfterAttackItems(actor, target, burst, dmgResult));

    // ひんし判定
    if (target.currentHp <= 0) {
      logs.push(`${target.name}は倒れた！`);
    }
    if (actor.currentHp <= 0) {
      logs.push(`${actor.name}は倒れた！`);
    }
  }

  // 4. ターン終了処理（天候・状態異常・特性・壁/トリル残りターン）
  battleState.combatants = [battleState.active.player, battleState.active.enemy];
  logs.push(...applyEndOfTurnEffects(battleState));

  // 5. 自動交代と勝敗判定
  for (const side of ["player", "enemy"]) {
    const team = side === "player" ? battleState.playerTeam : battleState.enemyTeam;
    if (!battleState.active[side] || battleState.active[side].currentHp <= 0) {
      const next = getNextAlive(team);
      if (next) {
        battleState.active[side] = next;
        logs.push(`${side === "player" ? "味方" : "相手"}は${next.name}を繰り出した！`);
      } else {
        battleState.winner = side === "player" ? "enemy" : "player";
        logs.push(battleState.winner === "player" ? "プレイヤーの勝利！" : "相手の勝利…");
      }
    }
  }

  battleState.logs.push(...logs);
  battleState.turn += 1;
  return battleState;
}