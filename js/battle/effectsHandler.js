import { isRedGauge } from "./soulBurst.js";

const PRIORITY_MOVE_MIN = 1;

export function applyOnBurstUsed(actor, opponent, burst, battleState = {}) {
  if (!burst?.allowed) return [];
  const logs = [];

  // きょうめいしん：相手がソウル・バーストを使うと自分の素早さ+1
  if (opponent && opponent.ability === "kyomeishin" && opponent.currentHp > 0) {
    if (opponent.ability !== "jiku_no_kusabi") {
      opponent.stages.spe = Math.min(6, (opponent.stages.spe ?? 0) + 1);
      logs.push(`${opponent.name}の「きょうめいしん」で素早さが上がった！`);
    }
  }

  // こだわり系アイテムの一時解除フラグ（仕様書：発動ターンのみ固定解除）
  if (burst.ignoreChoiceLock) {
    actor._tempChoiceUnlocked = true;
  }

  // ソウル・リカバーの即時効果（HP1/2回復・状態異常回復・能力ランク低下リセット）
  if (burst.mode === "recover") {
    const heal = Math.floor(actor.maxHp * 0.5);
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + heal);
    actor.status = null;
    if (actor.stages) {
      for (const k of Object.keys(actor.stages)) {
        if (actor.stages[k] < 0) actor.stages[k] = 0;
      }
    }
    actor.absoluteGuard = true;
    logs.push(`${actor.name}はソウル・リカバーで体勢を立て直した！`);
  }

  return logs;
}

export function checkPriorityBlockByItem(defender, move, burst = {}) {
  // ねばりのバンド：HP赤ゲージ（1/3以下）で相手の先制技（優先度+1以上）を1度だけ無効化
  if (!defender || defender.currentHp <= 0) return false;
  if (defender.item !== "nebari_band" || defender._nebariUsed) return false;
  if (!isRedGauge(defender)) return false;

  const isBurstAttack = Boolean(burst?.allowed && (burst.mode === "burst" || burst.mode === "impact"));
  const prio = burst?.mode === "recover" ? 4 : (move?.priority ?? 0);

  if (!isBurstAttack && prio >= PRIORITY_MOVE_MIN) {
    defender._nebariUsed = true;
    defender.item = null; // 使い切り
    return true;
  }
  return false;
}

export function consumeAfterAttackItems(attacker, defender, burst = {}, damageResult = {}) {
  const logs = [];
  const isBurstAttack = Boolean(burst?.allowed && (burst.mode === "burst" || burst.mode === "impact"));

  if (isBurstAttack) {
    // ソウルレンズ：HP満タン時に攻撃バーストを使うと消費
    if (attacker.item === "soul_lens" && attacker.currentHp === attacker.maxHp) {
      attacker.item = null;
      logs.push(`${attacker.name}の「ソウルレンズ」が砕けて力を解き放った！`);
    }
    // ブレイクガード：被弾側が消費
    if (defender?.item === "break_guard") {
      defender.item = null;
      logs.push(`${defender.name}の「ブレイクガード」がバーストを受け止めた！`);
    }
  }

  // 反動ダメージ（バースト貫通時は追加効果なしだが、反動は原則維持）
  if (damageResult.damage > 0 && attacker.moveRecoil && burst?.mode !== "recover") {
    const recoil = Math.max(1, Math.floor(damageResult.damage * attacker.moveRecoil));
    attacker.currentHp = Math.max(0, attacker.currentHp - recoil);
    logs.push(`${attacker.name}は反動でダメージを受けた！`);
  }

  return logs;
}

export function applyEndOfTurnEffects(battleState = {}) {
  const logs = [];
  const combatants = battleState.combatants || [];

  // 天候定数ダメージ
  const weather = battleState.weather;
  for (const p of combatants) {
    if (!p || p.currentHp <= 0) continue;

    if (weather === "sandstorm") {
      const immune = (p.types || []).some((t) => ["rock", "ground", "steel"].includes(t));
      if (!immune) {
        p.currentHp = Math.max(0, p.currentHp - Math.max(1, Math.floor(p.maxHp / 16)));
        logs.push(`すなあらしが${p.name}を襲う！`);
      }
    }

    // 状態異常（やけど・どく）
    if (p.currentHp > 0 && (p.status === "brn" || p.status === "psn")) {
      p.currentHp = Math.max(0, p.currentHp - Math.max(1, Math.floor(p.maxHp / 16)));
      logs.push(`${p.name}は状態異常のダメージを受けた！`);
    }

    // れっかのこどう：HP1/2以下で毎ターン攻撃+1
    if (p.currentHp > 0 && p.ability === "rekka_no_kodou" && p.currentHp <= p.maxHp * 0.5) {
      p.stages.atk = Math.min(6, (p.stages.atk ?? 0) + 1);
      logs.push(`${p.name}の「れっかのこどう」で攻撃が上がった！`);
    }

    // ターン終了時に絶対防御・こだわり解除フラグをリセット
    p.protecting = false;
    p.absoluteGuard = false;
    p._tempChoiceUnlocked = false;
  }

  if (battleState.turnsRemaining) {
    for (const key of ["trickRoom", "reflect", "lightScreen", "auroraVeil"]) {
      if (battleState.turnsRemaining[key] > 0) {
        battleState.turnsRemaining[key] -= 1;
        if (battleState.turnsRemaining[key] === 0) {
          battleState[key] = false;
        }
      }
    }
  }

  return logs;
}