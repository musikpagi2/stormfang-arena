// moves.js — the 12-move set every fighter carries.
// Each move is a small data record: damage, reach in pixels, startup frames,
// active frames, recovery frames, knockback and meter gain. Fighters share the
// move list but scale it with their own power and reach, so the same jab reads
// differently on Brutus (slow, heavy) and Zara (fast, light). A move is only as
// good as its numbers: long reach costs recovery, big damage costs startup.

export const MOVE_LIST = [
  'jab', 'cross', 'roundhouse', 'sweep', 'uppercut', 'dashStrike',
  'jumpKick', 'crouchKick', 'projectile', 'special', 'super', 'throw',
];

// Frames are counted at 60fps. startup = frames before the hit lands,
// active = frames the hitbox lives, recovery = frames you cannot act after.
const BASE_MOVES = {
  jab:        { dmg: 5,  reach: 62,  startup: 5,  active: 3, recovery: 8,  knock: 2,  meter: 6,  height: 'mid',  label: 'Jab' },
  cross:      { dmg: 8,  reach: 72,  startup: 8,  active: 3, recovery: 13, knock: 4,  meter: 8,  height: 'mid',  label: 'Cross' },
  roundhouse: { dmg: 11, reach: 84,  startup: 12, active: 4, recovery: 19, knock: 7,  meter: 10, height: 'high', label: 'Roundhouse' },
  sweep:      { dmg: 9,  reach: 78,  startup: 11, active: 4, recovery: 21, knock: 6,  meter: 9,  height: 'low',  label: 'Sweep' },
  uppercut:   { dmg: 13, reach: 58,  startup: 9,  active: 4, recovery: 22, knock: 9,  meter: 12, height: 'high', label: 'Uppercut' },
  dashStrike: { dmg: 10, reach: 96,  startup: 10, active: 4, recovery: 18, knock: 8,  meter: 11, height: 'mid',  label: 'Dash Strike' },
  jumpKick:   { dmg: 10, reach: 70,  startup: 6,  active: 6, recovery: 10, knock: 6,  meter: 9,  height: 'high', label: 'Jump Kick' },
  crouchKick: { dmg: 7,  reach: 74,  startup: 8,  active: 3, recovery: 14, knock: 5,  meter: 8,  height: 'low',  label: 'Crouch Kick' },
  projectile: { dmg: 7,  reach: 420, startup: 14, active: 1, recovery: 24, knock: 3,  meter: 7,  height: 'mid',  label: 'Fireball' },
  special:    { dmg: 14, reach: 90,  startup: 13, active: 5, recovery: 24, knock: 10, meter: 14, height: 'mid',  label: 'Special' },
  super:      { dmg: 26, reach: 110, startup: 10, active: 8, recovery: 30, knock: 16, meter: 0,  height: 'mid',  label: 'SUPER' },
  throw:      { dmg: 9,  reach: 52,  startup: 6,  active: 2, recovery: 20, knock: 8,  meter: 10, height: 'throw', label: 'Throw' },
};

// Per-fighter flavour: how their version of each move differs. A multiplier of
// 1 means "the book value"; anything else is the match-up you have to learn.
const FIGHTER_TUNING = {
  kira:    { jab: { startup: 4, recovery: 6 }, cross: { dmg: 9 }, special: { reach: 100 } },
  brutus:  { jab: { dmg: 7, startup: 7 }, roundhouse: { dmg: 15 }, uppercut: { dmg: 17 }, dashStrike: { dmg: 13, knock: 12 }, special: { dmg: 19, knock: 14 } },
  zara:    { jab: { startup: 3, recovery: 5 }, projectile: { startup: 10, recovery: 18, dmg: 8 }, special: { startup: 9 } },
  mako:    { jab: { reach: 78 }, cross: { reach: 92 }, roundhouse: { reach: 104 }, sweep: { reach: 96 }, special: { reach: 120 } },
  pip:     { jumpKick: { dmg: 13, startup: 4 }, uppercut: { startup: 7 }, sweep: { startup: 9 } },
  vex:     { dashStrike: { startup: 7, reach: 120 }, special: { startup: 8, reach: 110 }, throw: { reach: 60 } },
};

export function moveFor(fighterId, moveId) {
  const base = BASE_MOVES[moveId];
  const tune = (FIGHTER_TUNING[fighterId] ?? {})[moveId] ?? {};
  return { ...base, ...tune, id: moveId };
}

export function moveListFor(fighterId) {
  return MOVE_LIST.map((id) => moveFor(fighterId, id));
}

// Input mapping: which key starts which move, per player.
export const MOVE_KEYS = {
  p1: { jab: 'KeyF', cross: 'KeyG', roundhouse: 'KeyH', sweep: 'KeyV', uppercut: 'KeyR', dashStrike: 'KeyT', projectile: 'KeyY', special: 'KeyU', super: 'KeyI', throw: 'KeyB' },
  p2: { jab: 'KeyJ', cross: 'KeyK', roundhouse: 'KeyL', sweep: 'Comma', uppercut: 'Semicolon', dashStrike: 'KeyM', projectile: 'KeyN', special: 'KeyO', super: 'KeyP', throw: 'Period' },
};

export const BLOCK_DAMAGE_CHIP = 1; // blocked hits still chip 1 hp — blocking is safe, never free.
export const SUPER_METER_MAX = 100;
export const SUPER_COST = 100;
