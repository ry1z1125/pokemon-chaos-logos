import { loadGameData } from "./core/dataLoader.js";
import { loadSave, writeSave } from "./core/saveManager.js";
import { createBattleState, executeTurn } from "./battle/battleEngine.js";
import { AnimationEngine } from "./ui/animationEngine.js";
import { BattleUI } from "./ui/battleUI.js";

function buildCombatant(pokemonDef, movesData, side, level = 50, item = null, aiProfile = "default") {
  const base = pokemonDef.baseStats || { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
  const maxHp = Math.floor(((base.hp * 2) * level) / 100) + level + 10;
  const calcStat = (v) => Math.floor(((v * 2) * level) / 100) + 5;

  const moveIds = (pokemonDef.learnset?.levelUp || [])
    .map((entry) => entry.move)
    .filter((id) => Boolean(movesData[id]))
    .slice(0, 4);

  const movesCopy = {};
  for (const id of moveIds) {
    movesCopy[id] = { ...movesData[id] };
  }

  return {
    id: pokemonDef.id,
    name: pokemonDef.name,
    types: [...(pokemonDef.types || ["normal"])],
    ability: pokemonDef.abilities?.[0] || null,
    item,
    level,
    side,
    aiProfile,
    maxHp,
    currentHp: maxHp,
    stats: {
      atk: calcStat(base.atk),
      def: calcStat(base.def),
      spa: calcStat(base.spa),
      spd: calcStat(base.spd),
      spe: calcStat(base.spe)
    },
    stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
    moves: moveIds,
    movesData: movesCopy,
    status: null,
    protecting: false,
    absoluteGuard: false,
    sprite: pokemonDef.sprite || {}
  };
}

async function boot() {
  const version = window.APP_VERSION || "chaos";
  const rootEl = document.querySelector("[data-battle-app]");
  if (!rootEl) return;

  const gameData = await loadGameData(version);
  const pokemonData = gameData.pokemon || {};
  const movesData = gameData.moves || {};

  const saved = loadSave(version, { wins: 0, losses: 0 });

  const playerMon = buildCombatant(
    pokemonData["001"] || Object.values(pokemonData)[0],
    movesData,
    "player",
    50,
    version === "chaos" ? "soul_lens" : "nebari_band"
  );

  const enemyId = version === "chaos" ? "151" : "150";
  const enemyMon = buildCombatant(
    pokemonData[enemyId] || Object.values(pokemonData)[1] || Object.values(pokemonData)[0],
    movesData,
    "enemy",
    50,
    "break_guard",
    version === "chaos" ? "seira_counter" : "kagari_red_gauge"
  );

  let state = createBattleState([playerMon], [enemyMon]);
  state.logs.push(`${version === "chaos" ? "カオス" : "ロゴス"}版バトル開始！（戦績: ${saved.wins}勝 ${saved.losses}敗）`);

  const anim = new AnimationEngine({
    player: rootEl.querySelector('[data-sprite="player"]'),
    enemy: rootEl.querySelector('[data-sprite="enemy"]')
  });

  const ui = new BattleUI(rootEl, anim, async (actionInput) => {
    if (state.winner) return;

    const actor = state.active.player;
    const target = state.active.enemy;
    const move = actor.movesData?.[actionInput.moveId] || movesData[actionInput.moveId];

    if (actionInput.type === "move" && move && move.category !== "status") {
      const attackerSide = actor.side;
      const defenderSide = target.side;
      await anim.playAttack(attackerSide, defenderSide, Boolean(actionInput.useBurst));
    }

    const mergedMoves = { ...movesData, ...(actor.movesData || {}) };
    state = executeTurn(state, { ...actionInput, move }, { ...gameData, moves: mergedMoves });

    if (state.winner === "player") {
      writeSave(version, { ...saved, wins: saved.wins + 1 });
    } else if (state.winner === "enemy") {
      writeSave(version, { ...saved, losses: saved.losses + 1 });
    }

    ui.render(state, mergedMoves);
  });

  const burstBtn = rootEl.querySelector("[data-burst-toggle]");
  if (burstBtn) {
    burstBtn.addEventListener("click", () => {
      ui.toggleBurst();
      ui.render(state, { ...movesData, ...(state.active.player.movesData || {}) });
    });
  }

  ui.render(state, { ...movesData, ...(state.active.player.movesData || {}) });
}

boot();