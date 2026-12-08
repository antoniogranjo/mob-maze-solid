import './style.css';
import { CHARACTERS } from './characters';
import { GameScreen, HudSnapshot, MobMazeSolidGame } from './game';
import {
  addLeaderboardEntry,
  formatRecordTime,
  getLastPlayerName,
  getTop10,
  qualifiesForTop10
} from './leaderboard';
import { PHASES } from './phases';
import { buyShopItem, getShopState, SHOP_ITEMS } from './shop';
import { getTextures } from './textures';
import { TouchController, TouchModeSetting } from './touch';
import { CharacterId, DifficultyId, InputState, ShopItemId } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const radarCanvas = document.getElementById('radar-canvas') as HTMLCanvasElement;
const damageVignette = document.getElementById('damage-vignette') as HTMLDivElement;
const shieldVignette = document.getElementById('shield-vignette') as HTMLDivElement;

// Screens
const hudEl = document.getElementById('hud')!;
const menuEl = document.getElementById('screen-menu')!;
const briefingEl = document.getElementById('screen-briefing')!;
const pauseEl = document.getElementById('screen-pause')!;
const clearEl = document.getElementById('screen-clear')!;
const gameoverEl = document.getElementById('screen-gameover')!;
const victoryEl = document.getElementById('screen-victory')!;
const leaderboardEl = document.getElementById('screen-leaderboard')!;
const shopEl = document.getElementById('screen-shop')!;

// Menu elements
const characterCardsEl = document.getElementById('character-cards')!;
const phaseCardsEl = document.getElementById('phase-cards')!;
const btnStartPhase = document.getElementById('btn-start-phase') as HTMLButtonElement;
const btnOpenShop = document.getElementById('btn-open-shop') as HTMLButtonElement;
const menuWalletCountEl = document.getElementById('menu-wallet-count')!;
const btnOpenLeaderboard = document.getElementById('btn-open-leaderboard') as HTMLButtonElement;
const btnToggleMute = document.getElementById('btn-toggle-mute') as HTMLButtonElement;
const menuGamepadStatus = document.getElementById('menu-gamepad-status')!;
const menuGamepadText = document.getElementById('menu-gamepad-text')!;

// Shop modal elements
const shopWalletCountEl = document.getElementById('shop-wallet-count')!;
const shopItemsGridEl = document.getElementById('shop-items-grid')!;
const shopFeedbackEl = document.getElementById('shop-feedback')!;
const btnCloseShop = document.getElementById('btn-close-shop') as HTMLButtonElement;

// Leaderboard modal elements
const lbTabsEl = document.getElementById('lb-tabs')!;
const menuLbBodyEl = document.getElementById('menu-lb-body')!;
const btnCloseLeaderboard = document.getElementById('btn-close-leaderboard') as HTMLButtonElement;

// Briefing elements
const codecFreqEl = document.getElementById('codec-freq')!;
const codecFaceCanvas = document.getElementById('codec-face-canvas') as HTMLCanvasElement;
const codecCharNameEl = document.getElementById('codec-char-name')!;
const briefingTitleEl = document.getElementById('briefing-title')!;
const briefingLocEl = document.getElementById('briefing-location')!;
const briefingMsgEl = document.getElementById('briefing-msg')!;
const briefingMetaEl = document.getElementById('briefing-meta')!;
const btnBriefingBack = document.getElementById('btn-briefing-back') as HTMLButtonElement;
const btnBriefingGo = document.getElementById('btn-briefing-go') as HTMLButtonElement;

// Pause elements
const sensSlider = document.getElementById('sens-slider') as HTMLInputElement;
const sensVal = document.getElementById('sens-val')!;
const musicVolSlider = document.getElementById('music-vol-slider') as HTMLInputElement;
const musicVolVal = document.getElementById('music-vol-val')!;
const touchModeSelect = document.getElementById('touch-mode-select') as HTMLSelectElement;
const touchControlsEl = document.getElementById('touch-controls')!;
const btnResume = document.getElementById('btn-resume') as HTMLButtonElement;
const btnPauseRestart = document.getElementById('btn-pause-restart') as HTMLButtonElement;
const btnPauseMute = document.getElementById('btn-pause-mute') as HTMLButtonElement;
const btnPauseMenu = document.getElementById('btn-pause-menu') as HTMLButtonElement;

// Result elements
const clearTitleEl = document.getElementById('clear-title')!;
const clearStatsEl = document.getElementById('clear-stats')!;
const clearRecordEntryEl = document.getElementById('clear-record-entry')!;
const clearRecordForm = document.getElementById('clear-record-form') as HTMLFormElement;
const clearNameInput = document.getElementById('clear-name-input') as HTMLInputElement;
const clearRecordSavedEl = document.getElementById('clear-record-saved')!;
const clearLbTitleEl = document.getElementById('clear-lb-title')!;
const clearLbBodyEl = document.getElementById('clear-lb-body')!;
const btnNextPhase = document.getElementById('btn-next-phase') as HTMLButtonElement;
const btnClearMenu = document.getElementById('btn-clear-menu') as HTMLButtonElement;

const gameoverTitleEl = document.getElementById('gameover-title')!;
const gameoverSubEl = document.getElementById('gameover-sub')!;
const gameoverStatsEl = document.getElementById('gameover-stats')!;
const btnRetry = document.getElementById('btn-retry') as HTMLButtonElement;
const btnGameoverMenu = document.getElementById('btn-gameover-menu') as HTMLButtonElement;

const victoryTitleEl = document.getElementById('victory-title')!;
const victoryStatsEl = document.getElementById('victory-stats')!;
const victoryRecordEntryEl = document.getElementById('victory-record-entry')!;
const victoryRecordForm = document.getElementById('victory-record-form') as HTMLFormElement;
const victoryNameInput = document.getElementById('victory-name-input') as HTMLInputElement;
const victoryRecordSavedEl = document.getElementById('victory-record-saved')!;
const victoryLbTitleEl = document.getElementById('victory-lb-title')!;
const victoryLbBodyEl = document.getElementById('victory-lb-body')!;
const btnVictoryMenu = document.getElementById('btn-victory-menu') as HTMLButtonElement;

// HUD elements
const hudPhaseName = document.getElementById('hud-phase-name')!;
const hudLocation = document.getElementById('hud-location')!;
const hudHpFill = document.getElementById('hud-hp-fill')!;
const hudHpText = document.getElementById('hud-hp-text')!;
const hudWolfRow = document.getElementById('hud-wolf-row')!;
const hudWolfFill = document.getElementById('hud-wolf-fill')!;
const hudWolfText = document.getElementById('hud-wolf-text')!;
const hudPlates = document.getElementById('hud-plates')!;
const hudPlatePips = Array.from(document.querySelectorAll<HTMLSpanElement>('#hud-plate-pips span'));
const hudQubits = document.getElementById('hud-qubits')!;
const hudWalletPill = document.getElementById('hud-wallet-pill')!;
const hudGadgetsBar = document.getElementById('hud-gadgets-bar')!;
const hotbarGrenadeSlot = document.getElementById('hotbar-grenade-slot')!;
const hudGrenadeTimer = document.getElementById('hud-grenade-timer')!;
const hudKills = document.getElementById('hud-kills')!;
const hudScore = document.getElementById('hud-score')!;
const hudTime = document.getElementById('hud-time')!;
const hudStance = document.getElementById('hud-stance')!;
const radarHeader = document.getElementById('radar-header')!;
const hudAlertLabel = document.getElementById('hud-alert-label')!;
const hudGamepadPill = document.getElementById('hud-gamepad-pill')!;
const crosshairEl = document.getElementById('crosshair')!;
const hudToast = document.getElementById('hud-toast')!;
const hudAmmo = document.getElementById('hud-ammo')!;
const hudRations = document.getElementById('hud-rations')!;
const hudControlsBar = document.getElementById('hud-controls-bar')!;
const hotbarSlots = Array.from(document.querySelectorAll<HTMLDivElement>('.hotbar-slot'));

const LAST_CHAR_KEY = 'mob_maze_solid_last_char_v1';
const MUSIC_VOL_KEY = 'mob_maze_solid_music_vol_v1';
const TOUCH_MODE_KEY = 'mob_maze_solid_touch_mode_v1';
let selectedPhaseIdx = 0;
let touchMode: TouchModeSetting = 'auto';
try {
  const savedTm = localStorage.getItem(TOUCH_MODE_KEY);
  if (savedTm === 'auto' || savedTm === 'on' || savedTm === 'off') touchMode = savedTm;
} catch {
  // ignore
}
let selectedCharIdx = 0;
try {
  const savedChar = localStorage.getItem(LAST_CHAR_KEY);
  const foundIdx = CHARACTERS.findIndex((c) => c.id === savedChar);
  if (foundIdx >= 0) selectedCharIdx = foundIdx;
} catch {
  // ignore
}
let leaderboardModalOpen = false;
let shopModalOpen = false;
let leaderboardTabIdx = 0;
let lastScreen: GameScreen = 'menu';

// Pending Top 10 record state for Phase Clear / Victory
let pendingRecordSnap: HudSnapshot | null = null;
let recordSavedId: string | null = null;

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderLeaderboardTable(container: HTMLElement, phaseId: DifficultyId, highlightId: string | null = null) {
  const list = getTop10(phaseId);
  if (list.length === 0) {
    container.innerHTML = `<div class="lb-empty">Aún no hay tiempos registrados en esta fase. ¡Sé el primero en completar las 8 placas!</div>`;
    return;
  }

  const rows = list
    .map((entry, idx) => {
      const rank = idx + 1;
      const topClass = rank === 1 ? 'top1' : rank === 2 ? 'top2' : rank === 3 ? 'top3' : '';
      const hlClass = highlightId && entry.id === highlightId ? 'highlight' : '';
      return `
        <tr class="${topClass} ${hlClass}">
          <td class="rank">#${rank}</td>
          <td>${escapeHtml(entry.name)}</td>
          <td class="time-col">${formatRecordTime(entry.timeSec)}</td>
          <td>${entry.qubits}/${entry.qubitsTotal}</td>
          <td>${entry.kills}</td>
        </tr>
      `;
    })
    .join('');

  container.innerHTML = `
    <table class="lb-table">
      <thead>
        <tr>
          <th>POS</th>
          <th>JUGADOR</th>
          <th>TIEMPO</th>
          <th>QUBITS</th>
          <th>BAJAS</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function renderLeaderboardModal() {
  lbTabsEl.innerHTML = '';
  PHASES.forEach((p, idx) => {
    const btn = document.createElement('button');
    btn.className = `lb-tab ${idx === leaderboardTabIdx ? 'active' : ''}`;
    btn.textContent = p.name.replace(/^FASE \d · /, '');
    btn.addEventListener('click', () => {
      leaderboardTabIdx = idx;
      renderLeaderboardModal();
    });
    lbTabsEl.appendChild(btn);
  });
  renderLeaderboardTable(menuLbBodyEl, PHASES[leaderboardTabIdx].id);
}

function openLeaderboardModal(initialPhaseIdx = selectedPhaseIdx) {
  leaderboardTabIdx = initialPhaseIdx;
  leaderboardModalOpen = true;
  leaderboardEl.classList.remove('hidden');
  renderLeaderboardModal();
}

function closeLeaderboardModal() {
  leaderboardModalOpen = false;
  leaderboardEl.classList.add('hidden');
}

function renderShopModal(feedbackMsg = '') {
  const st = getShopState();
  shopWalletCountEl.textContent = String(st.wallet);
  menuWalletCountEl.textContent = String(st.wallet);

  if (feedbackMsg) {
    shopFeedbackEl.textContent = feedbackMsg;
    shopFeedbackEl.classList.remove('hidden');
  } else {
    shopFeedbackEl.classList.add('hidden');
  }

  shopItemsGridEl.innerHTML = '';
  for (const item of SHOP_ITEMS) {
    const owned = st.owned.includes(item.id);
    const canAfford = st.wallet >= item.price;
    const card = document.createElement('div');
    card.className = `shop-item-card ${owned ? 'owned' : ''}`;
    const durTag =
      item.durationSec === null
        ? '<span class="shop-item-dur perm">PERMANENTE</span>'
        : `<span class="shop-item-dur">${item.durationSec}s / MISIÓN · [${item.hotkey}]</span>`;

    card.innerHTML = `
      <div class="shop-item-top">
        <span class="shop-item-name">${item.icon} ${escapeHtml(item.name)}</span>
        ${durTag}
      </div>
      <div class="shop-item-desc">${escapeHtml(item.description)}</div>
      <div class="shop-item-foot">
        <span class="shop-price">🟣 ${item.price} QUBITS</span>
        <button class="shop-buy-btn ${owned ? 'owned-btn' : ''}" ${owned || !canAfford ? 'disabled' : ''}>
          ${owned ? '✓ COMPRADO' : canAfford ? 'COMPRAR' : 'FALTAN QUBITS'}
        </button>
      </div>
    `;

    const buyBtn = card.querySelector<HTMLButtonElement>('.shop-buy-btn')!;
    if (!owned && canAfford) {
      buyBtn.addEventListener('click', () => {
        game.sound.unlock();
        const res = buyShopItem(item.id);
        if (res.ok) {
          game.sound.playItemPickup();
          renderShopModal(`✓ ¡${item.name.toUpperCase()} COMPRADO!`);
        }
      });
    }
    shopItemsGridEl.appendChild(card);
  }
}

function openShopModal() {
  shopModalOpen = true;
  shopEl.classList.remove('hidden');
  renderShopModal();
}

function closeShopModal() {
  shopModalOpen = false;
  shopEl.classList.add('hidden');
}

function getFaceCanvasForCharacter(id: CharacterId): HTMLCanvasElement {
  const tex = getTextures();
  const map: Record<CharacterId, HTMLCanvasElement> = {
    snake: tex.snakeFace.image as HTMLCanvasElement,
    steve: tex.steveFace.image as HTMLCanvasElement,
    garrett: tex.garrettFace.image as HTMLCanvasElement,
    vegeta: tex.vegetaFace.image as HTMLCanvasElement,
    alex: tex.alexFace.image as HTMLCanvasElement,
    ninja: tex.ninjaFace.image as HTMLCanvasElement
  };
  return map[id];
}

function drawCharacterFace(target: HTMLCanvasElement, id: CharacterId) {
  const ctx = target.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(getFaceCanvasForCharacter(id), 0, 0, target.width, target.height);
}

function selectCharacter(idx: number) {
  selectedCharIdx = (idx + CHARACTERS.length) % CHARACTERS.length;
  const ch = CHARACTERS[selectedCharIdx];
  try {
    localStorage.setItem(LAST_CHAR_KEY, ch.id);
  } catch {
    // ignore
  }
  game.setCharacter(ch.id);
  renderCharacterCards();
}

function renderCharacterCards() {
  characterCardsEl.innerHTML = '';
  CHARACTERS.forEach((ch, idx) => {
    const btn = document.createElement('button');
    btn.className = `char-card ${idx === selectedCharIdx ? 'selected' : ''}`;
    if (idx === selectedCharIdx) {
      btn.style.borderColor = ch.accentColor;
    }

    const avatar = document.createElement('canvas');
    avatar.className = 'char-avatar';
    avatar.width = 32;
    avatar.height = 32;
    drawCharacterFace(avatar, ch.id);

    const textWrap = document.createElement('div');
    textWrap.className = 'char-card-text';
    textWrap.innerHTML = `
      <span class="char-card-name">${escapeHtml(ch.name)}</span>
      <span class="char-card-origin">${escapeHtml(ch.origin)}</span>
    `;

    btn.append(avatar, textWrap);
    btn.addEventListener('click', () => {
      game.sound.unlock();
      game.sound.playCodecBeep();
      selectCharacter(idx);
    });
    characterCardsEl.appendChild(btn);
  });
}

function renderPhaseCards() {
  phaseCardsEl.innerHTML = '';
  PHASES.forEach((p, idx) => {
    const totalEnemies = p.enemyCounts.zombie + p.enemyCounts.creeper + p.enemyCounts.skeleton;
    const enemyText =
      totalEnemies === 0
        ? '0 enemigos · Exploración'
        : `${p.enemyCounts.zombie}Z · ${p.enemyCounts.creeper}C · ${p.enemyCounts.skeleton}E`;
    const best = getTop10(p.id)[0];
    const bestText = best ? ` · 🏆 ${formatRecordTime(best.timeSec)} (${best.name})` : '';
    const btn = document.createElement('button');
    btn.className = `phase-card ${idx === selectedPhaseIdx ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="phase-card-title">${p.name}</div>
      <div class="phase-card-loc">${p.locationName}</div>
      <div class="phase-card-info">${p.plateCount} Placas · ${p.qubitCount} Qubits · ${enemyText}${escapeHtml(bestText)}</div>
    `;
    btn.addEventListener('click', () => {
      selectedPhaseIdx = idx;
      renderPhaseCards();
      game.selectPhaseAndBriefing(idx);
    });
    phaseCardsEl.appendChild(btn);
  });
}

function buildResultHtml(snap: HudSnapshot): string {
  return `
    <div>SECTOR: <strong>${snap.phase.name}</strong></div>
    <div>TIEMPO: <strong>${formatRecordTime(snap.elapsed)}</strong></div>
    <div>PLACAS: <strong>${snap.platesActivated} / ${snap.platesTotal}</strong></div>
    <div>QUBITS: <strong>${snap.qubitsCollected} / ${snap.qubitsTotal}</strong></div>
    <div>ENEMIGOS ABATIDOS: <strong>${snap.kills}</strong></div>
    <div>PUNTUACIÓN: <strong>${snap.score}</strong></div>
  `;
}

function setupFinishLeaderboard(screen: 'phase_clear' | 'victory', snap: HudSnapshot) {
  const isClear = screen === 'phase_clear';
  const entryWrap = isClear ? clearRecordEntryEl : victoryRecordEntryEl;
  const savedWrap = isClear ? clearRecordSavedEl : victoryRecordSavedEl;
  const nameInput = isClear ? clearNameInput : victoryNameInput;
  const lbTitle = isClear ? clearLbTitleEl : victoryLbTitleEl;
  const lbBody = isClear ? clearLbBodyEl : victoryLbBodyEl;

  recordSavedId = null;
  savedWrap.classList.add('hidden');
  lbTitle.textContent = `TOP 10 MEJORES TIEMPOS · ${snap.phase.name}`;

  if (qualifiesForTop10(snap.phase.id, snap.elapsed)) {
    pendingRecordSnap = snap;
    entryWrap.classList.remove('hidden');
    nameInput.value = getLastPlayerName();
    setTimeout(() => {
      nameInput.focus();
      nameInput.select();
    }, 50);
  } else {
    pendingRecordSnap = null;
    entryWrap.classList.add('hidden');
  }

  renderLeaderboardTable(lbBody, snap.phase.id, null);
}

function submitCurrentRecord(screen: 'phase_clear' | 'victory') {
  if (!pendingRecordSnap) return;
  const isClear = screen === 'phase_clear';
  const entryWrap = isClear ? clearRecordEntryEl : victoryRecordEntryEl;
  const savedWrap = isClear ? clearRecordSavedEl : victoryRecordSavedEl;
  const nameInput = isClear ? clearNameInput : victoryNameInput;
  const lbBody = isClear ? clearLbBodyEl : victoryLbBodyEl;

  const snap = pendingRecordSnap;
  const { entry, rank } = addLeaderboardEntry(snap.phase.id, {
    name: nameInput.value,
    timeSec: snap.elapsed,
    qubits: snap.qubitsCollected,
    qubitsTotal: snap.qubitsTotal,
    kills: snap.kills
  });

  pendingRecordSnap = null;
  recordSavedId = entry.id;
  nameInput.blur();
  entryWrap.classList.add('hidden');
  savedWrap.classList.remove('hidden');
  savedWrap.textContent = `🏆 ¡RÉCORD GUARDADO! ${entry.name} — PUESTO #${rank} (${formatRecordTime(entry.timeSec)})`;
  game.sound.playCodecBeep();

  renderLeaderboardTable(lbBody, snap.phase.id, recordSavedId);
  renderPhaseCards();
}

function updateHud(snap: HudSnapshot) {
  // Trigger one-time setup when entering completion screens
  if (snap.screen !== lastScreen) {
    if (snap.screen === 'phase_clear' || snap.screen === 'victory') {
      setupFinishLeaderboard(snap.screen, snap);
    } else {
      pendingRecordSnap = null;
      recordSavedId = null;
    }
    if (snap.screen === 'menu') {
      renderPhaseCards();
    } else {
      closeLeaderboardModal();
      closeShopModal();
    }
    if (snap.screen !== 'playing') {
      touchController.reset();
    }
    lastScreen = snap.screen;
  }

  // Show active screen
  hudEl.classList.toggle('hidden', snap.screen !== 'playing');
  menuEl.classList.toggle('hidden', snap.screen !== 'menu');
  briefingEl.classList.toggle('hidden', snap.screen !== 'briefing');
  pauseEl.classList.toggle('hidden', snap.screen !== 'paused');
  clearEl.classList.toggle('hidden', snap.screen !== 'phase_clear');
  gameoverEl.classList.toggle('hidden', snap.screen !== 'gameover');
  victoryEl.classList.toggle('hidden', snap.screen !== 'victory');

  // Wallet badge on main menu
  menuWalletCountEl.textContent = String(snap.walletQubits);

  // Audio button labels
  btnToggleMute.textContent = snap.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
  btnPauseMute.textContent = snap.muted ? 'ACTIVAR AUDIO' : 'SILENCIAR AUDIO';
  sensSlider.value = String(snap.sensitivity.toFixed(1));
  sensVal.textContent = `${snap.sensitivity.toFixed(1)}x`;

  // Gamepad / Touch status
  const showTouchControls =
    snap.screen === 'playing' &&
    (touchMode === 'on' || (touchMode === 'auto' && game.input.isTouchDevice && !snap.gamepadConnected));

  touchController.updateVisualState({
    visible: showTouchControls,
    forceVisible: touchMode === 'on',
    hasSocom: snap.hasSocom,
    activeSlot: snap.activeSlot,
    rations: snap.rations,
    crouching: snap.crouching
  });

  if (snap.gamepadConnected) {
    menuGamepadStatus.classList.add('connected');
    menuGamepadText.textContent = `MANDO XBOX CONECTADO: ${snap.gamepadName.slice(0, 38)}`;
    hudGamepadPill.classList.add('connected');
    hudGamepadPill.textContent = '🎮 MANDO XBOX ACTIVO';
    hudControlsBar.textContent =
      'LB/RB Arma · RT Atacar/Disparar · LT Mira/Bloquear · A Saltar · B/RS Sigilo · LS Correr · X Recargar · Y Ración · D-Pad ↑ Cámara · ☰ Pausa';
  } else if (showTouchControls) {
    menuGamepadStatus.classList.remove('connected');
    menuGamepadText.textContent = 'Controles táctiles activos (iPad / Tablet) · También admite mando Xbox Bluetooth';
    hudGamepadPill.classList.add('connected');
    hudGamepadPill.textContent = '📱 MODO TÁCTIL (IPAD/TABLET)';
    hudControlsBar.textContent = '';
  } else {
    menuGamepadStatus.classList.remove('connected');
    menuGamepadText.textContent = 'Conecta mando Xbox (USB/Bluetooth) o juega con Táctil / Teclado + Ratón';
    hudGamepadPill.classList.remove('connected');
    hudGamepadPill.textContent = 'TECLADO + RATÓN (Clic para capturar)';
    hudControlsBar.textContent =
      'WASD Mover · Ratón Mirar · Clic Izq Atacar · Clic Der Mira/Bloquear · 1-4 Arma · Espacio Saltar · Shift Sigilo · R Recargar · E Ración · F5 Cámara · Esc Pausa';
  }

  // Briefing details
  if (snap.screen === 'briefing') {
    const p = snap.phase;
    codecFreqEl.textContent = p.codecCallsign;
    drawCharacterFace(codecFaceCanvas, snap.character.id);
    codecCharNameEl.textContent = snap.character.shortName;
    briefingTitleEl.textContent = p.name;
    briefingLocEl.textContent = p.locationName;
    briefingMsgEl.textContent = p.codecMessage;
    const totalMobs = p.enemyCounts.zombie + p.enemyCounts.creeper + p.enemyCounts.skeleton;
    const best = getTop10(p.id)[0];
    briefingMetaEl.innerHTML = `
      <span>PERSONAJE: ${escapeHtml(snap.character.name.toUpperCase())}</span>
      <span>OBJETIVO: ${p.plateCount} PLACAS</span>
      <span>QUBITS: ${p.qubitCount}</span>
      <span>LABERINTO: ${p.mazeCols}×${p.mazeRows}</span>
      <span>ZOMBIES: ${p.enemyCounts.zombie}</span>
      <span>CREEPERS: ${p.enemyCounts.creeper}</span>
      <span>ESQUELETOS: ${p.enemyCounts.skeleton}</span>
      <span>ARMAS: ESPADA + SOCOM</span>
      ${best ? `<span>RÉCORD #1: ${formatRecordTime(best.timeSec)} (${escapeHtml(best.name)})</span>` : ''}
      ${totalMobs === 0 ? '<span>MODO PACÍFICO</span>' : ''}
    `;
  }

  if (snap.screen === 'phase_clear') {
    clearTitleEl.textContent = `${snap.phase.name} COMPLETADA`;
    clearStatsEl.innerHTML = buildResultHtml(snap);
  } else if (snap.screen === 'gameover') {
    const tag = snap.character.shortName;
    if (snap.deathCause === 'lava') {
      gameoverTitleEl.textContent = '🔥 ¡HAS CAÍDO EN LA LAVA!';
      gameoverSubEl.textContent =
        'Recuerda: las trampas siempre están en el mismo sitio en cada fase. ¡Sáltalas o usa el Detector de Trampas!';
    } else {
      gameoverTitleEl.textContent = `¿${tag}? ¡${tag}! ¡${tag}!!`;
      gameoverSubEl.textContent = 'Has caído en los pasillos de Shadow Moses.';
    }
    gameoverStatsEl.innerHTML = buildResultHtml(snap);
  } else if (snap.screen === 'victory') {
    victoryTitleEl.textContent = `¡ERES UNA LEYENDA, ${snap.character.name.toUpperCase()}!`;
    victoryStatsEl.innerHTML = buildResultHtml(snap);
  }

  shieldVignette.classList.toggle('active', snap.screen === 'playing' && snap.shielded);

  if (snap.screen !== 'playing') return;

  // Live Playing HUD
  hudPhaseName.textContent = `${snap.phase.name} · ${snap.character.shortName}`;
  hudLocation.textContent = snap.phase.locationName;
  hudHpFill.style.width = `${Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100))}%`;
  hudHpFill.classList.toggle('low', snap.hp <= 30);
  hudHpText.textContent = `${snap.hp}`;

  // Wolf Pet HP Bar directly underneath Player LIFE bar when Wolf is owned!
  hudWolfRow.classList.toggle('hidden', !snap.hasWolf);
  if (snap.hasWolf) {
    const wPct = Math.max(0, Math.min(100, (snap.wolfHp / snap.wolfMaxHp) * 100));
    hudWolfFill.style.width = `${wPct}%`;
    hudWolfFill.classList.toggle('low', snap.wolfHp <= 30);
    hudWolfText.textContent = snap.wolfAlive ? `${snap.wolfHp}` : 'KO';
  }

  hudPlates.textContent = `${snap.platesActivated} / ${snap.platesTotal}`;
  hudPlatePips.forEach((pip, idx) => {
    pip.classList.toggle('on', idx < snap.platesActivated);
  });
  hudQubits.textContent = `${snap.qubitsCollected} / ${snap.qubitsTotal}`;
  hudWalletPill.textContent = `CARTERA: ${snap.walletQubits}`;

  // Render Owned 13-Second Shop Gadgets Bar (clickable / tappable on tablet & keyboard 5-0 / Xbox D-Pad!)
  const ownedGadgets = snap.gadgets.filter((g) => g.owned);
  hudGadgetsBar.classList.toggle('hidden', ownedGadgets.length === 0);
  if (ownedGadgets.length > 0) {
    const sig = ownedGadgets
      .map((g) => `${g.id}:${g.used ? 1 : 0}:${g.remaining.toFixed(1)}:${g.selected ? 1 : 0}`)
      .join('|');
    if (hudGadgetsBar.dataset.sig !== sig) {
      hudGadgetsBar.dataset.sig = sig;
      hudGadgetsBar.innerHTML = '';
      for (const g of ownedGadgets) {
        const meta = SHOP_ITEMS.find((i) => i.id === g.id)!;
        const btn = document.createElement('button');
        btn.type = 'button';
        const isActive = g.remaining > 0;
        const isSpent = g.used && !isActive;
        btn.className = `gadget-chip ${isActive ? 'active' : isSpent ? 'used' : ''} ${
          g.selected && !isSpent ? 'selected' : ''
        }`;
        const rightText = isActive
          ? `<span class="gadget-timer">${g.remaining.toFixed(1)}s</span>`
          : isSpent
          ? '<span class="slot-key">USADO</span>'
          : `<span class="gadget-key">${meta.hotkey}</span>`;
        btn.innerHTML = `<span>${meta.icon}</span><span>${meta.shortName}</span>${rightText}`;
        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          game.sound.unlock();
          game.activateGadget(g.id as ShopItemId);
        });
        hudGadgetsBar.appendChild(btn);
      }
    }
  }

  const grenadeState = snap.gadgets.find((g) => g.id === 'grenades');
  const grenadesActive = Boolean(grenadeState && grenadeState.remaining > 0);
  hotbarGrenadeSlot.classList.toggle('hidden', !grenadesActive);
  if (grenadesActive && grenadeState) {
    hudGrenadeTimer.textContent = `${grenadeState.remaining.toFixed(1)}s`;
  }

  hudKills.textContent = String(snap.kills);
  hudScore.textContent = String(snap.score);
  hudTime.textContent = formatTime(snap.elapsed);
  hudStance.textContent = snap.shielded
    ? '🛡️ ESCUDO'
    : snap.invisible
    ? 'INVISIBLE'
    : snap.superSpeed
    ? 'TURBO'
    : snap.crouching
    ? 'SIGILO'
    : snap.sprinting
    ? 'CORRIENDO'
    : snap.cameraMode === 'third'
    ? '3ª PERSONA'
    : '1ª PERSONA';

  radarHeader.className = `radar-header ${snap.alertState.toLowerCase()}`;
  hudAlertLabel.textContent = snap.alertState;

  crosshairEl.classList.toggle('laser', snap.activeSlot === 'socom' && snap.hasSocom);

  if (snap.toastText) {
    hudToast.classList.remove('hidden');
    hudToast.textContent = snap.toastText;
    hudToast.style.borderColor = snap.toastColor;
    hudToast.style.color = snap.toastColor;
  } else {
    hudToast.classList.add('hidden');
  }

  // Hotbar
  hudAmmo.textContent = snap.hasSocom
    ? snap.reloading
      ? 'REC...'
      : `${snap.socomMag}/${snap.socomReserve}`
    : '--/--';
  hudRations.textContent = `x${snap.rations}`;

  hotbarSlots.forEach((slotEl) => {
    const id = slotEl.dataset.slot;
    const unlocked =
      id === 'hands' ||
      (id === 'sword' && snap.hasSword) ||
      (id === 'socom' && snap.hasSocom) ||
      (id === 'ration' && snap.rations > 0) ||
      (id === 'grenade' && grenadesActive);
    slotEl.classList.toggle('locked', !unlocked);
    slotEl.classList.toggle('active', id === snap.activeSlot);
  });
}

// Xbox Controller & Keyboard Navigation across all menus
function handleMenuNav(inp: InputState) {
  const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
  const typingInInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA';

  if (shopModalOpen) {
    if (inp.menuBack) closeShopModal();
    return;
  }

  if (leaderboardModalOpen) {
    if (inp.menuRight || inp.slotNextPressed) {
      leaderboardTabIdx = (leaderboardTabIdx + 1) % PHASES.length;
      renderLeaderboardModal();
    } else if (inp.menuLeft || inp.slotPrevPressed) {
      leaderboardTabIdx = (leaderboardTabIdx - 1 + PHASES.length) % PHASES.length;
      renderLeaderboardModal();
    } else if (inp.menuBack || inp.menuConfirm) {
      closeLeaderboardModal();
    }
    return;
  }

  const screen = game.getScreen();
  if (screen === 'menu') {
    if (inp.slotPrevPressed) {
      selectCharacter(selectedCharIdx - 1);
    } else if (inp.slotNextPressed) {
      selectCharacter(selectedCharIdx + 1);
    }
    let changed = false;
    if (inp.menuRight || inp.menuDown) {
      selectedPhaseIdx = (selectedPhaseIdx + 1) % PHASES.length;
      changed = true;
    } else if (inp.menuLeft || inp.menuUp) {
      selectedPhaseIdx = (selectedPhaseIdx - 1 + PHASES.length) % PHASES.length;
      changed = true;
    }
    if (changed) renderPhaseCards();
    if (inp.menuConfirm) {
      game.selectPhaseAndBriefing(selectedPhaseIdx);
    }
  } else if (screen === 'briefing') {
    if (inp.menuConfirm) game.startMission();
    else if (inp.menuBack) game.returnToMenu();
  } else if (screen === 'paused') {
    if (inp.menuConfirm || inp.pausePressed) game.resumeGame();
    else if (inp.menuBack) game.returnToMenu();
  } else if (screen === 'phase_clear') {
    if (pendingRecordSnap) {
      // Xbox A button saves record directly (keyboard typing/Enter is handled natively by the form)
      if (inp.menuConfirm) {
        submitCurrentRecord('phase_clear');
      }
      return;
    }
    if (inp.menuConfirm) game.nextPhase();
    else if (inp.menuBack) game.returnToMenu();
  } else if (screen === 'gameover') {
    if (inp.menuConfirm) game.restartCurrentPhase();
    else if (inp.menuBack) game.returnToMenu();
  } else if (screen === 'victory') {
    if (pendingRecordSnap) {
      if (inp.menuConfirm) {
        submitCurrentRecord('victory');
      }
      return;
    }
    if (inp.menuConfirm || inp.menuBack) game.returnToMenu();
  }
}

const game = new MobMazeSolidGame(canvas, radarCanvas, {
  onHudUpdate: updateHud,
  onMenuNav: handleMenuNav,
  onDamageFlash: (alpha) => {
    damageVignette.style.opacity = String(alpha.toFixed(2));
  }
});

// Multi-touch controller for iPad & Android tablets
const touchController = new TouchController(touchControlsEl, game.input, () => {
  game.sound.unlock();
});

// Auto-detect touch interaction even on hybrid touchscreen devices
window.addEventListener(
  'touchstart',
  () => {
    game.input.isTouchDevice = true;
    game.sound.unlock();
  },
  { passive: true }
);

// Make the 4 Minecraft/MGS hotbar slots directly tappable on iPad/tablets!
hotbarSlots.forEach((slotEl, idx) => {
  slotEl.addEventListener(
    'pointerdown',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      game.sound.unlock();
      game.input.queueDirectSlot(idx);
    },
    { passive: false }
  );
});

touchModeSelect.value = touchMode;
touchModeSelect.addEventListener('change', () => {
  touchMode = touchModeSelect.value as TouchModeSetting;
  try {
    localStorage.setItem(TOUCH_MODE_KEY, touchMode);
  } catch {
    // ignore
  }
});

// Unlock title screen audio on first user interaction (browser autoplay policy)
const unlockTitleAudio = () => {
  game.sound.unlock();
  window.removeEventListener('pointerdown', unlockTitleAudio);
  window.removeEventListener('keydown', unlockTitleAudio);
};
window.addEventListener('pointerdown', unlockTitleAudio);
window.addEventListener('keydown', unlockTitleAudio);

// Click canvas during gameplay to lock mouse if playing on keyboard+mouse
canvas.addEventListener('click', () => {
  if (game.getScreen() === 'playing') {
    game.sound.unlock();
    game.input.requestPointerLock();
  }
});

// Wire UI buttons & record forms
function initMusicVolume() {
  const savedVolRaw = parseFloat(localStorage.getItem(MUSIC_VOL_KEY) || '0.5');
  const savedVol = Number.isFinite(savedVolRaw) ? Math.max(0, Math.min(1, savedVolRaw)) : 0.5;
  musicVolSlider.value = String(savedVol);
  musicVolVal.textContent = `${Math.round(savedVol * 100)}%`;
  game.sound.setMusicVolume(savedVol);

  musicVolSlider.addEventListener('input', () => {
    game.sound.unlock();
    const vol = parseFloat(musicVolSlider.value);
    game.sound.setMusicVolume(vol);
    musicVolVal.textContent = `${Math.round(vol * 100)}%`;
    try {
      localStorage.setItem(MUSIC_VOL_KEY, String(vol));
    } catch {
      // ignore
    }
  });
}

initMusicVolume();

btnStartPhase.addEventListener('click', () => game.selectPhaseAndBriefing(selectedPhaseIdx));
btnOpenShop.addEventListener('click', () => openShopModal());
btnCloseShop.addEventListener('click', () => closeShopModal());
btnOpenLeaderboard.addEventListener('click', () => openLeaderboardModal(selectedPhaseIdx));
btnCloseLeaderboard.addEventListener('click', () => closeLeaderboardModal());
btnToggleMute.addEventListener('click', () => game.toggleMute());

btnBriefingBack.addEventListener('click', () => game.returnToMenu());
btnBriefingGo.addEventListener('click', () => game.startMission());

btnResume.addEventListener('click', () => game.resumeGame());
btnPauseRestart.addEventListener('click', () => game.restartCurrentPhase());
btnPauseMute.addEventListener('click', () => game.toggleMute());
btnPauseMenu.addEventListener('click', () => game.returnToMenu());
sensSlider.addEventListener('input', () => game.setSensitivity(parseFloat(sensSlider.value)));

clearRecordForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitCurrentRecord('phase_clear');
});
victoryRecordForm.addEventListener('submit', (e) => {
  e.preventDefault();
  submitCurrentRecord('victory');
});

btnNextPhase.addEventListener('click', () => {
  if (pendingRecordSnap) submitCurrentRecord('phase_clear');
  game.nextPhase();
});
btnClearMenu.addEventListener('click', () => game.returnToMenu());

btnRetry.addEventListener('click', () => game.restartCurrentPhase());
btnGameoverMenu.addEventListener('click', () => game.returnToMenu());
btnVictoryMenu.addEventListener('click', () => {
  if (pendingRecordSnap) submitCurrentRecord('victory');
  game.returnToMenu();
});

game.setCharacter(CHARACTERS[selectedCharIdx].id);
renderCharacterCards();
renderPhaseCards();
game.start();
