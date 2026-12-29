import { isRedGauge } from "../battle/soulBurst.js";

export class BattleUI {
  constructor(rootEl, animationEngine, onSubmitAction) {
    this.root = rootEl;
    this.anim = animationEngine;
    this.onSubmitAction = onSubmitAction;
    this.burstArmed = false;
  }

  render(state, movesData = {}) {
    if (!this.root || !state) return;
    const player = state.active.player;
    const enemy = state.active.enemy;

    this.anim.setPokemonSprite("player", player, {
      burstAura: this.burstArmed && !state.burstUsed.player
    });
    this.anim.setPokemonSprite("enemy", enemy, {
      burstAura: Boolean(state.burstUsed.enemy && enemy.currentHp > 0)
    });

    this.updateHpBar("player", player);
    this.updateHpBar("enemy", enemy);

    const logEl = this.root.querySelector("[data-battle-log]");
    if (logEl) {
      logEl.textContent = state.logs.slice(-24).join("\n");
      logEl.scrollTop = logEl.scrollHeight;
    }

    const burstBtn = this.root.querySelector("[data-burst-toggle]");
    if (burstBtn) {
      const used = Boolean(state.burstUsed.player);
      const pinchy = isRedGauge(player);
      burstBtn.disabled = used || Boolean(state.winner);
      burstBtn.classList.toggle("is-active", this.burstArmed && !used);
      burstBtn.textContent = used
        ? "ソウル・バースト（使用済み）"
        : this.burstArmed
          ? pinchy ? "★ バースト待機中（赤ゲージ覚醒！）" : "★ バースト待機中"
          : pinchy ? "ソウル・バースト（ピンチ推奨！）" : "ソウル・バースト";
    }

    this.renderMoves(player, movesData, Boolean(state.winner));
  }

  updateHpBar(side, mon) {
    const fill = this.root.querySelector(`[data-hp-fill="${side}"]`);
    const text = this.root.querySelector(`[data-hp-text="${side}"]`);
    if (!fill || !mon) return;

    const ratio = Math.max(0, Math.min(1, mon.currentHp / Math.max(1, mon.maxHp)));
    fill.style.width = `${ratio * 100}%`;
    fill.classList.toggle("is-mid", ratio <= 0.5 && ratio > 1 / 3);
    fill.classList.toggle("is-red", ratio <= 1 / 3);

    if (text) text.textContent = `${mon.currentHp}/${mon.maxHp}`;
  }

  renderMoves(player, movesData, locked) {
    const grid = this.root.querySelector("[data-move-grid]");
    if (!grid) return;
    grid.innerHTML = "";

    const moveIds = player?.moves || [];
    for (const id of moveIds) {
      const move = movesData[id];
      if (!move) continue;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.disabled = locked || move.pp <= 0;
      btn.textContent = `${move.name} (PP ${move.pp})`;
      btn.addEventListener("click", () => {
        const useBurst = this.burstArmed && id !== "struggle";
        this.burstArmed = false;
        this.onSubmitAction({ type: "move", moveId: id, useBurst });
      });
      grid.appendChild(btn);
    }
  }

  toggleBurst() {
    this.burstArmed = !this.burstArmed;
  }
}