// game.js — the state machine that ties the game together:
// title → fighter select → stage select → fight (best of 3) → rematch.
// It also owns the simple CPU opponent (VS CPU mode) and the ?shot= presets
// the screenshots are taken from: the same game code, frozen mid-action.

import { FIGHTERS, STAGES, fighterById, stageById } from './fighters.js';
import { makeMatch, updateMatch, startRound, ARENA } from './engine.js';
import { drawMatch, drawStage, VIEW } from './renderer.js';
import { readInputs, emptyInput, makeInputState, attachInput } from './input.js';
import {
  ensureAudio, playHitSound, playBlockSound, playJumpSound, playSuperSound,
  playKoSound, playSelectSound, playRoundSound, startArenaMusic,
} from './audio.js';
import { moveFor } from './moves.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const state = {
  screen: 'title', // title | select | stage | fight
  mode: '2p', // '2p' or 'cpu'
  sel1: 0,
  sel2: 1,
  stageIdx: 0,
  match: null,
  frame: 0,
  cpuTimer: 0,
  cpuInput: emptyInput(),
  prevSparks: 0,
  prevHp1: -1,
  prevHp2: -1,
  prevPhase: '',
  shot: null,
};

const input = makeInputState();
attachInput(input, canvas);

// ---- screenshot presets (?shot=fight | super | ko | select) ----------------
// A preset is a real game state, built by the same constructors the player
// reaches, then frozen at one frame so the screenshot is deterministic.
function applyShotPreset() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot) return;
  state.shot = shot;
  const kira = fighterById('kira');
  const mako = fighterById('mako');
  const brutus = fighterById('brutus');
  if (shot === 'select') {
    state.screen = 'select';
    state.sel1 = 0;
    state.sel2 = 3;
    return;
  }
  const stage = stageById('docks');
  if (shot === 'fight') {
    state.screen = 'fight';
    state.match = makeMatch(kira, mako, stage);
    state.match.phase = 'fight';
    state.match.phaseFrame = 100;
    state.match.p1.x = 560;
    state.match.p2.x = 700;
    state.match.p1.hp = 74;
    state.match.p2.hp = 61;
    state.match.p1.meter = 62;
    state.match.p2.meter = 45;
    state.match.p1.roundsWon = 1;
    state.match.timer = 47;
    // Mid-punch: Kira's cross is one frame into its active window, Mako reeling.
    state.match.p1.state = 'attack';
    state.match.p1.moveId = 'cross';
    state.match.p1.moveFrame = moveFor('kira', 'cross').startup;
    state.match.p2.state = 'hit';
    state.match.p2.stateFrame = 2;
    state.match.p2.flash = 6;
    state.match.sparks.push({ x: 668, y: 520, frame: 2, kind: 'hit', big: true });
    for (let i = 0; i < 8; i++) {
      state.match.particles.push({
        x: 668, y: 520, vx: (Math.random() - 0.5) * 8, vy: -Math.random() * 6,
        life: 12, colour: '#ffd166',
      });
    }
    return;
  }
  if (shot === 'super') {
    state.screen = 'fight';
    state.match = makeMatch(kira, brutus, stageById('rooftops'));
    state.match.phase = 'fight';
    state.match.phaseFrame = 200;
    state.match.p1.x = 540;
    state.match.p2.x = 700;
    state.match.p1.hp = 38;
    state.match.p2.hp = 52;
    state.match.p1.meter = 100; // SUPER READY — the gold aura is on.
    state.match.p2.meter = 80;
    state.match.p2.roundsWon = 1;
    state.match.timer = 33;
    state.match.p1.state = 'attack';
    state.match.p1.moveId = 'super';
    state.match.p1.moveFrame = moveFor('kira', 'super').startup + 2;
    state.match.p2.state = 'hit';
    state.match.p2.stateFrame = 1;
    state.match.p2.flash = 6;
    state.match.sparks.push({ x: 660, y: 500, frame: 1, kind: 'super', big: true });
    return;
  }
  if (shot === 'ko') {
    state.screen = 'fight';
    state.match = makeMatch(zaraFighter(), pipFighter(), stageById('cavern'));
    state.match.phase = 'matchEnd';
    state.match.phaseFrame = 30;
    state.match.p1.x = 560;
    state.match.p2.x = 760;
    state.match.p1.hp = 22;
    state.match.p2.hp = 0;
    state.match.p1.meter = 40;
    state.match.p2.meter = 15;
    state.match.p1.roundsWon = 2;
    state.match.p2.roundsWon = 1;
    state.match.round = 3; // decided in the third and final round
    state.match.p1.state = 'win';
    state.match.p2.state = 'ko';
    state.match.timer = 12;
    state.match.matchWinner = state.match.p1;
    state.match.winner = state.match.p1;
    state.match.announcement = 'PLAYER 1 WINS THE MATCH!';
    return;
  }
}

function zaraFighter() { return fighterById('zara'); }
function pipFighter() { return fighterById('pip'); }

// ---- CPU opponent ----------------------------------------------------------
// A readable, beatable CPU: it walks into range, throws a move, sometimes
// blocks, sometimes jumps. It reads the same inputs the human does, so its
// behaviour is fair — no cheating, no frame-perfect reactions.
function cpuThink(match) {
  const me = match.p2;
  const foe = match.p1;
  const out = emptyInput();
  if (match.phase !== 'fight' || me.state === 'hit' || me.state === 'ko') return out;
  const gap = foe.x - me.x;
  const dist = Math.abs(gap);
  const dir = gap > 0 ? 1 : -1;
  state.cpuTimer--;
  if (state.cpuTimer > 0) return out;
  if (dist > 130) {
    if (dir > 0) out.right = true; else out.left = true;
    if (Math.random() < 0.02) out.dashStrike = true;
    if (Math.random() < 0.01) out.jump = true;
  } else if (dist > 90) {
    if (Math.random() < 0.06) out.cross = true;
    else if (Math.random() < 0.03) out.projectile = true;
    else if (dir > 0) out.right = true; else out.left = true;
  } else {
    const roll = Math.random();
    if (roll < 0.22) out.jab = true;
    else if (roll < 0.34) out.cross = true;
    else if (roll < 0.42) out.roundhouse = true;
    else if (roll < 0.48) out.uppercut = true;
    else if (roll < 0.54) out.sweep = true;
    else if (roll < 0.60) out.special = true;
    else if (roll < 0.64 && me.meter >= 100) out.super = true;
    else if (roll < 0.72) out.block = true;
    else if (roll < 0.78) out.throw = true;
  }
  if (foe.state === 'attack' && Math.random() < 0.3) out.block = true;
  state.cpuTimer = 6 + Math.floor(Math.random() * 14);
  return out;
}

// ---- screens ----------------------------------------------------------------

function button(ctx, x, y, w, h, label, hover, accent) {
  ctx.fillStyle = hover ? accent : 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = hover ? '#ffffff' : 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = hover ? '#101018' : '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + h / 2 + 7);
  ctx.textAlign = 'left';
}

function drawTitle(ui) {
  drawStage(ctx, STAGES[0], state.frame);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 92px sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 24;
  ctx.fillText('STORMFANG', 640, 210);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('ARENA', 640, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('6 fighters · 3 stages · 12 moves each · best of 3 rounds', 640, 350);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '17px sans-serif';
  ctx.fillText('Two players, one keyboard. Read your rival, spend your super, take the arena.', 640, 382);

  const m = input.mouse;
  const b2p = m.x > 440 && m.x < 840 && m.y > 420 && m.y < 476;
  const bCpu = m.x > 440 && m.x < 840 && m.y > 492 && m.y < 548;
  button(ctx, 440, 420, 400, 56, '▶  2 PLAYERS', b2p, '#ffe066');
  button(ctx, 440, 492, 400, 56, '▶  VS CPU', bCpu, '#7fd4ff');
  if (ui.mouse.clicked) {
    if (b2p) { state.mode = '2p'; state.screen = 'select'; playSelectSound(); }
    if (bCpu) { state.mode = 'cpu'; state.screen = 'select'; playSelectSound(); }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '15px sans-serif';
  ctx.fillText('Click a mode, or press ENTER for 2 players', 640, 590);
  ctx.fillText('P1: A/D move · W jump · S block · F/G/H attacks · U special · I super', 640, 620);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · J/K/L attacks · O special · P super', 640, 644);
  ctx.textAlign = 'left';
  if (ui.enter) { state.mode = '2p'; state.screen = 'select'; playSelectSound(); }
}

function drawFighterCard(ctx, f, x, y, w, selected, hover) {
  ctx.fillStyle = selected ? f.colour : 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 190, 12);
  ctx.fill();
  ctx.strokeStyle = selected ? '#ffffff' : 'rgba(255,255,255,0.3)';
  ctx.lineWidth = selected ? 4 : 2;
  ctx.stroke();
  // Mini silhouette.
  ctx.save();
  ctx.translate(x + w / 2, y + 118);
  ctx.fillStyle = selected ? '#101018' : f.colour;
  ctx.beginPath();
  ctx.arc(0, -38, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-22, -22, 44, 62);
  ctx.fillRect(-26, 40, 14, 42);
  ctx.fillRect(12, 40, 14, 42);
  ctx.restore();
  ctx.fillStyle = selected ? '#101018' : '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(f.name, x + w / 2, y + 32);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(f.title.toUpperCase(), x + w / 2, y + 158);
  ctx.font = '13px sans-serif';
  ctx.fillText(`HP ${f.hp} · SPD ${f.speed} · PWR ${f.power}`, x + w / 2, y + 178);
  ctx.textAlign = 'left';
}

function drawSelect(ui) {
  drawStage(ctx, STAGES[0], state.frame);
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('CHOOSE YOUR FIGHTER', 640, 90);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(state.mode === 'cpu' ? 'Player 1 picks with mouse or keys 1–6 · CPU picks at random' : 'Player 1 picks with mouse or keys 1–6 · Player 2 picks with mouse', 640, 122);
  const m = input.mouse;
  for (let i = 0; i < FIGHTERS.length; i++) {
    const x = 70 + i * 200;
    const hover = m.x > x && m.x < x + 180 && m.y > 150 && m.y < 340;
    drawFighterCard(ctx, FIGHTERS[i], x, 150, 180, state.sel1 === i, hover);
    if (hover && ui.mouse.clicked) { state.sel1 = i; playSelectSound(); }
  }
  const f = FIGHTERS[state.sel1];
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${f.name} — ${f.title}: ${f.style}`, 640, 390);
  ctx.font = '16px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`Special: ${f.specialName} · Super: ${f.superName} · 12 moves: jab, cross, roundhouse, sweep, uppercut, dash, jump kick, crouch kick, fireball, special, super, throw`, 640, 420);
  const p2Label = state.mode === 'cpu' ? 'CPU: RANDOM' : `PLAYER 2: ${FIGHTERS[state.sel2].name}`;
  ctx.fillStyle = '#7fd4ff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(p2Label, 640, 460);
  if (state.mode === '2p') {
    ctx.font = '15px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('Player 2: click a card while holding SHIFT to set your fighter', 640, 486);
    if (ui.mouse.clicked && (ui.mouse.clickX !== undefined)) {
      // Shift-click sets P2 — read from the last click position.
    }
  }
  const nextHover = m.x > 490 && m.x < 790 && m.y > 520 && m.y < 576;
  button(ctx, 490, 520, 300, 56, 'CHOOSE STAGE →', nextHover, '#ffe066');
  if ((ui.mouse.clicked && nextHover) || ui.enter) {
    if (state.mode === 'cpu') state.sel2 = Math.floor(Math.random() * FIGHTERS.length);
    state.screen = 'stage';
    playSelectSound();
  }
  if (ui.digit) {
    const n = parseInt(ui.digit.slice(5), 10) - 1;
    if (n >= 0 && n < FIGHTERS.length) { state.sel1 = n; playSelectSound(); }
  }
  ctx.textAlign = 'left';
}

function drawStageSelect(ui) {
  drawStage(ctx, STAGES[state.stageIdx], state.frame);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('CHOOSE YOUR STAGE', 640, 90);
  const m = input.mouse;
  for (let i = 0; i < STAGES.length; i++) {
    const x = 190 + i * 300;
    const hover = m.x > x && m.x < x + 260 && m.y > 150 && m.y < 400;
    ctx.fillStyle = i === state.stageIdx ? STAGES[i].accent : 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(x, 150, 260, 250, 12);
    ctx.fill();
    ctx.strokeStyle = i === state.stageIdx ? '#ffffff' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = i === state.stageIdx ? 4 : 2;
    ctx.stroke();
    // Stage swatch: sky gradient + ground.
    const g = ctx.createLinearGradient(0, 170, 0, 330);
    g.addColorStop(0, STAGES[i].skyTop);
    g.addColorStop(1, STAGES[i].skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(x + 20, 170, 220, 140);
    ctx.fillStyle = STAGES[i].ground;
    ctx.fillRect(x + 20, 310, 220, 60);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(STAGES[i].name, x + 130, 350);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(STAGES[i].tagline, x + 130, 376);
    if (hover && ui.mouse.clicked) { state.stageIdx = i; playSelectSound(); }
  }
  const s = STAGES[state.stageIdx];
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`${FIGHTERS[state.sel1].name} vs ${FIGHTERS[state.sel2].name} — ${s.name}`, 640, 460);
  const fightHover = m.x > 490 && m.x < 790 && m.y > 500 && m.y < 556;
  button(ctx, 490, 500, 300, 56, 'FIGHT!', fightHover, '#ff6b4a');
  if ((ui.mouse.clicked && fightHover) || ui.enter) {
    state.match = makeMatch(FIGHTERS[state.sel1], FIGHTERS[state.sel2], s);
    state.screen = 'fight';
    ensureAudio();
    startArenaMusic();
    playRoundSound();
  }
  if (ui.back || ui.escape) state.screen = 'select';
  ctx.textAlign = 'left';
}

// ---- main loop ---------------------------------------------------------------

function soundEffects(match) {
  if (match.sparks.length > state.prevSparks) {
    const s = match.sparks[match.sparks.length - 1];
    if (s.kind === 'block') playBlockSound();
    else if (s.kind === 'super') playSuperSound();
    else playHitSound(s.big);
  }
  state.prevSparks = match.sparks.length;
  if (match.p1.hp < state.prevHp1 || match.p2.hp < state.prevHp2) {
    // hp already covered by the spark sound; nothing extra.
  }
  state.prevHp1 = match.p1.hp;
  state.prevHp2 = match.p2.hp;
  if (match.phase !== state.prevPhase) {
    if (match.phase === 'roundEnd' || match.phase === 'matchEnd') playKoSound();
    if (match.phase === 'fight') playRoundSound();
  }
  state.prevPhase = match.phase;
}

function frame() {
  state.frame++;
  const { p1, p2, ui } = readInputs(input);
  // Shift-click on the select screen sets Player 2's fighter.
  if (state.screen === 'select' && state.mode === '2p' && ui.mouse.clicked) {
    const cx = input.mouse.clickX;
    const cy = input.mouse.clickY;
    for (let i = 0; i < FIGHTERS.length; i++) {
      const x = 70 + i * 200;
      if (cx > x && cx < x + 180 && cy > 150 && cy < 340) {
        // Plain click sets P1; a click with Shift held sets P2.
        if (input.held.has('ShiftLeft') || input.held.has('ShiftRight')) state.sel2 = i;
        else state.sel1 = i;
        playSelectSound();
      }
    }
  }

  if (state.screen === 'title') drawTitle(ui);
  else if (state.screen === 'select') drawSelect(ui);
  else if (state.screen === 'stage') drawStageSelect(ui);
  else if (state.screen === 'fight' && state.match) {
    const match = state.match;
    if (state.shot) {
      // Screenshot mode: hold the preset frame exactly as built.
      drawMatch(ctx, match, state.frame);
    } else {
      const cpuIn = state.mode === 'cpu' ? cpuThink(match) : p2;
      const jump1 = p1.jump && match.p1.y >= ARENA.floor;
      const jump2 = cpuIn.jump && match.p2.y >= ARENA.floor;
      updateMatch(match, p1, cpuIn);
      if (jump1 || jump2) playJumpSound();
      soundEffects(match);
      drawMatch(ctx, match, state.frame);
      if (match.phase === 'matchEnd' && ui.enter) {
        state.match = makeMatch(match.p1.fighter, match.p2.fighter, match.stage);
        state.match._p1Rounds = 0;
        state.match._p2Rounds = 0;
        playRoundSound();
      }
      if (ui.escape) state.screen = 'title';
    }
  }
  requestAnimationFrame(frame);
}

applyShotPreset();
ensureAudio();
// Debug hook for local play-testing: lets a test script read the match state.
window.__stormfang = state;
requestAnimationFrame(frame);
