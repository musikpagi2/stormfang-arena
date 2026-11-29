// renderer.js — everything the player sees, drawn in code on one canvas.
// Fighters are vector silhouettes (hood, boulder back, fox tail, blade, round
// body, shade hood) so each reads at a glance even when the contact sheet
// shrinks the screenshot. No image files: every pixel is drawn here.

import { ARENA } from './engine.js';
import { SUPER_METER_MAX } from './moves.js';

export const VIEW = { width: 1280, height: 720 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStage(ctx, stage, frame) {
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.floor);
  sky.addColorStop(0, stage.skyTop);
  sky.addColorStop(1, stage.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, ARENA.floor + 2);
  // Sun / moon.
  ctx.fillStyle = stage.sun;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(1040, 130, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(1040, 130, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // Distant skyline.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  const skyline = [90, 150, 110, 190, 130, 170, 100, 210, 140, 120, 180, 150];
  let sx = 0;
  for (const h of skyline) {
    ctx.fillRect(sx, ARENA.floor - h, 110, h);
    sx += 110;
  }
  // Stage detail.
  if (stage.detail === 'cranes') {
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(150, ARENA.floor); ctx.lineTo(150, 300); ctx.lineTo(330, 340);
    ctx.moveTo(150, 330); ctx.lineTo(280, 330);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,180,90,0.8)';
    ctx.fillRect(120, 300, 60, 26);
  } else if (stage.detail === 'crystals') {
    for (let i = 0; i < 7; i++) {
      const cx = 80 + i * 170;
      const ch = 60 + ((i * 37) % 90);
      ctx.fillStyle = stage.accent;
      ctx.globalAlpha = 0.35 + (i % 3) * 0.15;
      ctx.beginPath();
      ctx.moveTo(cx - 26, ARENA.floor);
      ctx.lineTo(cx, ARENA.floor - ch);
      ctx.lineTo(cx + 26, ARENA.floor);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (stage.detail === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const rx = (i * 97 + frame * 9) % VIEW.width;
      const ry = (i * 53 + frame * 14) % ARENA.floor;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
    }
    ctx.stroke();
    // Lightning flash every few seconds.
    if (frame % 240 < 6) {
      ctx.fillStyle = 'rgba(220,230,255,0.10)';
      ctx.fillRect(0, 0, VIEW.width, ARENA.floor);
    }
  }
  // Ground.
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, ARENA.floor, VIEW.width, VIEW.height - ARENA.floor);
  ctx.fillStyle = stage.groundTop;
  ctx.fillRect(0, ARENA.floor, VIEW.width, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(0, ARENA.floor + 10, VIEW.width, 3);
  // Centre line and corner marks, like a real arena floor.
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(VIEW.width / 2, ARENA.floor + 14);
  ctx.lineTo(VIEW.width / 2, VIEW.height - 6);
  ctx.stroke();
}

function drawFighterBody(ctx, f, frame) {
  const h = f.fighter.height;
  const w = f.fighter.width;
  const bob = f.state === 'walk' ? Math.sin(frame * 0.35) * 3 : Math.sin(frame * 0.08) * 1.5;
  const top = -h + bob;
  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : f.fighter.colour;
  const dark = flash ? '#ffe9a8' : f.fighter.dark;
  const accent = f.fighter.accent;
  ctx.save();
  if (f.state === 'ko') {
    // Knocked out: lying flat on the floor.
    ctx.translate(f.x, ARENA.floor - 12);
    ctx.rotate(f.facing * 1.45);
    ctx.fillStyle = dark;
    roundRect(ctx, -w / 2, -14, w, 28, 10);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(w / 2 + 6, -4, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.translate(f.x, f.y);
  if (f.state === 'crouch' || f.state === 'block' && f.crouching) ctx.scale(1.15, 0.62);
  if (f.state === 'block') ctx.scale(0.92, 0.94);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, ARENA.floor - f.y + 4, w * 0.7, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const lean = f.state === 'walk' ? f.facing * 0.08 : 0;
  ctx.rotate(lean);
  const attackLean = f.state === 'attack' ? f.facing * 0.18 : 0;
  ctx.rotate(attackLean);
  // Legs.
  ctx.fillStyle = dark;
  const legSwing = f.state === 'walk' ? Math.sin(frame * 0.35) * 8 : 0;
  ctx.fillRect(-w * 0.32 + legSwing, -34, 12, 34);
  ctx.fillRect(w * 0.14 - legSwing, -34, 12, 34);
  // Torso — the silhouette is what makes each fighter distinct.
  ctx.fillStyle = body;
  if (f.fighter.silhouette === 'round-bounce') {
    ctx.beginPath();
    ctx.ellipse(0, top + h * 0.45, w * 0.62, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.fighter.silhouette === 'boulder-back') {
    roundRect(ctx, -w / 2 - 4, top + 8, w + 8, h * 0.62, 14);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.arc(-f.facing * w * 0.3, top + 26, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    roundRect(ctx, -w / 2, top + 10, w, h * 0.58, 10);
    ctx.fill();
  }
  // Belt / sash.
  ctx.fillStyle = accent;
  ctx.fillRect(-w / 2, top + h * 0.5, w, 6);
  // Arms — extended during attacks so the move's reach is visible.
  ctx.fillStyle = body;
  const armReach = f.state === 'attack'
    ? (f.moveId === 'roundhouse' || f.moveId === 'special' ? 66 : f.moveId === 'jab' ? 44 : 52)
    : 16;
  const armY = top + 34;
  ctx.save();
  ctx.translate(f.facing * w * 0.3, armY);
  ctx.rotate(f.state === 'attack' ? (f.moveId === 'uppercut' ? -f.facing * 1.1 : 0) : 0.2);
  roundRect(ctx, f.facing > 0 ? 0 : -armReach, -6, armReach, 12, 6);
  ctx.fill();
  ctx.restore();
  // Head.
  const headY = top + 8;
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  // Silhouette extras.
  ctx.fillStyle = dark;
  if (f.fighter.silhouette === 'wolf-hood' || f.fighter.silhouette === 'shade-hood') {
    ctx.beginPath();
    ctx.moveTo(-17, headY - 4);
    ctx.lineTo(-22, headY - 26);
    ctx.lineTo(-4, headY - 14);
    ctx.lineTo(4, headY - 26);
    ctx.lineTo(17, headY - 4);
    ctx.closePath();
    ctx.fill();
  } else if (f.fighter.silhouette === 'fox-tail') {
    ctx.beginPath();
    ctx.moveTo(-f.facing * w * 0.4, top + h * 0.5);
    ctx.quadraticCurveTo(-f.facing * (w + 34), top + h * 0.2, -f.facing * (w + 18), top + h * 0.05);
    ctx.quadraticCurveTo(-f.facing * (w + 6), top + h * 0.3, -f.facing * w * 0.4, top + h * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-15, headY - 6);
    ctx.lineTo(-20, headY - 24);
    ctx.lineTo(-6, headY - 12);
    ctx.lineTo(6, headY - 24);
    ctx.lineTo(15, headY - 6);
    ctx.closePath();
    ctx.fill();
  } else if (f.fighter.silhouette === 'tide-blade') {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(f.facing * w * 0.4, top + 30);
    ctx.lineTo(f.facing * (w * 0.4 + 44), top + 6);
    ctx.stroke();
  } else if (f.fighter.silhouette === 'boulder-back') {
    ctx.fillStyle = accent;
    ctx.fillRect(-w / 2 - 4, top + 8, w + 8, 8);
  }
  // Eyes — always face the rival.
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.arc(f.facing * 6, headY - 2, 3, 0, Math.PI * 2);
  ctx.fill();
  // Block shield.
  if (f.state === 'block' || f.blocking) {
    ctx.strokeStyle = '#7fd4ff';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(f.facing * (w / 2 + 8), -h * 0.55, 34, -1.2, 1.2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Super aura.
  if (f.meter >= SUPER_METER_MAX) {
    ctx.globalAlpha = 0.35 + 0.2 * Math.sin(frame * 0.25);
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -h / 2, w * 0.9, h * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawSpark(ctx, s) {
  const t = s.frame / 14;
  const alpha = 1 - t;
  const size = s.big ? 46 : 30;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(s.x, s.y);
  const colour = s.kind === 'block' ? '#7fd4ff' : s.kind === 'super' ? '#ffe066' : '#ffd166';
  ctx.fillStyle = colour;
  ctx.rotate(s.frame * 0.3);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(5, -size * (1 - t * 0.5));
    ctx.lineTo(-5, -size * (1 - t * 0.5));
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 8 * (1 - t), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function healthBar(ctx, x, y, w, hp, maxHp, colour, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, 26, 6);
  ctx.fill();
  ctx.fillStyle = '#2a0a0a';
  roundRect(ctx, x, y, w, 20, 4);
  ctx.fill();
  const pct = Math.max(0, hp / maxHp);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, '#ffe066');
  grad.addColorStop(0.5, colour);
  grad.addColorStop(1, '#ff3b30');
  ctx.fillStyle = grad;
  const bw = w * pct;
  if (flip) roundRect(ctx, x + w - bw, y, bw, 20, 4);
  else roundRect(ctx, x, y, bw, 20, 4);
  ctx.fill();
  // Low-health pulse.
  if (pct < 0.3) {
    ctx.strokeStyle = `rgba(255,59,48,${0.4 + 0.4 * Math.sin(Date.now() / 150)})`;
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, 20, 4);
    ctx.stroke();
  }
}

function meterBar(ctx, x, y, w, meter, colour, flip) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 3, y - 3, w + 6, 16, 6);
  ctx.fill();
  ctx.fillStyle = '#1a1a2e';
  roundRect(ctx, x, y, w, 10, 4);
  ctx.fill();
  const pct = meter / SUPER_METER_MAX;
  ctx.fillStyle = meter >= SUPER_METER_MAX ? '#ffe066' : colour;
  const bw = w * pct;
  if (flip) roundRect(ctx, x + w - bw, y, bw, 10, 4);
  else roundRect(ctx, x, y, bw, 10, 4);
  ctx.fill();
  if (meter >= SUPER_METER_MAX) {
    ctx.fillStyle = '#101018';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SUPER READY', x + w / 2, y + 9);
  }
}

export function drawHUD(ctx, match) {
  const { p1, p2 } = match;
  ctx.textAlign = 'left';
  // Names.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(`P1 · ${p1.fighter.name} — ${p1.fighter.title}`, 40, 34);
  ctx.textAlign = 'right';
  ctx.fillText(`${p2.fighter.name} — ${p2.fighter.title} · P2`, 1240, 34);
  ctx.textAlign = 'left';
  // Health bars.
  healthBar(ctx, 40, 44, 480, p1.hp, p1.maxHp, p1.fighter.colour, false);
  healthBar(ctx, 760, 44, 480, p2.hp, p2.maxHp, p2.fighter.colour, true);
  // Round pips.
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i < p1.roundsWon ? '#ffe066' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(56 + i * 26, 84, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i < p2.roundsWon ? '#ffe066' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(1224 - i * 26, 84, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  // Timer.
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, 590, 40, 100, 52, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(match.timer)), 640, 76);
  ctx.textAlign = 'left';
  // Super meters.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('SUPER', 40, 116);
  meterBar(ctx, 40, 122, 300, p1.meter, p1.fighter.colour, false);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText('SUPER', 1240, 116);
  meterBar(ctx, 940, 122, 300, p2.meter, p2.fighter.colour, true);
  ctx.textAlign = 'left';
  // Round label.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${match.round} · BEST OF 3 · ${match.stage.name}`, 640, 116);
  ctx.textAlign = 'left';
}

export function drawMatch(ctx, match, frame) {
  ctx.save();
  if (match.shake > 0.5) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  drawStage(ctx, match.stage, frame);
  // Projectiles.
  for (const p of match.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = p.colour;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Fighters: the one further back draws first.
  const order = match.p1.y <= match.p2.y ? [match.p1, match.p2] : [match.p2, match.p1];
  for (const f of order) drawFighterBody(ctx, f, frame);
  // Particles and sparks on top.
  for (const p of match.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 20);
    ctx.fillStyle = p.colour;
    ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  for (const s of match.sparks) drawSpark(ctx, s);
  ctx.restore();

  drawHUD(ctx, match);

  // Announcements: ROUND 1 / FIGHT! / K.O. / winner.
  if (match.phase === 'intro' || match.phase === 'roundEnd' || match.phase === 'matchEnd') {
    const big = match.phase === 'matchEnd' ? match.announcement
      : match.phase === 'roundEnd' && match.winner ? 'K.O.!' : match.announcement;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 84px sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = match.phase === 'roundEnd' && match.winner ? '#ff3b30' : '#ffffff';
    ctx.fillText(big, 640, 330);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffe066';
    if (match.phase === 'roundEnd' && match.winner) {
      ctx.fillText(match.announcement, 640, 380);
    } else if (match.phase === 'matchEnd' && match.matchWinner) {
      ctx.fillText(`${match.matchWinner.fighter.name} takes the arena — press ENTER for a rematch`, 640, 380);
    } else if (match.phase === 'intro' && match.phaseFrame > 50) {
      ctx.fillText('First to 2 rounds takes the match', 640, 380);
    }
    ctx.restore();
  }
  // Controls reminder, small, at the bottom.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G cross · H roundhouse · U special · I SUPER   |   P2: ←/→ move · ↑ jump · ↓ block · J jab · K cross · L roundhouse · O special · P SUPER', 640, 706);
  ctx.textAlign = 'left';
}
