// engine.js — the fight engine: movement, hitboxes, blocking, hit-stop,
// projectiles, rounds and the super meter. Pure logic, no drawing: the
// renderer reads the state this file produces and nothing else.

import { moveFor, SUPER_METER_MAX, SUPER_COST, BLOCK_DAMAGE_CHIP } from './moves.js';

export const ARENA = { width: 1280, height: 720, floor: 640, left: 60, right: 1220 };
export const ROUND_TIME = 60; // seconds on the clock
export const ROUNDS_TO_WIN = 2; // best of 3

export function makeFighterState(fighter, side, x) {
  return {
    fighter,
    side, // 1 = left, faces right; -1 = right, faces left
    x,
    y: ARENA.floor,
    vx: 0,
    vy: 0,
    hp: fighter.hp,
    maxHp: fighter.hp,
    meter: 0,
    roundsWon: 0,
    state: 'idle', // idle | walk | jump | crouch | block | attack | hit | ko | win
    stateFrame: 0,
    moveId: null,
    moveFrame: 0,
    facing: side,
    blocking: false,
    crouching: false,
    hitStop: 0,
    flash: 0,
    jumps: 0,
    dashTimer: 0,
    invuln: 0,
  };
}

export function makeMatch(p1Fighter, p2Fighter, stage) {
  return {
    stage,
    p1: makeFighterState(p1Fighter, 1, 420),
    p2: makeFighterState(p2Fighter, -1, 860),
    projectiles: [],
    particles: [],
    sparks: [],
    timer: ROUND_TIME,
    round: 1,
    phase: 'intro', // intro | fight | roundEnd | matchEnd
    phaseFrame: 0,
    winner: null,
    matchWinner: null,
    hitStopGlobal: 0,
    shake: 0,
    announcement: 'ROUND 1',
    slowmo: 0,
    log: [],
  };
}

export function startRound(match) {
  match.p1 = makeFighterState(match.p1.fighter, 1, 420);
  match.p2 = makeFighterState(match.p2.fighter, -1, 860);
  match.p1.roundsWon = match._p1Rounds ?? 0;
  match.p2.roundsWon = match._p2Rounds ?? 0;
  match.projectiles = [];
  match.particles = [];
  match.sparks = [];
  match.timer = ROUND_TIME;
  match.phase = 'intro';
  match.phaseFrame = 0;
  match.winner = null;
  match.announcement = `ROUND ${match.round}`;
}

function facingOf(a, b) {
  return b.x >= a.x ? 1 : -1;
}

export function tryAttack(attacker, moveId) {
  if (attacker.state === 'hit' || attacker.state === 'ko' || attacker.state === 'win') return false;
  if (attacker.state === 'attack') return false;
  if (attacker.y < ARENA.floor) {
    if (moveId !== 'jumpKick') return false; // only the jump kick works in the air
  }
  if (moveId === 'super' && attacker.meter < SUPER_COST) return false;
  if (moveId === 'super') attacker.meter = 0;
  attacker.state = 'attack';
  attacker.moveId = moveId;
  attacker.moveFrame = 0;
  attacker.stateFrame = 0;
  return true;
}

function moveHitbox(attacker, move) {
  const reach = move.reach * attacker.fighter.reach;
  const front = attacker.x + attacker.facing * (attacker.fighter.width / 2);
  const x1 = attacker.facing === 1 ? front : front - reach;
  const x2 = attacker.facing === 1 ? front + reach : front;
  const top = move.height === 'low' ? ARENA.floor - 34 : ARENA.floor - attacker.fighter.height - 6;
  const bottom = move.height === 'high' ? ARENA.floor - attacker.fighter.height * 0.45 : ARENA.floor;
  return { x1, x2, top, bottom };
}

function bodyBox(defender) {
  const w = defender.fighter.width;
  const h = defender.crouching ? defender.fighter.height * 0.62 : defender.fighter.height;
  return { x1: defender.x - w / 2, x2: defender.x + w / 2, top: ARENA.floor - h, bottom: ARENA.floor };
}

function boxesOverlap(a, b) {
  return a.x1 < b.x2 && a.x2 > b.x1 && a.top < b.bottom && a.bottom > b.top;
}

export function resolveHit(match, attacker, defender, move) {
  const dmg = Math.round(move.dmg * attacker.fighter.power);
  const isThrow = move.id === 'throw';
  const blocked = defender.blocking && !isThrow && defender.state !== 'hit'
    && defender.state !== 'ko' && defender.y >= ARENA.floor;
  const chip = blocked ? BLOCK_DAMAGE_CHIP : 0;
  const dealt = blocked ? chip : dmg;
  defender.hp = Math.max(0, defender.hp - dealt);
  defender.flash = 6;
  attacker.meter = Math.min(SUPER_METER_MAX, attacker.meter + move.meter);
  defender.meter = Math.min(SUPER_METER_MAX, defender.meter + (blocked ? 4 : 7));
  const hitX = defender.x - defender.facing * (defender.fighter.width / 2);
  const hitY = ARENA.floor - defender.fighter.height * 0.6;
  match.sparks.push({ x: hitX, y: hitY, frame: 0, kind: blocked ? 'block' : (move.id === 'super' ? 'super' : 'hit'), big: move.dmg >= 13 });
  if (blocked) {
    defender.state = 'block';
    defender.stateFrame = 0;
    defender.vx = defender.facing * 1.5;
    match.hitStopGlobal = 3; // a block reads: short freeze, blue spark, no shake
  } else {
    defender.state = 'hit';
    defender.stateFrame = 0;
    defender.moveId = null;
    defender.vx = -attacker.facing * move.knock * 0.55;
    match.hitStopGlobal = move.id === 'super' ? 14 : (move.dmg >= 13 ? 9 : 6);
    match.shake = move.dmg >= 13 ? 7 : 4;
    for (let i = 0; i < 8; i++) {
      match.particles.push({
        x: hitX, y: hitY,
        vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.7) * 8,
        life: 14 + Math.random() * 10, colour: move.id === 'super' ? '#ffe066' : '#ffd166',
      });
    }
  }
  match.log.push(`${attacker.fighter.name} ${move.label} → ${defender.fighter.name} ${blocked ? 'BLOCKED' : `-${dealt}`}`);
  if (defender.hp <= 0) endRound(match, attacker, defender);
}

function endRound(match, winner, loser) {
  loser.state = 'ko';
  loser.stateFrame = 0;
  loser.hp = 0;
  winner.state = 'win';
  winner.stateFrame = 0;
  match.phase = 'roundEnd';
  match.phaseFrame = 0;
  match.winner = winner;
  match.slowmo = 40;
  match.announcement = winner === match.p1 ? 'PLAYER 1 WINS THE ROUND' : 'PLAYER 2 WINS THE ROUND';
  winner.roundsWon += 1;
  if (winner.side === 1) match._p1Rounds = winner.roundsWon; else match._p2Rounds = winner.roundsWon;
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    match.phase = 'matchEnd';
    match.matchWinner = winner;
    match.announcement = winner === match.p1 ? 'PLAYER 1 WINS THE MATCH!' : 'PLAYER 2 WINS THE MATCH!';
  }
}

export function updateFighter(match, me, other, input, dtFrames) {
  me.stateFrame++;
  if (me.flash > 0) me.flash--;
  if (me.invuln > 0) me.invuln--;
  if (me.hitStop > 0) { me.hitStop--; return; }

  me.facing = facingOf(me, other);

  if (me.state === 'ko' || me.state === 'win') {
    me.vx *= 0.9;
    me.x += me.vx;
    return;
  }
  if (me.state === 'hit' || me.state === 'block') {
    if (me.stateFrame > (me.state === 'hit' ? 12 : 9)) {
      me.state = 'idle';
      me.stateFrame = 0;
    }
    me.vy += 0.8;
    me.y += me.vy;
    if (me.y >= ARENA.floor) { me.y = ARENA.floor; me.vy = 0; me.jumps = 0; }
    me.x += me.vx;
    me.vx *= 0.85;
    me.x = Math.max(ARENA.left, Math.min(ARENA.right, me.x));
    return;
  }

  if (me.state === 'attack') {
    const move = moveFor(me.fighter.id, me.moveId);
    me.moveFrame++;
    // Gravity still applies mid-air (a jump kick arcs, it does not hover).
    me.vy += 0.8;
    me.y += me.vy;
    if (me.y >= ARENA.floor) { me.y = ARENA.floor; me.vy = 0; me.jumps = 0; }
    // Dash strike and special lunge forward during startup.
    if (me.moveId === 'dashStrike' || me.moveId === 'special') me.x += me.facing * 3.2;
    if (me.moveFrame === move.startup + 1) {
      if (move.id === 'projectile') {
        match.projectiles.push({
          x: me.x + me.facing * 40, y: ARENA.floor - me.fighter.height * 0.6,
          vx: me.facing * 9, owner: me, dmg: Math.round(move.dmg * me.fighter.power),
          colour: me.fighter.colour, life: 90, radius: 12,
        });
      } else {
        const box = moveHitbox(me, move);
        if (other.invuln <= 0 && boxesOverlap(box, bodyBox(other))) {
          resolveHit(match, me, other, move);
        }
      }
    }
    const total = move.startup + move.active + move.recovery;
    if (me.moveFrame >= total) {
      me.state = 'idle';
      me.stateFrame = 0;
      me.moveId = null;
    }
    return;
  }

  // Grounded movement and blocking.
  const onGround = me.y >= ARENA.floor;
  me.blocking = false;
  me.crouching = false;
  if (input.block && onGround) {
    me.state = 'block';
    me.blocking = true;
    me.vx = 0;
  } else if (input.down && onGround) {
    me.state = 'crouch';
    me.crouching = true;
    me.vx = 0;
  } else if (input.left || input.right) {
    const dir = input.left ? -1 : 1;
    // No walking backwards through your rival: bodies push apart instead.
    const gap = Math.abs(me.x - other.x);
    const pushing = gap < (me.fighter.width + other.fighter.width) / 2 + 6
      && ((dir === 1 && me.x < other.x) || (dir === -1 && me.x > other.x));
    me.state = 'walk';
    me.vx = pushing ? 0 : dir * me.fighter.speed;
  } else {
    me.state = onGround ? 'idle' : 'jump';
    me.vx = 0;
  }
  if (input.jump && onGround && me.jumps === 0) {
    me.vy = -me.fighter.jump;
    me.y -= 1;
    me.state = 'jump';
    me.jumps = 1;
  }
  // Attacks, in priority order: super beats special beats heavy beats light.
  if (input.super) tryAttack(me, 'super');
  else if (input.special) tryAttack(me, 'special');
  else if (input.roundhouse) tryAttack(me, 'roundhouse');
  else if (input.uppercut) tryAttack(me, 'uppercut');
  else if (input.sweep && me.crouching) tryAttack(me, 'sweep');
  else if (input.cross) tryAttack(me, 'cross');
  else if (input.dashStrike) tryAttack(me, 'dashStrike');
  else if (input.projectile) tryAttack(me, 'projectile');
  else if (input.throw) tryAttack(me, 'throw');
  else if (input.jab) tryAttack(me, onGround ? 'jab' : 'jumpKick');
  else if (input.crouchKick && me.crouching) tryAttack(me, 'crouchKick');

  // Gravity and floor.
  me.vy += 0.8;
  me.y += me.vy;
  if (me.y >= ARENA.floor) { me.y = ARENA.floor; me.vy = 0; me.jumps = 0; if (me.state === 'jump') me.state = 'idle'; }
  me.x += me.vx;
  me.x = Math.max(ARENA.left, Math.min(ARENA.right, me.x));
  // Bodies never overlap: push apart.
  const gap = Math.abs(me.x - other.x);
  const minGap = (me.fighter.width + other.fighter.width) / 2 + 4;
  if (gap < minGap && me.y >= ARENA.floor - 4 && other.y >= ARENA.floor - 4) {
    const push = (minGap - gap) / 2;
    if (me.x < other.x) { me.x -= push; other.x += push; } else { me.x += push; other.x -= push; }
  }
}

export function updateProjectiles(match) {
  for (const p of match.projectiles) {
    p.x += p.vx;
    p.life--;
    const target = p.owner === match.p1 ? match.p2 : match.p1;
    if (target.invuln <= 0 && Math.abs(p.x - target.x) < target.fighter.width / 2 + p.radius
      && p.y > ARENA.floor - target.fighter.height && target.state !== 'ko') {
      const blocked = target.blocking;
      const dealt = blocked ? BLOCK_DAMAGE_CHIP : p.dmg;
      target.hp = Math.max(0, target.hp - dealt);
      target.flash = 5;
      match.sparks.push({ x: p.x, y: p.y, frame: 0, kind: blocked ? 'block' : 'hit', big: false });
      if (!blocked) { target.state = 'hit'; target.stateFrame = 0; target.vx = Math.sign(p.vx) * 3; match.hitStopGlobal = 5; match.shake = 3; }
      if (target.hp <= 0) endRound(match, p.owner, target);
      p.life = 0;
    }
  }
  match.projectiles = match.projectiles.filter((p) => p.life > 0 && p.x > 0 && p.x < ARENA.width);
}

export function updateMatch(match, input1, input2) {
  match.phaseFrame++;
  // Hit-stop freezes the whole fight for a few frames: the punch lands harder.
  if (match.hitStopGlobal > 0) { match.hitStopGlobal--; return; }
  if (match.slowmo > 0) { match.slowmo--; if (match.slowmo % 2 === 0) return; }

  if (match.phase === 'intro') {
    if (match.phaseFrame === 1) match.announcement = `ROUND ${match.round}`;
    if (match.phaseFrame === 50) match.announcement = 'FIGHT!';
    if (match.phaseFrame > 70) { match.phase = 'fight'; match.phaseFrame = 0; }
    return;
  }
  if (match.phase === 'roundEnd') {
    if (match.phaseFrame > 150) {
      if (match.matchWinner) { match.phase = 'matchEnd'; match.phaseFrame = 0; }
      else { match.round++; startRound(match); }
    }
    return;
  }
  if (match.phase === 'matchEnd') return;

  // Fight phase: the clock runs, both fighters update.
  match.timer -= 1 / 60;
  if (match.timer <= 0) {
    match.timer = 0;
    const winner = match.p1.hp === match.p2.hp ? null : (match.p1.hp > match.p2.hp ? match.p1 : match.p2);
    if (winner) endRound(match, winner, winner === match.p1 ? match.p2 : match.p1);
    else { match.phase = 'roundEnd'; match.phaseFrame = 0; match.announcement = 'TIME UP — DRAW'; match.winner = null; }
    return;
  }
  updateFighter(match, match.p1, match.p2, input1, 1);
  updateFighter(match, match.p2, match.p1, input2, 1);
  updateProjectiles(match);
  for (const s of match.sparks) s.frame++;
  match.sparks = match.sparks.filter((s) => s.frame < 14);
  for (const p of match.particles) { p.x += p.vx; p.y += p.vy; p.vy += 0.4; p.life--; }
  match.particles = match.particles.filter((p) => p.life > 0);
  if (match.shake > 0) match.shake *= 0.85;
}
