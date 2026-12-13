// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A dusk
// lake: orange-purple sky, a low sun that sinks as the day runs out, water with swimming fish,
// a wooden pier, the angler, the rod and line, the bobber, the hooked fish at the end of the
// line, the day's catch log and the little shop. Canvas text for the HUD and the panels.
import { DAY_SECONDS, FIELD, FONT, PALETTE, SHOP, SPECIES, TARGET_VALUE, formatRp } from './config.js';
import { PHASE_BITE, PHASE_HOOKED } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The shop button in the HUD and the shop panel's clickable rows (logical coordinates). */
export const SHOP_BUTTON = { x: 1162, y: 10, width: 98, height: 34 };
export const SHOP_PANEL = { x: 340, y: 120, width: 600, height: 470 };
export const SHOP_CLOSE = { x: 896, y: 132, width: 32, height: 32 };
export const SHOP_ROWS = [
  { x: 364, y: 246, width: 552, height: 82 },
  { x: 364, y: 340, width: 552, height: 82 },
  { x: 364, y: 434, width: 552, height: 82 },
];

const LOG_PANEL = { x: 984, y: 64, width: 272, height: 330 };
const PANEL = { width: 640, top: 140, line: 32, bottom: 76 };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const timeLabel = cachedLabel('Hari 1 · ');
  const valueLabel = cachedLabel('Nilai ');
  const catchLabel = cachedLabel('Tangkapan ');
  const coinLabel = cachedLabel('Koin ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = size + '/' + (weight || 400);
    if (!fonts.has(key)) fonts.set(key, (weight || 400) + ' ' + size + 'px ' + FONT);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function textOutline(value, x, y, size, color, align, weight) {
    const key = size + '/' + (weight || 400);
    if (!fonts.has(key)) fonts.set(key, (weight || 400) + ' ' + size + 'px ' + FONT);
    context.font = fonts.get(key);
    context.textAlign = align || 'left';
    context.lineWidth = 5;
    context.strokeStyle = 'rgba(10, 8, 24, 0.85)';
    context.strokeText(value, x, y);
    context.fillStyle = color;
    context.fillText(value, x, y);
  }

  function drawFish(x, y, size, color, belly, dir, wiggle, leaping) {
    context.save();
    context.translate(x, y);
    context.scale(dir, 1);
    if (leaping) context.rotate(Math.sin(wiggle) * 0.35);
    const w = size;
    const h = size * 0.52;
    // Tail, wagging with the swim.
    const wag = Math.sin(wiggle) * size * 0.16;
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(-w * 0.42, 0);
    context.lineTo(-w * 0.78, -h * 0.55 + wag);
    context.lineTo(-w * 0.78, h * 0.55 + wag);
    context.closePath();
    context.fill();
    // Body.
    context.beginPath();
    context.ellipse(0, 0, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    context.fill();
    // Belly.
    context.fillStyle = belly;
    context.beginPath();
    context.ellipse(w * 0.05, h * 0.22, w * 0.34, h * 0.26, 0, 0, Math.PI * 2);
    context.fill();
    // Dorsal fin.
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(-w * 0.1, -h * 0.42);
    context.lineTo(w * 0.14, -h * 0.78);
    context.lineTo(w * 0.3, -h * 0.42);
    context.closePath();
    context.fill();
    // Eye.
    context.fillStyle = '#101018';
    context.beginPath();
    context.arc(w * 0.28, -h * 0.12, Math.max(2, size * 0.06), 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawSky(state) {
    const progress = 1 - state.timeLeft / DAY_SECONDS;
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.waterY);
    gradient.addColorStop(0, PALETTE.skyTop);
    gradient.addColorStop(0.55, PALETTE.skyMid);
    gradient.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.waterY);
    // The sun sinks toward the horizon as the day runs out.
    const sunX = 1060 - progress * 260;
    const sunY = 92 + progress * 130;
    context.fillStyle = 'rgba(255, 179, 71, 0.18)';
    context.beginPath();
    context.arc(sunX, sunY, 66, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 179, 71, 0.35)';
    context.beginPath();
    context.arc(sunX, sunY, 46, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.sunCore;
    context.beginPath();
    context.arc(sunX, sunY, 30, 0, Math.PI * 2);
    context.fill();
    // Slow clouds.
    context.fillStyle = 'rgba(244, 241, 222, 0.16)';
    for (let index = 0; index < 4; index += 1) {
      const cx = ((index * 340 + 120 + state.elapsed * (3 + index)) % 1400) - 60;
      const cy = 52 + index * 42;
      context.beginPath();
      context.ellipse(cx, cy, 74, 16, 0, 0, Math.PI * 2);
      context.ellipse(cx + 44, cy + 6, 52, 13, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Far hill and tree line.
    context.fillStyle = PALETTE.hill;
    context.beginPath();
    context.moveTo(0, FIELD.waterY);
    context.quadraticCurveTo(300, 218, 640, 268);
    context.quadraticCurveTo(980, 232, FIELD.width, 276);
    context.lineTo(FIELD.width, FIELD.waterY);
    context.closePath();
    context.fill();
  }

  function drawWater(state) {
    const gradient = context.createLinearGradient(0, FIELD.waterY, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.waterTop);
    gradient.addColorStop(1, PALETTE.waterDeep);
    context.fillStyle = gradient;
    context.fillRect(0, FIELD.waterY, FIELD.width, FIELD.height - FIELD.waterY);
    // Sun glitter on the surface.
    const progress = 1 - state.timeLeft / DAY_SECONDS;
    const sunX = 1060 - progress * 260;
    context.fillStyle = 'rgba(255, 233, 168, 0.20)';
    for (let index = 0; index < 7; index += 1) {
      const y = FIELD.waterY + 14 + index * 16;
      const w = 120 - index * 10 + Math.sin(state.elapsed * 2 + index) * 14;
      context.fillRect(sunX - w / 2, y, w, 3);
    }
    // Light rays slanting down.
    context.fillStyle = 'rgba(244, 241, 222, 0.05)';
    for (let index = 0; index < 5; index += 1) {
      const x = 180 + index * 230 + Math.sin(state.elapsed * 0.4 + index) * 12;
      context.beginPath();
      context.moveTo(x, FIELD.waterY);
      context.lineTo(x + 46, FIELD.waterY);
      context.lineTo(x + 120, FIELD.height);
      context.lineTo(x + 20, FIELD.height);
      context.closePath();
      context.fill();
    }
    // Rocks and weeds on the lake bed.
    context.fillStyle = '#1d3a52';
    context.beginPath();
    context.ellipse(220, 700, 90, 26, 0, 0, Math.PI * 2);
    context.ellipse(980, 706, 120, 24, 0, 0, Math.PI * 2);
    context.ellipse(620, 712, 80, 20, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#2f7d5b';
    context.lineWidth = 5;
    context.lineCap = 'round';
    for (let index = 0; index < 6; index += 1) {
      const x = 140 + index * 210;
      const sway = Math.sin(state.elapsed * 1.2 + index * 1.7) * 10;
      context.beginPath();
      context.moveTo(x, FIELD.height);
      context.quadraticCurveTo(x + sway, FIELD.height - 44, x + sway * 1.6, FIELD.height - 78);
      context.stroke();
    }
    // The fish swimming below.
    for (let index = 0; index < state.ambient.length; index += 1) {
      const fish = state.ambient[index];
      const species = SPECIES[fish.species];
      context.globalAlpha = 0.85;
      drawFish(fish.x, fish.y, fish.size, species.color, species.belly, fish.vx > 0 ? 1 : -1, fish.wiggle, false);
      context.globalAlpha = 1;
    }
    // The surface line, rippling.
    context.strokeStyle = 'rgba(244, 241, 222, 0.55)';
    context.lineWidth = 2;
    context.beginPath();
    for (let x = 0; x <= FIELD.width; x += 16) {
      const y = FIELD.waterY + Math.sin(x * 0.02 + state.elapsed * 2.2) * 2;
      if (x === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.stroke();
  }

  function drawPier(state) {
    context.fillStyle = PALETTE.pierDark;
    for (let x = 40; x < FIELD.width; x += 160) {
      context.fillRect(x, FIELD.pierY, 10, FIELD.height - FIELD.pierY);
    }
    context.fillStyle = PALETTE.pier;
    context.fillRect(0, FIELD.pierY, FIELD.width, 18);
    context.fillStyle = 'rgba(0, 0, 0, 0.25)';
    for (let x = 0; x < FIELD.width; x += 64) {
      context.fillRect(x, FIELD.pierY, 2, 18);
    }
    context.fillStyle = 'rgba(255, 233, 168, 0.25)';
    context.fillRect(0, FIELD.pierY, FIELD.width, 3);
    // The bucket at the pier's left end, holding the day's catch.
    const bx = 92;
    context.fillStyle = '#5b3a1e';
    context.beginPath();
    context.moveTo(bx - 24, FIELD.pierY - 34);
    context.lineTo(bx + 24, FIELD.pierY - 34);
    context.lineTo(bx + 18, FIELD.pierY);
    context.lineTo(bx - 18, FIELD.pierY);
    context.closePath();
    context.fill();
    context.fillStyle = '#2a6a8f';
    context.fillRect(bx - 22, FIELD.pierY - 32, 44, 8);
    context.strokeStyle = '#f2c94c';
    context.lineWidth = 3;
    for (let index = 0; index < Math.min(state.caughtCount, 5); index += 1) {
      const tx = bx - 16 + index * 8;
      context.beginPath();
      context.moveTo(tx, FIELD.pierY - 32);
      context.lineTo(tx + 4, FIELD.pierY - 46);
      context.lineTo(tx + 8, FIELD.pierY - 32);
      context.closePath();
      context.stroke();
    }
    text('Ember: ' + state.caughtCount, bx - 34, FIELD.pierY + 22, 15, PALETTE.muted, 'left');
  }

  function drawAnglerAndLine(state) {
    const ax = state.anglerX;
    const feetY = FIELD.pierY;
    const castDir = state.castX >= ax ? 1 : -1;
    // Legs.
    context.fillStyle = '#3d405b';
    context.fillRect(ax - 10, feetY - 28, 8, 28);
    context.fillRect(ax + 2, feetY - 28, 8, 28);
    // Body.
    context.fillStyle = PALETTE.anglerShirt;
    context.beginPath();
    context.ellipse(ax, feetY - 46, 15, 20, 0, 0, Math.PI * 2);
    context.fill();
    // Head and straw hat.
    context.fillStyle = PALETTE.anglerSkin;
    context.beginPath();
    context.arc(ax, feetY - 72, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.anglerHat;
    context.beginPath();
    context.ellipse(ax, feetY - 80, 19, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ax, feetY - 81, 9, Math.PI, 0);
    context.fill();
    // Arms reaching for the rod.
    const handX = ax + castDir * 14;
    const handY = feetY - 58;
    context.strokeStyle = PALETTE.anglerShirt;
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(ax, feetY - 56);
    context.lineTo(handX, handY);
    context.stroke();
    // Rod.
    const tipX = handX + castDir * 96;
    const tipY = handY - 74;
    context.strokeStyle = '#6b4226';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(handX - castDir * 18, handY + 12);
    context.lineTo(tipX, tipY);
    context.stroke();
    // The line, from the rod tip to the bobber.
    const bobber = state.bobber;
    if (state.phase !== 'idle') {
      const midX = (tipX + bobber.x) / 2;
      const sag = state.phase === PHASE_HOOKED ? -4 : 16;
      const midY = Math.max(tipY, (tipY + bobber.y) / 2 + sag);
      context.strokeStyle = PALETTE.line;
      context.lineWidth = state.phase === PHASE_HOOKED ? 2.5 : 1.5;
      context.beginPath();
      context.moveTo(tipX, tipY);
      context.quadraticCurveTo(midX, midY, bobber.x, bobber.y);
      context.stroke();
      // The bobber, dipping when a fish bites.
      context.fillStyle = '#f4f1de';
      context.beginPath();
      context.arc(bobber.x, bobber.y, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.bobber;
      context.beginPath();
      context.arc(bobber.x, bobber.y, 8, Math.PI, 0);
      context.fill();
      context.strokeStyle = 'rgba(244, 241, 222, 0.5)';
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(bobber.x, FIELD.waterY + 2, 18 + Math.sin(state.elapsed * 3) * 3, 4, 0, 0, Math.PI * 2);
      context.stroke();
      // The fish on the end of the line, leaping and flopping.
      if (state.phase === PHASE_HOOKED) {
        const species = SPECIES[state.hook.species];
        const leapY = bobber.y - 14 - Math.abs(Math.sin(state.elapsed * 9)) * 10;
        drawFish(bobber.x, leapY, species.size * 1.25, species.color, species.belly, castDir, state.elapsed * 9, true);
      }
      // Splash rings where a fish was just caught or lost.
      if (state.splash > 0) {
        const alpha = state.splash;
        context.strokeStyle = 'rgba(244, 241, 222,' + alpha.toFixed(2) + ')';
        context.lineWidth = 3;
        context.beginPath();
        context.ellipse(state.splashX, FIELD.waterY + 4, 26 + (1 - alpha) * 44, 7 + (1 - alpha) * 10, 0, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawHud(state) {
    context.fillStyle = 'rgba(10, 12, 26, 0.55)';
    context.fillRect(0, 0, FIELD.width, 52);
    context.textBaseline = 'middle';
    const left = Math.max(0, Math.ceil(state.timeLeft));
    const clock = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    text(timeLabel(clock), 20, 27, 24, PALETTE.text, 'left', 700);
    text(valueLabel(formatRp(state.dayValue)), FIELD.width / 2, 27, 24, PALETTE.text, 'center', 700);
    const right = catchLabel(state.caughtCount) + '  ·  ' + coinLabel(formatRp(state.coins));
    text(right, SHOP_BUTTON.x - 16, 27, 22, PALETTE.text, 'right');
    // Shop button.
    context.fillStyle = '#2a9d8f';
    context.fillRect(SHOP_BUTTON.x, SHOP_BUTTON.y, SHOP_BUTTON.width, SHOP_BUTTON.height);
    text('Toko [B]', SHOP_BUTTON.x + SHOP_BUTTON.width / 2, SHOP_BUTTON.y + 18, 18, '#ffffff', 'center', 700);
    context.textBaseline = 'alphabetic';
  }

  function drawLog(state) {
    const panel = LOG_PANEL;
    context.fillStyle = PALETTE.panel;
    context.fillRect(panel.x, panel.y, panel.width, panel.height);
    context.textBaseline = 'alphabetic';
    text('LOG HARIAN', panel.x + 16, panel.y + 30, 20, PALETTE.gold, 'left', 700);
    const entries = state.log.slice(-6);
    if (entries.length === 0) {
      text('Belum ada tangkapan.', panel.x + 16, panel.y + 66, 17, PALETTE.muted, 'left');
      text('Lempar kailmu ke danau!', panel.x + 16, panel.y + 90, 17, PALETTE.muted, 'left');
    } else {
      for (let index = 0; index < entries.length; index += 1) {
        const entry = entries[index];
        const y = panel.y + 62 + index * 24;
        text(entry.clock, panel.x + 14, y, 16, PALETTE.muted, 'left');
        text(entry.name, panel.x + 62, y, 15, PALETTE.text, 'left');
        text(formatRp(entry.value), panel.x + panel.width - 14, y, 16, PALETTE.gold, 'right');
      }
    }
    const footerY = panel.y + panel.height - 64;
    context.fillStyle = 'rgba(244, 241, 222, 0.25)';
    context.fillRect(panel.x + 16, footerY - 14, panel.width - 32, 1);
    text('Nilai hari ini', panel.x + 16, footerY + 12, 17, PALETTE.muted, 'left');
    text(formatRp(state.dayValue), panel.x + panel.width - 16, footerY + 12, 20, PALETTE.gold, 'right', 700);
    // Progress toward the target.
    const barY = footerY + 26;
    context.fillStyle = '#2a3040';
    context.fillRect(panel.x + 16, barY, panel.width - 32, 10);
    context.fillStyle = state.dayValue >= TARGET_VALUE ? PALETTE.ok : PALETTE.gold;
    context.fillRect(panel.x + 16, barY, (panel.width - 32) * Math.min(1, state.dayValue / TARGET_VALUE), 10);
  }

  function drawTension(state) {
    if (state.phase !== PHASE_HOOKED) return;
    const hook = state.hook;
    const species = SPECIES[hook.species];
    const x = 440;
    const y = 64;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, 400, 52);
    context.textBaseline = 'alphabetic';
    text(species.name + '  ·  Jarak ' + Math.max(0, Math.round(hook.dist)) + ' m', x + 200, y + 22, 18, PALETTE.text, 'center', 700);
    const ratio = hook.tension / hook.tensionMax;
    context.fillStyle = '#2a3040';
    context.fillRect(x + 20, y + 32, 360, 12);
    context.fillStyle = ratio < 0.5 ? PALETTE.ok : ratio < 0.75 ? PALETTE.gold : PALETTE.danger;
    context.fillRect(x + 20, y + 32, 360 * Math.min(1, ratio), 12);
    text(
      ratio > 0.75 ? 'LEPAS! Tali mau putus!' : 'Tahan Spasi / klik untuk menggulung',
      x + 200,
      y + 46 + 22,
      15,
      ratio > 0.75 ? PALETTE.danger : PALETTE.muted,
      'center',
    );
  }

  function drawMessage(state) {
    if (state.phase === PHASE_BITE) {
      const blink = Math.floor(state.elapsed * 6) % 2 === 0;
      if (blink) textOutline('STRIKE! Tekan SPASI / klik!', FIELD.width / 2, 430, 44, PALETTE.gold, 'center', 700);
      return;
    }
    if (state.message !== '') {
      textOutline(state.message, FIELD.width / 2, 430, 34, PALETTE.text, 'center', 700);
    }
  }

  function drawHint() {
    text(
      '← → jalan di dermaga  ·  Klik air untuk melempar  ·  Tahan Spasi / klik untuk menggulung  ·  B toko  ·  P jeda',
      FIELD.width / 2,
      FIELD.height - 12,
      16,
      'rgba(244, 241, 222, 0.65)',
      'center',
    );
  }

  function drawShop(state) {
    context.fillStyle = 'rgba(8, 8, 20, 0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const panel = SHOP_PANEL;
    context.fillStyle = PALETTE.panelSolid;
    context.fillRect(panel.x, panel.y, panel.width, panel.height);
    context.textBaseline = 'alphabetic';
    text('TOKO UMPAN — Warung Pak Dedi', panel.x + 24, panel.y + 44, 26, PALETTE.text, 'left', 700);
    text('Koinmu: ' + formatRp(state.coins), FIELD.width / 2, panel.y + 74, 20, PALETTE.gold, 'center', 700);
    text('×', SHOP_CLOSE.x + 16, SHOP_CLOSE.y + 24, 24, PALETTE.text, 'center', 700);
    for (let index = 0; index < SHOP.length; index += 1) {
      const item = SHOP[index];
      const row = SHOP_ROWS[index];
      const owned = state.upgrades[item.id];
      const afford = state.coins >= item.price;
      context.fillStyle = owned ? '#1d3a2a' : '#252b38';
      context.fillRect(row.x, row.y, row.width, row.height);
      text(item.name, row.x + 16, row.y + 30, 21, PALETTE.text, 'left', 700);
      text(item.desc, row.x + 16, row.y + 58, 16, PALETTE.muted, 'left');
      if (owned) {
        text('DIBELI', row.x + row.width - 16, row.y + 34, 19, PALETTE.ok, 'right', 700);
      } else {
        context.fillStyle = afford ? '#2a9d8f' : '#3a4152';
        context.fillRect(row.x + row.width - 186, row.y + 16, 170, 42);
        text('Beli ' + formatRp(item.price), row.x + row.width - 101, row.y + 44, 16, '#ffffff', 'center', 700);
        text('[' + (index + 1) + ']', row.x + row.width - 198, row.y + 44, 16, PALETTE.muted, 'right');
      }
    }
    text('Beli dengan angka 1-3 atau klik tombolnya. Toko menjeda waktu hari.', FIELD.width / 2, panel.y + panel.height - 18, 16, PALETTE.muted, 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 44, PALETTE.text, 'center', 700);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 22, PALETTE.gold, 'center', 700);
  }

  const TITLE_LINES = [
    'Satu hari di danau — capai target ' + formatRp(TARGET_VALUE) + ' sebelum senja.',
    'Lempar kail, tunggu gigitan, gulung ikannya. Jaga tali, jangan sampai putus.',
    'Beli umpan dan joran di toko (B) dengan koin hasil tangkapanmu.',
    '',
  ];
  const PAUSED_LINES = ['Danau menunggu. Waktu hari dijeda.'];

  /** Paint one frame: the lake, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawWater(state);
    drawPier(state);
    drawAnglerAndLine(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = 'Rekor hari terbaik: ' + formatRp(best);
      drawPanel('MEMANCING DI DANAU SENJA', TITLE_LINES, 'Tekan Spasi atau klik untuk mulai');
      return;
    }
    drawHud(state);
    drawLog(state);
    drawTension(state);
    drawMessage(state);
    drawHint();
    if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', PAUSED_LINES, 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) {
      const win = state.win;
      const lines = [
        win ? 'MENANG! Target tercapai sebelum senja.' : 'Belum mencapai target... coba lagi besok.',
        'Nilai hari ini: ' + formatRp(state.dayValue) + '  ·  Target: ' + formatRp(TARGET_VALUE),
        'Tangkapan: ' + state.caughtCount + ' ekor  ·  Rekor: ' + formatRp(best),
        '',
      ];
      const top = state.log.slice(-3).reverse();
      for (let index = 0; index < top.length; index += 1) {
        lines[3] += (index > 0 ? '   ' : '') + top[index].name + ' ' + formatRp(top[index].value);
      }
      if (top.length === 0) lines[3] = 'Tidak ada ikan yang tertangkap hari ini.';
      drawPanel('SENJA TIBA', lines, 'Tekan Spasi atau klik untuk memancing lagi');
    }
    if (state.shopOpen && screen === SCREEN_PLAY) drawShop(state);
  }

  resize();
  window.addEventListener('resize', resize);

  /** Turn a pointer's client coordinates into playfield coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    return {
      x: ((clientX - rect.left) * ratio - view.x) / view.scale,
      y: ((clientY - rect.top) * ratio - view.y) / view.scale,
    };
  }

  return { draw, toLogical };
}
