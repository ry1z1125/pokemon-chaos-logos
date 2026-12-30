import { isRedGauge } from "./soulBurst.js";

const PRIORITY_MOVE_MIN = 1;

export const WEATHER_IDS = [
  "sun", "rain", "sand", "snow", "hail",
  "ash", "dense_fog", "darkness", "dazzling_light"
];

export const TERRAIN_IDS = [
  "electric", "grassy", "psychic", "misty", "metal", "frost"
];

export const WEATHER_EXTENDERS = {
  sun: "heat_rock",
  rain: "damp_rock",
  sand: "smooth_rock",
  snow: "icy_rock" // snow専用・hail非対応
};

export const ABILITY_HOOKS = {
  nessho: "damage_low_hp_atk_1_3",
  suimenkyo: "defense_burst_damage_0_5",
  kyomeishin: "onEnemyBurst_spe_up_1",
  jiku_no_kusabi: "suppress_enemy_spe_boost",
  rekka_no_kodou: "onTurnEnd_low_hp_atk_up_1",
  hail_warning: "onSwitchIn_weather_hail",
  ashfall: "onSwitchIn_weather_ash",
  dense_fog_maker: "onSwitchIn_weather_dense_fog",
  darkness_maker: "onSwitchIn_weather_darkness",
  light_maker: "onSwitchIn_weather_dazzling_light",
  metal_surge: "onSwitchIn_terrain_metal",
  frost_surge: "onSwitchIn_terrain_frost",
  illuminate: "ignore_acc_drop_eva_up_and_darkness_penalty",
  run_away: "ignore_trapping_on_switch",
  keen_eye: "ignore_acc_drop_and_acc_1_1",
  stench: "onContactHit_attacker_def_down_1",
  slow_start: "slow_start_3_turns",
  defeatist: "defeatist_red_gauge",
  clear_ward: "onSwitchIn_frisk_and_burst_dmg_0_75",
  silent_shell: "immune_sound_powder_weather_chip",
  pure_crystal: "immune_psn_brn_and_resist_type",
  frost_iron: "boost_type_1_3_and_resist_type",
  unshakable_soul: "immune_flinch_intimidate_crit",
  resonant_aura: "pressure_and_once_stat_up_1"
};

const WEATHER_SUMMON_BY_ABILITY = {
  drought: "sun",
  drizzle: "rain",
  sand_stream: "sand",
  snow_warning: "snow",
  hail_warning: "hail",
  ashfall: "ash",
  dense_fog_maker: "dense_fog",
  darkness_maker: "darkness",
  light_maker: "dazzling_light"
};

const TERRAIN_SUMMON_BY_ABILITY = {
  electric_surge: "electric",
  grassy_surge: "grassy",
  psychic_surge: "psychic",
  misty_surge: "misty",
  metal_surge: "metal",
  frost_surge: "frost"
};

export function isGrounded(pokemon, battleState = {}) {
  if (!pokemon) return false;
  if (
    battleState.gravity ||
    pokemon.item === "iron_ball" ||
    pokemon.smackedDown
  ) {
    return true;
  }
  if (
    (pokemon.types || []).includes("flying") ||
    pokemon.ability === "levitate" ||
    pokemon.item === "air_balloon" ||
    (pokemon.magnetRiseTurns ?? 0) > 0 ||
    (pokemon.telekinesisTurns ?? 0) > 0
  ) {
    return false;
  }
  return true;
}

export function getWeatherDuration(weatherId, holderItem = null) {
  const extender = WEATHER_EXTENDERS[weatherId];
  return extender && holderItem === extender ? 8 : 5;
}

export function getTerrainDuration(terrainId, holderItem = null) {
  if (!TERRAIN_IDS.includes(terrainId)) return 0;
  return holderItem === "terrain_extender" ? 8 : 5;
}

export function setWeather(battleState, weatherId, holderItem = null) {
  if (!WEATHER_IDS.includes(weatherId)) return false;
  const turns = getWeatherDuration(weatherId, holderItem);
  battleState.weather = weatherId;
  battleState.turnsRemaining = battleState.turnsRemaining || {};
  battleState.turnsRemaining.weather = turns;
  return turns;
}

export function setTerrain(battleState, terrainId, holderItem = null) {
  if (!TERRAIN_IDS.includes(terrainId)) return false;
  const turns = getTerrainDuration(terrainId, holderItem);
  battleState.terrain = terrainId;
  battleState.turnsRemaining = battleState.turnsRemaining || {};
  battleState.turnsRemaining.terrain = turns;
  return turns;
}

export function getModifiedHealAmount(target, rawAmount, battleState = {}, source = "other") {
  if (rawAmount <= 0) return 0;
  // 降灰：ソウル・リカバーの1/2回復のみ例外で満量回復、その他は全タイプ・全手段で半減
  if (battleState.weather === "ash" && source !== "soul_recover") {
    return Math.floor(rawAmount / 2);
  }
  return Math.floor(rawAmount);
}

export function canSwitchOut(pokemon) {
  if (!pokemon) return false;
  // にげあし：交代封じ特性・技を無視して交代可能
  if (pokemon.ability === "run_away") return true;
  if (pokemon.trapped) return false;
  return true;
}

export function shouldIgnoreEvasionBoost(attacker, battleState = {}) {
  return (
    battleState.weather === "dazzling_light" ||
    attacker?.ability === "illuminate"
  );
}

export function getEffectiveAccuracy(attacker, move, battleState = {}) {
  if (!move) return 0;
  const weather = battleState.weather;
  if ((weather === "snow" || weather === "hail") && move.id === "blizzard") return Infinity;
  if (weather === "rain" && (move.id === "thunder" || move.id === "hurricane")) return Infinity;
  let acc = move.accuracy;
  if (acc === true || acc === null || acc === undefined) return Infinity;
  if (weather === "sun" && (move.id === "thunder" || move.id === "hurricane")) acc = 50;
  if (attacker?.ability === "keen_eye") {
    acc = Math.min(100, acc * 1.1);
  }
  return acc;
}

export function canApplyStatus({ target, status, battleState = {}, source = "move" }) {
  if (!target || !status) return false;
  const isConfusion = status === "confusion";

  if (!isConfusion && target.status) return false;
  if (isConfusion && target.confused) return false;

  if (status === "frz" && battleState.weather === "sun") return false;

  const grounded = isGrounded(target, battleState);
  if (grounded && battleState.terrain === "electric" && status === "slp") {
    return false;
  }
  // ミスト：接地ポケモンへの新規状態異常・混乱付与をすべて無効化（既存状態異常は継続）
  if (grounded && battleState.terrain === "misty") {
    return false;
  }

  const types = target.types || [];
  if (status === "brn" && types.includes("fire")) return false;
  if (status === "par" && types.includes("electric")) return false;
  if ((status === "psn" || status === "tox") && (types.includes("poison") || types.includes("steel"))) {
    return false;
  }
  if (target.ability === "pure_crystal" && ["psn", "tox", "brn"].includes(status)) {
    return false;
  }
  return true;
}

export function applyStatus({ target, status, battleState = {}, source = "move" }) {
  if (!canApplyStatus({ target, status, battleState, source })) {
    return false;
  }
  if (status === "confusion") {
    target.confused = true;
    return true;
  }
  target.status = status;
  target.toxicCounter = 0;
  return true;
}

export function canApplyFlinch({ defender, move, battleState = {}, penetratedProtect = false }) {
  if (!defender || penetratedProtect) return false;
  if (move?.flinchDisabled) return false;
  if (defender.ability === "unshakable_soul" || defender.ability === "inner_focus") {
    return false;
  }
  return true;
}

export function canModifyStatStage({
  actor,
  target,
  stat,
  delta,
  source = "move",
  battleState = {},
  opponent = null
}) {
  if (!target || !stat || !delta) return false;
  // ソウル・リカバーのデバフ解除は常に有効
  if (source === "burst_recover") return true;

  // じくうのくさび：相手の素早さ上昇を無効化
  if (delta > 0 && stat === "spe" && opponent?.ability === "jiku_no_kusabi") {
    return false;
  }

  // メタルフィールド（接地）：特性によるランク変化すべて無効／相手からの能力低下すべて無効
  if (isGrounded(target, battleState) && battleState.terrain === "metal") {
    if (source === "ability") return false;
    if (delta < 0 && actor !== target) return false;
  }

  if (delta < 0 && actor !== target) {
    if (target.item === "clear_charm" && source !== "ability") return false;
    if (stat === "acc" && (target.ability === "illuminate" || target.ability === "keen_eye")) {
      return false;
    }
    if (source === "ability" && stat === "atk" && target.ability === "unshakable_soul") {
      return false;
    }
  }
  return true;
}

export function applyStatChange({
  actor,
  target,
  stat,
  delta,
  source = "move",
  battleState = {},
  opponent = null
}) {
  let effectiveDelta = delta;
  // あまのじゃく反転：メタルフィールド下では特性による変化が無効のため反転せず元の変化を適用
  if (
    target?.ability === "contrary" &&
    source !== "burst_recover" &&
    canModifyStatStage({ actor, target, stat, delta: -delta, source: "ability", battleState, opponent })
  ) {
    effectiveDelta = -delta;
  }

  if (!canModifyStatStage({ actor, target, stat, delta: effectiveDelta, source, battleState, opponent })) {
    return { applied: false, delta: 0 };
  }

  target.stages = target.stages || { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 };
  const prev = target.stages[stat] ?? 0;
  const next = Math.max(-6, Math.min(6, prev + effectiveDelta));
  target.stages[stat] = next;
  return { applied: next !== prev, delta: next - prev };
}

export function canApplySecondaryEffect({
  attacker,
  defender,
  move,
  secondary,
  battleState = {},
  penetratedProtect = false
}) {
  if (!secondary || !defender || penetratedProtect) return false;
  // のうむ：相手への追加効果のうち、元確率が100%未満のものを無効化（仮決め確定）
  const isEnemyTarget = attacker !== defender;
  const baseChance = secondary.baseChance ?? secondary.chance ?? 100;
  if (battleState.weather === "dense_fog" && isEnemyTarget) {
    if (battleState.denseFogBlockAllSecondary || baseChance < 100) {
      return false;
    }
  }
  if (secondary.status) {
    return canApplyStatus({ target: defender, status: secondary.status, battleState, source: "move" });
  }
  if (secondary.flinch) {
    return canApplyFlinch({ defender, move, battleState, penetratedProtect });
  }
  if (secondary.boosts) {
    return Object.entries(secondary.boosts).some(([stat, delta]) =>
      canModifyStatStage({ actor: attacker, target: defender, stat, delta, source: "move", battleState, opponent: attacker })
    );
  }
  return true;
}

export function applyOnSwitchIn(pokemon, opponent, battleState = {}) {
  const logs = [];
  if (!pokemon || pokemon.currentHp <= 0) return logs;

  // スロースタート：3ターンに短縮
  if (pokemon.ability === "slow_start") {
    pokemon.slowStartTurns = 3;
    logs.push(`${pokemon.name}は調子が出ないようだ…（あと3ターン）`);
  }

  // 1. 天候／フィールド上書き特性
  const summonWeather = WEATHER_SUMMON_BY_ABILITY[pokemon.ability];
  if (summonWeather) {
    const turns = setWeather(battleState, summonWeather, pokemon.item);
    logs.push(`${pokemon.name}の特性で天候が ${summonWeather} になった！（${turns}ターン）`);
  }
  const summonTerrain = TERRAIN_SUMMON_BY_ABILITY[pokemon.ability];
  if (summonTerrain) {
    const turns = setTerrain(battleState, summonTerrain, pokemon.item);
    logs.push(`${pokemon.name}の特性で場が ${summonTerrain} になった！（${turns}ターン）`);
  }

  // 2. いかく
  if (pokemon.ability === "intimidate" && opponent && opponent.currentHp > 0) {
    const res = applyStatChange({
      actor: pokemon,
      target: opponent,
      stat: "atk",
      delta: -1,
      source: "ability",
      battleState,
      opponent: pokemon
    });
    logs.push(
      res.applied
        ? `${pokemon.name}のいかくで${opponent.name}の攻撃が下がった！`
        : `${opponent.name}の攻撃は下がらなかった！`
    );
  }

  // 3. 登場時ランク上昇系（きょうめいのはき：1試合1回のみAまたはC+1）
  if (pokemon.ability === "resonant_aura" && !pokemon._resonantUsed) {
    const stat = (pokemon.stats?.spa ?? 0) > (pokemon.stats?.atk ?? 0) ? "spa" : "atk";
    const res = applyStatChange({
      actor: pokemon,
      target: pokemon,
      stat,
      delta: 1,
      source: "ability",
      battleState,
      opponent
    });
    if (res.applied) {
      pokemon._resonantUsed = true;
      logs.push(`${pokemon.name}の「きょうめいのはき」で${stat === "atk" ? "攻撃" : "特攻"}が上がった！`);
    }
  }

  // 4. 持ち物公開（ひかり：全体公開 ／ とうしのまもり：登場時確認）
  if (pokemon.ability === "clear_ward" && opponent?.item) {
    logs.push(`${pokemon.name}の「とうしのまもり」で${opponent.name}の持ち物（${opponent.item}）を見抜いた！`);
  }
  if (battleState.weather === "dazzling_light" && opponent?.item) {
    logs.push(`まばゆいひかりが${opponent.name}の持ち物（${opponent.item}）を照らし出した！`);
  }

  return logs;
}

export function applyOnSwitchOut(pokemon) {
  if (!pokemon) return;
  pokemon.toxicCounter = 0;
  pokemon.confused = false;
  pokemon.protecting = false;
  pokemon.absoluteGuard = false;
  pokemon.slowStartTurns = 0;
  pokemon._tempChoiceUnlocked = false;
}

export function applyOnBurstUsed(actor, opponent, burst, battleState = {}) {
  if (!burst?.allowed) return [];
  const logs = [];

  // きょうめいしん：相手がバーストを使うと自分のS+1（じくうのくさび＝バースト使用者actor、メタル下は無効）
  if (opponent && opponent.ability === "kyomeishin" && opponent.currentHp > 0) {
    const res = applyStatChange({
      actor,
      target: opponent,
      stat: "spe",
      delta: 1,
      source: "ability",
      battleState,
      opponent: actor
    });
    if (res.applied) {
      logs.push(`${opponent.name}の「きょうめいしん」で素早さが上がった！`);
    }
  }

  // こだわり系の一時解除フラグ（発動ターンのみ）
  if (burst.ignoreChoiceLock) {
    actor._tempChoiceUnlocked = true;
  }

  // ソウル・リカバー（降灰の回復半減を特権貫通）
  if (burst.mode === "recover") {
    const rawHeal = Math.floor(actor.maxHp * (burst.healRatio ?? 0.5));
    const heal = getModifiedHealAmount(actor, rawHeal, battleState, "soul_recover");
    actor.currentHp = Math.min(actor.maxHp, actor.currentHp + heal);
    actor.status = null;
    actor.toxicCounter = 0;
    actor.confused = false;
    if (actor.stages) {
      for (const k of Object.keys(actor.stages)) {
        if (actor.stages[k] < 0) actor.stages[k] = 0;
      }
    }
    actor.absoluteGuard = true;
    logs.push(`${actor.name}はソウル・リカバーで体勢を立て直した！（HP+${heal}）`);
  }

  return logs;
}

export function applyOnContactHit(attacker, defender, move, battleState = {}, penetratedProtect = false) {
  const logs = [];
  if (!attacker || !defender || !move?.contact || penetratedProtect) return logs;
  if (attacker.currentHp <= 0) return logs;

  // あくしゅう：運要素を廃し、接触攻撃を受けたとき相手の防御を1段階下げる
  if (defender.ability === "stench") {
    const res = applyStatChange({
      actor: defender,
      target: attacker,
      stat: "def",
      delta: -1,
      source: "ability",
      battleState,
      opponent: defender
    });
    if (res.applied) {
      logs.push(`${defender.name}の「あくしゅう」で${attacker.name}の防御が下がった！`);
    }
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
    defender.item = null;
    return true;
  }
  return false;
}

export function consumeAfterAttackItems(attacker, defender, burst = {}, damageResult = {}) {
  const logs = [];
  const isBurstAttack = Boolean(burst?.allowed && (burst.mode === "burst" || burst.mode === "impact"));

  if (isBurstAttack) {
    if (attacker.item === "soul_lens" && attacker.currentHp === attacker.maxHp) {
      attacker.item = null;
      logs.push(`${attacker.name}の「ソウルレンズ」が砕けて力を解き放った！`);
    }
    if (defender?.item === "break_guard") {
      defender.item = null;
      logs.push(`${defender.name}の「ブレイクガード」がバーストを受け止めた！`);
    }
  }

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
  battleState.turnsRemaining = battleState.turnsRemaining || {};

  // 今ターン中に有効だった天候・フィールドを退避してから残ターンを減らす
  const activeWeather = battleState.weather;
  const activeTerrain = battleState.terrain;

  // === 1. 天候ターン経過 ===
  if (activeWeather && (battleState.turnsRemaining.weather ?? 0) > 0) {
    battleState.turnsRemaining.weather -= 1;
    if (battleState.turnsRemaining.weather === 0) {
      battleState.weather = null;
      logs.push(`天候（${activeWeather}）がおさまった。`);
    }
  }

  // === 2. フィールドターン経過 ===
  if (activeTerrain && (battleState.turnsRemaining.terrain ?? 0) > 0) {
    battleState.turnsRemaining.terrain -= 1;
    if (battleState.turnsRemaining.terrain === 0) {
      battleState.terrain = null;
      logs.push(`フィールド（${activeTerrain}）が消え去った。`);
    }
  }

  // === 3. 定数ダメージ ===
  for (const p of combatants) {
    if (!p || p.currentHp <= 0) continue;
    const types = p.types || [];
    const weatherChipImmune = p.ability === "silent_shell" || p.item === "safety_goggles";

    if (!weatherChipImmune) {
      if (activeWeather === "sand" && !types.some((t) => ["rock", "ground", "steel"].includes(t))) {
        const dmg = Math.max(1, Math.floor(p.maxHp / 16));
        p.currentHp = Math.max(0, p.currentHp - dmg);
        logs.push(`すなあらしが${p.name}を襲う！（-${dmg}）`);
      } else if (activeWeather === "ash" && !types.some((t) => ["fire", "poison", "rock"].includes(t))) {
        const dmg = Math.max(1, Math.floor(p.maxHp / 16));
        p.currentHp = Math.max(0, p.currentHp - dmg);
        logs.push(`降灰が${p.name}に降り注ぐ！（-${dmg}）`);
      } else if (activeWeather === "hail" && !types.includes("ice")) {
        const dmg = Math.max(1, Math.floor(p.maxHp / 12));
        p.currentHp = Math.max(0, p.currentHp - dmg);
        logs.push(`あられが${p.name}を叩きつける！（-${dmg}）`);
      }
    }

    if (p.currentHp > 0 && p.status === "brn") {
      const dmg = Math.max(1, Math.floor(p.maxHp / 16));
      p.currentHp = Math.max(0, p.currentHp - dmg);
      logs.push(`${p.name}はやけどのダメージを受けた！（-${dmg}）`);
    } else if (p.currentHp > 0 && p.status === "psn") {
      const dmg = Math.max(1, Math.floor(p.maxHp / 8));
      p.currentHp = Math.max(0, p.currentHp - dmg);
      logs.push(`${p.name}はどくのダメージを受けた！（-${dmg}）`);
    } else if (p.currentHp > 0 && p.status === "tox") {
      p.toxicCounter = Math.min(15, (p.toxicCounter ?? 0) + 1);
      const dmg = Math.max(1, Math.floor((p.maxHp * p.toxicCounter) / 16));
      p.currentHp = Math.max(0, p.currentHp - dmg);
      logs.push(`${p.name}はもうどくのダメージを受けた！（-${dmg}）`);
    }

    // 非どくタイプのくろいヘドロ：1/8ダメージ（降灰1/16と重複）
    if (p.currentHp > 0 && p.item === "black_sludge" && !types.includes("poison")) {
      const dmg = Math.max(1, Math.floor(p.maxHp / 8));
      p.currentHp = Math.max(0, p.currentHp - dmg);
      logs.push(`${p.name}はくろいヘドロで傷ついた！（-${dmg}）`);
    }
  }

  // === 4. 回復（降灰時はすべて半減・ソウル・リカバーのみ上記で別枠貫通） ===
  const tempState = { ...battleState, weather: activeWeather, terrain: activeTerrain };
  for (const p of combatants) {
    if (!p || p.currentHp <= 0 || p.currentHp >= p.maxHp) continue;
    const types = p.types || [];

    if (activeTerrain === "grassy" && isGrounded(p, tempState)) {
      const heal = getModifiedHealAmount(p, Math.floor(p.maxHp / 16), tempState, "grassy_terrain");
      if (heal > 0) {
        p.currentHp = Math.min(p.maxHp, p.currentHp + heal);
        logs.push(`グラスフィールドで${p.name}のHPが回復！（+${heal}）`);
      }
    }

    if (
      p.currentHp < p.maxHp &&
      p.ability === "ice_body" &&
      (activeWeather === "snow" || activeWeather === "hail")
    ) {
      const heal = getModifiedHealAmount(p, Math.floor(p.maxHp / 16), tempState, "ice_body");
      if (heal > 0) {
        p.currentHp = Math.min(p.maxHp, p.currentHp + heal);
        logs.push(`${p.name}はアイスボディで回復！（+${heal}）`);
      }
    }

    if (p.currentHp < p.maxHp && p.item === "leftovers") {
      const heal = getModifiedHealAmount(p, Math.floor(p.maxHp / 16), tempState, "leftovers");
      if (heal > 0) {
        p.currentHp = Math.min(p.maxHp, p.currentHp + heal);
        logs.push(`${p.name}はたべのこしで回復！（+${heal}）`);
      }
    }

    if (p.currentHp < p.maxHp && p.item === "black_sludge" && types.includes("poison")) {
      const heal = getModifiedHealAmount(p, Math.floor(p.maxHp / 16), tempState, "black_sludge");
      if (heal > 0) {
        p.currentHp = Math.min(p.maxHp, p.currentHp + heal);
        logs.push(`${p.name}はくろいヘドロで回復！（+${heal}）`);
      }
    }
  }

  // === 5. 特性・状態フラグリセット＆残りターン更新 ===
  for (const p of combatants) {
    if (!p || p.currentHp <= 0) continue;
    const opp = combatants.find((c) => c && c.side !== p.side) || null;

    if (p.ability === "rekka_no_kodou" && p.currentHp <= p.maxHp * 0.5) {
      const res = applyStatChange({
        actor: p,
        target: p,
        stat: "atk",
        delta: 1,
        source: "ability",
        battleState,
        opponent: opp
      });
      if (res.applied) {
        logs.push(`${p.name}の「れっかのこどう」で攻撃が上がった！`);
      }
    }

    if (p.slowStartTurns > 0) {
      p.slowStartTurns -= 1;
      if (p.slowStartTurns === 0) {
        logs.push(`${p.name}のスロースタートが解けた！`);
      }
    }

    p.protecting = false;
    p.absoluteGuard = false;
    p._tempChoiceUnlocked = false;
  }

  for (const key of ["trickRoom", "reflect", "lightScreen", "auroraVeil"]) {
    if ((battleState.turnsRemaining[key] ?? 0) > 0) {
      battleState.turnsRemaining[key] -= 1;
      if (battleState.turnsRemaining[key] === 0) {
        if (battleState[key] && typeof battleState[key] === "object") {
          battleState[key] = { player: false, enemy: false };
        } else {
          battleState[key] = false;
        }
      }
    }
  }

  return logs;
}