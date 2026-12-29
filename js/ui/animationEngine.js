export class AnimationEngine {
  constructor(spriteEls = {}) {
    this.sprites = spriteEls; // { player: HTMLImageElement, enemy: HTMLImageElement }
    this.basePath = "./assets/images/pokemon";
  }

  setPokemonSprite(side, pokemon, options = {}) {
    const el = this.sprites[side];
    if (!el || !pokemon) return;

    const id = String(pokemon.id).padStart(3, "0");
    const isStopped =
      pokemon.currentHp <= 0 ||
      pokemon.status === "frz" ||
      pokemon.status === "slp" ||
      Boolean(options.freezeIdle);

    const suffix = side === "player" && options.useBack ? "_back" : "";
    const file = isStopped
      ? (pokemon.sprite?.frontPng || `${id}${suffix}.png`)
      : (pokemon.sprite?.frontGif || `${id}${suffix}.gif`);

    el.src = `${this.basePath}/${file}`;
    el.alt = pokemon.name || id;

    el.classList.toggle("is-frozen", pokemon.status === "frz");
    el.classList.toggle("is-asleep", pokemon.status === "slp");
    el.classList.toggle("is-fainted", pokemon.currentHp <= 0);
    el.classList.toggle("anim-burst-aura", Boolean(options.burstAura));
  }

  playAction(side, className, durationMs = 380) {
    const el = this.sprites[side];
    if (!el || !className) return Promise.resolve();

    el.classList.remove(className);
    void el.offsetWidth; // reflow
    el.classList.add(className);

    return new Promise((resolve) => {
      setTimeout(() => {
        el.classList.remove(className);
        resolve();
      }, durationMs);
    });
  }

  async playAttack(attackerSide, defenderSide, isBurst = false) {
    const lungeClass = attackerSide === "player" ? "anim-lunge-player" : "anim-lunge-enemy";
    await this.playAction(attackerSide, lungeClass, isBurst ? 460 : 350);
    await this.playAction(defenderSide, "anim-hit", 360);
  }
}