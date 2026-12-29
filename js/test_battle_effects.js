/**
 * 天候・フィールドエフェクト 動作テストコントローラ
 * 配置先: pokemon-chaos-logos/js/test_battle_effects.js
 * 参照先: ./assets/images/effects/battle/manifest.json
 */

const EFFECTS_BASE_URL = "./assets/images/effects/battle/";
const MANIFEST_URL = `${EFFECTS_BASE_URL}manifest.json`;

const STAGE_W = 320;
const STAGE_H = 240;

// V4戦闘ステージの正確な楕円台座・影座標（320x240ネイティブ基準）
const PLATFORMS = {
  enemy: { cx: 240.5, cy: 126.5, rx: 66.5, ry: 19.5, shadowCx: 242.5, shadowCy: 130.0, shadowRx: 25.5, shadowRy: 6.0 },
  player: { cx: 90.0, cy: 215.0, rx: 78.0, ry: 24.0, shadowCx: 90.0, shadowCy: 214.0, shadowRx: 34.0, shadowRy: 8.0 },
};

// 背景バリエーション（明暗背景での視認性テスト用）
const BG_THEMES = {
  v4_day: {
    skyTop: "#b4d2f0",
    skyBot: "#d2e4f6",
    hillFar: "#bdd6ea",
    hillNear: "#a9cce2",
    groundTop: "#c8dad2",
    groundBot: "#b7c9c0",
    platRim: "#709288",
    platBevel: "#97b8ae",
    platFill: "#b4d0c7",
  },
  night: {
    skyTop: "#131c30",
    skyBot: "#24324e",
    hillFar: "#1b2740",
    hillNear: "#162136",
    groundTop: "#232c3d",
    groundBot: "#1a2230",
    platRim: "#394863",
    platBevel: "#4d6080",
    platFill: "#5c7192",
  },
  snowfield: {
    skyTop: "#d7e6f5",
    skyBot: "#eef5fc",
    hillFar: "#dce9f5",
    hillNear: "#cfe0f0",
    groundTop: "#e6eef4",
    groundBot: "#d6e2eb",
    platRim: "#8ca3b5",
    platBevel: "#b9cad8",
    platFill: "#d6e3ec",
  },
  sunset: {
    skyTop: "#6d4c7d",
    skyBot: "#e8986b",
    hillFar: "#9c6878",
    hillNear: "#7d5368",
    groundTop: "#8f7a6d",
    groundBot: "#736056",
    platRim: "#5c4a42",
    platBevel: "#8a7266",
    platFill: "#ab9284",
  },
};

const COMBO_PRESETS = [
  { label: "あめ ＋ エレキ", weather: "rain", terrain: "electric" },
  { label: "ゆき ＋ フロスト", weather: "snow", terrain: "frost" },
  { label: "くらやみ ＋ メタル", weather: "darkness", terrain: "metal" },
  { label: "ひかり ＋ サイコ", weather: "dazzling_light", terrain: "psychic" },
  { label: "のうむ ＋ ミスト", weather: "dense_fog", terrain: "misty" },
  { label: "はい ＋ グラス", weather: "ash", terrain: "grassy" },
];

/**
 * そのまま本番 battleUI.js へ流用できるエフェクト描画エンジン
 */
export class BattleEffectsRenderer {
  constructor(baseUrl = EFFECTS_BASE_URL) {
    this.baseUrl = baseUrl;
    this.manifest = null;
    this.effectsById = new Map();
    this.imageCache = new Map();
    this.renderMode = "spritesheet"; // "spritesheet" | "frames"

    // L2（terrain）と L5（weather）それぞれに active + fadingOut を保持
    this.layers = {
      terrain: { current: null, fading: [] },
      weather: { current: null, fading: [] },
    };

    // テスト用α上書き（nullなら manifest.json の recommendedOpacity を使用）
    this.opacityOverride = {
      terrain: null,
      weather: null,
    };
  }

  async loadManifest(url = `${this.baseUrl}manifest.json`) {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${url} が見つかりません`);
    }
    this.manifest = await res.json();
    this.effectsById.clear();
    for (const ef of this.manifest.effects || []) {
      this.effectsById.set(ef.id, ef);
    }
    return this.manifest;
  }

  getByCategory(category) {
    if (!this.manifest) return [];
    return (this.manifest.effects || []).filter((e) => e.category === category);
  }

  loadImage(relPath) {
    const fullUrl = `${this.baseUrl}${relPath}`;
    if (this.imageCache.has(fullUrl)) {
      return this.imageCache.get(fullUrl);
    }
    const promise = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`画像読み込み失敗: ${fullUrl}`));
      img.src = fullUrl;
    });
    this.imageCache.set(fullUrl, promise);
    return promise;
  }

  async ensureEffectAssets(effect) {
    if (this.renderMode === "spritesheet") {
      const sheet = await this.loadImage(effect.spritesheetPath);
      return { mode: "spritesheet", sheet };
    }
    const framePromises = [];
    for (let i = 0; i < effect.frameCount; i++) {
      const num = String(i).padStart(2, "0");
      framePromises.push(this.loadImage(`${effect.framesDir}frame_${num}.png`));
    }
    const frames = await Promise.all(framePromises);
    return { mode: "frames", frames };
  }

  async setEffect(category, effectId) {
    const slot = this.layers[category];
    if (!slot) return null;

    // すでに同じIDなら何もしない
    if (slot.current && slot.current.effect.id === effectId) {
      return slot.current.effect;
    }

    // 現在のエフェクトをフェードアウト待機へ移行
    if (slot.current) {
      const prev = slot.current;
      prev.fadeState = "out";
      prev.fadeTimer = 0;
      prev.fadeStartAlpha = prev.currentFadeAlpha;
      slot.fading.push(prev);
      slot.current = null;
    }

    if (!effectId) return null;

    const effect = this.effectsById.get(effectId);
    if (!effect) {
      throw new Error(`未登録のエフェクトID: ${effectId}`);
    }

    const assets = await this.ensureEffectAssets(effect);
    slot.current = {
      effect,
      assets,
      elapsedSec: 0,
      fadeState: "in",
      fadeTimer: 0,
      fadeStartAlpha: 0,
      currentFadeAlpha: 0,
    };
    return effect;
  }

  async setRenderMode(mode) {
    this.renderMode = mode;
    for (const cat of ["terrain", "weather"]) {
      const cur = this.layers[cat].current;
      if (cur) {
        cur.assets = await this.ensureEffectAssets(cur.effect);
      }
    }
  }

  update(dtSec) {
    for (const cat of ["terrain", "weather"]) {
      const slot = this.layers[cat];
      if (slot.current) {
        this._stepEntry(slot.current, dtSec);
      }
      for (const old of slot.fading) {
        this._stepEntry(old, dtSec);
      }
      slot.fading = slot.fading.filter((e) => e.currentFadeAlpha > 0.001);
    }
  }

  stepOneFrame() {
    for (const cat of ["terrain", "weather"]) {
      const cur = this.layers[cat].current;
      if (cur) {
        cur.elapsedSec += 1 / Math.max(1, cur.effect.fps);
        cur.currentFadeAlpha = 1;
        cur.fadeState = "steady";
      }
    }
  }

  _stepEntry(entry, dtSec) {
    entry.elapsedSec += dtSec;
    const fadeIn = entry.effect.fadeInSec ?? 0.3;
    const fadeOut = entry.effect.fadeOutSec ?? 0.3;

    if (entry.fadeState === "in") {
      entry.fadeTimer += dtSec;
      const t = fadeIn > 0 ? Math.min(1, entry.fadeTimer / fadeIn) : 1;
      entry.currentFadeAlpha = t;
      if (t >= 1) entry.fadeState = "steady";
    } else if (entry.fadeState === "out") {
      entry.fadeTimer += dtSec;
      const t = fadeOut > 0 ? Math.min(1, entry.fadeTimer / fadeOut) : 1;
      entry.currentFadeAlpha = entry.fadeStartAlpha * (1 - t);
    } else {
      entry.currentFadeAlpha = 1;
    }
  }

  drawLayer(ctx, category) {
    const slot = this.layers[category];
    if (!slot) return;

    for (const old of slot.fading) {
      this._drawEntry(ctx, category, old);
    }
    if (slot.current) {
      this._drawEntry(ctx, category, slot.current);
    }
  }

  _drawEntry(ctx, category, entry) {
    const { effect, assets } = entry;
    const baseOpacity = this.opacityOverride[category] ?? effect.recommendedOpacity ?? 0.9;
    const alpha = Math.max(0, Math.min(1, baseOpacity * entry.currentFadeAlpha));
    if (alpha <= 0.001) return;

    const frameIdx = Math.floor(entry.elapsedSec * effect.fps) % effect.frameCount;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;

    if (assets.mode === "spritesheet" && assets.sheet) {
      const cols = effect.sheetGrid?.cols || 4;
      const fw = effect.frameWidth || STAGE_W;
      const fh = effect.frameHeight || STAGE_H;
      const col = frameIdx % cols;
      const row = Math.floor(frameIdx / cols);
      ctx.drawImage(assets.sheet, col * fw, row * fh, fw, fh, 0, 0, STAGE_W, STAGE_H);
    } else if (assets.mode === "frames" && assets.frames?.[frameIdx]) {
      ctx.drawImage(assets.frames[frameIdx], 0, 0, STAGE_W, STAGE_H);
    }

    ctx.restore();
  }
}

/* ============================================================================
 * 以下、テストページ専用ステージ描画（L1背景・L3影・L4ポケモン）＆UI接続
 * ========================================================================== */

function drawBackgroundL1(ctx, themeKey) {
  const th = BG_THEMES[themeKey] || BG_THEMES.v4_day;

  // 空グラデーション（ドット調の段階帯）
  const bands = 10;
  const horizonY = 134;
  for (let i = 0; i < bands; i++) {
    const y0 = Math.floor((horizonY * i) / bands);
    const y1 = Math.ceil((horizonY * (i + 1)) / bands);
    ctx.fillStyle = lerpHex(th.skyTop, th.skyBot, i / (bands - 1));
    ctx.fillRect(0, y0, STAGE_W, y1 - y0);
  }

  // 遠景の丘
  ctx.fillStyle = th.hillFar;
  drawFilledEllipse(ctx, 78, 140, 128, 46);
  ctx.fillStyle = th.hillNear;
  drawFilledEllipse(ctx, 250, 144, 134, 52);

  // 地面帯
  ctx.fillStyle = th.groundTop;
  ctx.fillRect(0, horizonY, STAGE_W, 44);
  ctx.fillStyle = th.groundBot;
  ctx.fillRect(0, horizonY + 44, STAGE_W, STAGE_H - (horizonY + 44));

  // V4準拠の2つの楕円台座（L2フィールドがここに1px単位で重なる）
  for (const p of [PLATFORMS.enemy, PLATFORMS.player]) {
    ctx.fillStyle = th.platRim;
    drawFilledEllipse(ctx, p.cx, p.cy, p.rx, p.ry);
    ctx.fillStyle = th.platBevel;
    drawFilledEllipse(ctx, p.cx, p.cy - 0.5, p.rx - 2, p.ry - 1.5);
    ctx.fillStyle = th.platFill;
    drawFilledEllipse(ctx, p.cx, p.cy - 0.5, p.rx - 7, p.ry - 3.5);
  }
}

function drawShadowsL3(ctx) {
  ctx.save();
  ctx.fillStyle = "rgba(24, 42, 40, 0.34)";
  for (const p of [PLATFORMS.enemy, PLATFORMS.player]) {
    drawFilledEllipse(ctx, p.shadowCx, p.shadowCy, p.shadowRx, p.shadowRy);
  }
  ctx.restore();
}

function drawFilledEllipse(ctx, cx, cy, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function lerpHex(hexA, hexB, t) {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `rgb(${r},${g},${bl})`;
}

// 実スプライト（assets/images/pokemon/*.png）があれば読み込み、無ければドット風仮スプライトを描画
function createPokemonSprites() {
  const sprites = { enemy: null, player: null };
  const tryLoad = (key, path) => {
    const img = new Image();
    img.onload = () => { sprites[key] = img; };
    img.src = path;
  };
  tryLoad("enemy", "./assets/images/pokemon/151.png");
  tryLoad("player", "./assets/images/pokemon/001.png");
  return sprites;
}

function drawFallbackPokemon(ctx, isEnemy, timeSec) {
  const bob = Math.round(Math.sin(timeSec * 4.2 + (isEnemy ? 0 : 1.4)));
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (isEnemy) {
    // 相手仮ドット（クロノヴァ風シルエット）
    const x = 224;
    const y = 76 + bob;
    const px = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + dx * 2, y + dy * 2, w * 2, h * 2); };
    px(6, 2, 7, 13, "#141a2b");
    px(7, 3, 5, 11, "#2f3d61");
    px(8, 5, 3, 4, "#4b5f8c");
    px(8, 4, 2, 2, "#e53b44"); // 目
    px(3, 6, 4, 3, "#f2b830"); // くちばし
    px(13, 6, 6, 3, "#2f3d61"); // 翼
    px(17, 5, 2, 2, "#f2b830");
    px(12, 13, 6, 2, "#f2b830"); // 尾羽
    px(7, 15, 2, 4, "#f2b830"); // 脚
    px(10, 15, 2, 4, "#f2b830");
  } else {
    // 味方仮ドット（レグニオン風シルエット）
    const x = 62;
    const y = 148 + bob;
    const px = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + dx * 2, y + dy * 2, w * 2, h * 2); };
    // たてがみ
    px(4, 2, 14, 13, "#401812");
    px(5, 3, 12, 11, "#d94326");
    px(6, 4, 10, 8, "#f28c38");
    // 顔・体
    px(7, 6, 8, 7, "#eab36c");
    px(8, 8, 2, 2, "#1c1816");
    px(12, 8, 2, 2, "#1c1816");
    px(10, 10, 2, 1, "#1c1816");
    // マント＆胴体
    px(5, 13, 12, 4, "#b8c7d9");
    px(6, 17, 10, 8, "#d49348");
    px(7, 25, 3, 4, "#3b2c26");
    px(12, 25, 3, 4, "#3b2c26");
    // 炎のしっぽ
    px(18, 10, 4, 7, "#d94326");
    px(19, 9, 2, 3, "#ffe066");
  }
  ctx.restore();
}

function drawPokemonL4(ctx, sprites, timeSec) {
  const bobE = Math.round(Math.sin(timeSec * 4.2));
  const bobP = Math.round(Math.sin(timeSec * 4.2 + 1.4));

  if (sprites.enemy) {
    ctx.drawImage(sprites.enemy, 206, 66 + bobE, 68, 68);
  } else {
    drawFallbackPokemon(ctx, true, timeSec);
  }

  if (sprites.player) {
    ctx.save();
    ctx.translate(132, 136 + bobP);
    ctx.scale(-1, 1);
    ctx.drawImage(sprites.player, 0, 0, 84, 84);
    ctx.restore();
  } else {
    drawFallbackPokemon(ctx, false, timeSec);
  }
}

/* ============================================================================
 * 初期化＆イベント配線
 * ========================================================================== */
async function init() {
  const canvas = document.getElementById("battle-canvas");
  const ctx = canvas.getContext("2d");
  const statusBar = document.getElementById("status-bar");
  const hudBadge = document.getElementById("hud-badge");
  const uiOverlay = document.getElementById("ui-overlay");

  const terrainBox = document.getElementById("terrain-buttons");
  const weatherBox = document.getElementById("weather-buttons");
  const comboBox = document.getElementById("combo-buttons");
  const bgBox = document.getElementById("bg-buttons");

  const terrainMeta = document.getElementById("terrain-meta");
  const weatherMeta = document.getElementById("weather-meta");
  const bgMeta = document.getElementById("bg-meta");
  const renderModeMeta = document.getElementById("render-mode-meta");

  const btnPlayToggle = document.getElementById("btn-play-toggle");
  const btnStep = document.getElementById("btn-step");
  const btnUiToggle = document.getElementById("btn-ui-toggle");
  const btnModeToggle = document.getElementById("btn-mode-toggle");

  const sliderTerrainAlpha = document.getElementById("slider-terrain-alpha");
  const valTerrainAlpha = document.getElementById("val-terrain-alpha");
  const sliderWeatherAlpha = document.getElementById("slider-weather-alpha");
  const valWeatherAlpha = document.getElementById("val-weather-alpha");

  const renderer = new BattleEffectsRenderer(EFFECTS_BASE_URL);
  const pokemonSprites = createPokemonSprites();

  let currentBg = "v4_day";
  let isPlaying = true;
  let elapsedVisualSec = 0;

  function setStatus(text, type = "") {
    statusBar.textContent = text;
    statusBar.className = `status-bar ${type ? `is-${type}` : ""}`;
  }

  function updateHud() {
    const tCur = renderer.layers.terrain.current?.effect;
    const wCur = renderer.layers.weather.current?.effect;
    hudBadge.textContent = `L2: ${tCur ? tCur.nameJa : "なし"} / L5: ${wCur ? wCur.nameJa : "なし"}`;
    terrainMeta.textContent = tCur ? `${tCur.id} (${tCur.frameCount}f@${tCur.fps}fps)` : "none";
    weatherMeta.textContent = wCur ? `${wCur.id} (${wCur.frameCount}f@${wCur.fps}fps)` : "none";
  }

  function syncButtonHighlights() {
    const tId = renderer.layers.terrain.current?.effect.id || "";
    const wId = renderer.layers.weather.current?.effect.id || "";

    terrainBox.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("is-active-terrain", b.dataset.id === tId);
    });
    weatherBox.querySelectorAll("button").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.id === wId);
    });
  }

  async function selectEffect(category, id) {
    try {
      const ef = await renderer.setEffect(category, id || null);
      if (ef) {
        const rec = ef.recommendedOpacity ?? 0.9;
        renderer.opacityOverride[category] = rec;
        if (category === "terrain") {
          sliderTerrainAlpha.value = rec.toFixed(2);
          valTerrainAlpha.textContent = rec.toFixed(2);
        } else {
          sliderWeatherAlpha.value = rec.toFixed(2);
          valWeatherAlpha.textContent = rec.toFixed(2);
        }
      }
      updateHud();
      syncButtonHighlights();
    } catch (err) {
      setStatus(`読み込みエラー: ${err.message}`, "err");
    }
  }

  // manifest.json 読み込み＆ボタン生成
  try {
    const manifest = await renderer.loadManifest(MANIFEST_URL);
    const terrains = renderer.getByCategory("terrain");
    const weathers = renderer.getByCategory("weather");

    // フィールドボタン群
    const tNone = document.createElement("button");
    tNone.type = "button";
    tNone.dataset.id = "";
    tNone.textContent = "なし";
    tNone.classList.add("is-active-terrain");
    tNone.addEventListener("click", () => selectEffect("terrain", ""));
    terrainBox.appendChild(tNone);

    for (const ef of terrains) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.id = ef.id;
      btn.textContent = ef.nameJa.replace("フィールド", "F");
      btn.addEventListener("click", () => selectEffect("terrain", ef.id));
      terrainBox.appendChild(btn);
    }

    // 天候ボタン群
    const wNone = document.createElement("button");
    wNone.type = "button";
    wNone.dataset.id = "";
    wNone.textContent = "なし";
    wNone.classList.add("is-active");
    wNone.addEventListener("click", () => selectEffect("weather", ""));
    weatherBox.appendChild(wNone);

    for (const ef of weathers) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.id = ef.id;
      btn.textContent = ef.nameJa;
      btn.addEventListener("click", () => selectEffect("weather", ef.id));
      weatherBox.appendChild(btn);
    }

    // 同時発生プリセット6組
    for (const p of COMBO_PRESETS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = p.label;
      btn.addEventListener("click", async () => {
        await Promise.all([
          selectEffect("terrain", p.terrain),
          selectEffect("weather", p.weather),
        ]);
      });
      comboBox.appendChild(btn);
    }

    setStatus(
      `読み込み完了：天候 ${weathers.length}種・フィールド ${terrains.length}種（${manifest.baseResolution.width}×${manifest.baseResolution.height}px）`,
      "ok"
    );

    // 初期表示：見やすい「グラスF」を点灯
    await selectEffect("terrain", "grassy");
  } catch (err) {
    setStatus(
      `manifest.json の読み込みに失敗しました（${err.message}）。assets/images/effects/battle/ の配置と GitHub Pages 公開を確認してください。`,
      "err"
    );
  }

  // 再生／一時停止
  btnPlayToggle.addEventListener("click", () => {
    isPlaying = !isPlaying;
    btnPlayToggle.textContent = isPlaying ? "再生中" : "一時停止";
    btnPlayToggle.classList.toggle("is-active", isPlaying);
  });

  // +1F コマ送り
  btnStep.addEventListener("click", () => {
    isPlaying = false;
    btnPlayToggle.textContent = "一時停止";
    btnPlayToggle.classList.remove("is-active");
    renderer.stepOneFrame();
  });

  // UIオーバーレイ ON/OFF
  btnUiToggle.addEventListener("click", () => {
    const hidden = uiOverlay.classList.toggle("is-hidden");
    btnUiToggle.classList.toggle("is-active", !hidden);
    btnUiToggle.textContent = hidden ? "UI非表示" : "UI表示";
  });

  // 描画方式切替（spritesheet <-> 連番frames）
  btnModeToggle.addEventListener("click", async () => {
    const next = renderer.renderMode === "spritesheet" ? "frames" : "spritesheet";
    try {
      await renderer.setRenderMode(next);
      renderModeMeta.textContent = `方式: ${next}`;
      btnModeToggle.classList.toggle("is-active", next === "frames");
    } catch (err) {
      setStatus(`描画方式切替エラー: ${err.message}`, "err");
    }
  });

  // 透明度スライダー
  sliderTerrainAlpha.addEventListener("input", () => {
    const v = parseFloat(sliderTerrainAlpha.value);
    renderer.opacityOverride.terrain = v;
    valTerrainAlpha.textContent = v.toFixed(2);
  });

  sliderWeatherAlpha.addEventListener("input", () => {
    const v = parseFloat(sliderWeatherAlpha.value);
    renderer.opacityOverride.weather = v;
    valWeatherAlpha.textContent = v.toFixed(2);
  });

  // 背景テーマ切替
  bgBox.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentBg = btn.dataset.bg;
      bgMeta.textContent = currentBg;
      bgBox.querySelectorAll("button").forEach((b) => b.classList.toggle("is-active", b === btn));
    });
  });

  // 60FPS メインループ
  let lastTs = performance.now();
  function tick(now) {
    const dtSec = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;

    if (isPlaying) {
      elapsedVisualSec += dtSec;
      renderer.update(dtSec);
    }

    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    ctx.imageSmoothingEnabled = false;

    // 7層レイヤー順（奥 → 手前）
    drawBackgroundL1(ctx, currentBg);          // L1: 戦闘背景
    renderer.drawLayer(ctx, "terrain");        // L2: フィールドエフェクト
    drawShadowsL3(ctx);                        // L3: ポケモンの影
    drawPokemonL4(ctx, pokemonSprites, elapsedVisualSec); // L4: ポケモン
    renderer.drawLayer(ctx, "weather");        // L5: 天候エフェクト
    // L7: UIオーバーレイはHTML層で最前面表示

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

init();