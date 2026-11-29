// input.js — keyboard for both players, plus the mouse for menus.
// P1 (left): A/D move, W jump, S block/crouch, F jab, G cross, H roundhouse,
//   R uppercut, V sweep, T dash, Y fireball, U special, I super, B throw.
// P2 (right): arrows move/jump/block, J jab, K cross, L roundhouse,
//   ; uppercut, , sweep, M dash, N fireball, O special, P super, . throw.
// Held keys are read every frame; attack keys are edge-triggered so one press
// is one move, never a held-button machine gun.

const P1_MOVE = { left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', block: 'KeyS' };
const P2_MOVE = { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', block: 'ArrowDown' };

const P1_ATTACK = {
  jab: 'KeyF', cross: 'KeyG', roundhouse: 'KeyH', uppercut: 'KeyR', sweep: 'KeyV',
  dashStrike: 'KeyT', projectile: 'KeyY', special: 'KeyU', super: 'KeyI', throw: 'KeyB',
  crouchKick: 'KeyC',
};
const P2_ATTACK = {
  jab: 'KeyJ', cross: 'KeyK', roundhouse: 'KeyL', uppercut: 'Semicolon', sweep: 'Comma',
  dashStrike: 'KeyM', projectile: 'KeyN', special: 'KeyO', super: 'KeyP', throw: 'Period',
  crouchKick: 'Slash',
};

export function makeInputState() {
  return {
    held: new Set(),
    pressed: new Set(), // edge-triggered: consumed once per frame
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
  };
}

export function attachInput(state, canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) state.pressed.add(e.code);
    state.held.add(e.code);
  });
  window.addEventListener('keyup', (e) => state.held.delete(e.code));
  window.addEventListener('blur', () => { state.held.clear(); state.pressed.clear(); });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.x = ((e.clientX - rect.left) / rect.width) * 1280;
    state.mouse.y = ((e.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    state.mouse.clickX = ((e.clientX - rect.left) / rect.width) * 1280;
    state.mouse.clickY = ((e.clientY - rect.top) / rect.height) * 720;
    state.mouse.clicked = true;
  });
}

function readPlayer(state, moveMap, attackMap) {
  const held = state.held;
  const pressed = state.pressed;
  const out = {
    left: held.has(moveMap.left),
    right: held.has(moveMap.right),
    jump: held.has(moveMap.jump),
    down: held.has(moveMap.down),
    block: held.has(moveMap.block),
    jab: pressed.has(attackMap.jab),
    cross: pressed.has(attackMap.cross),
    roundhouse: pressed.has(attackMap.roundhouse),
    uppercut: pressed.has(attackMap.uppercut),
    sweep: pressed.has(attackMap.sweep),
    dashStrike: pressed.has(attackMap.dashStrike),
    projectile: pressed.has(attackMap.projectile),
    special: pressed.has(attackMap.special),
    super: pressed.has(attackMap.super),
    throw: pressed.has(attackMap.throw),
    crouchKick: pressed.has(attackMap.crouchKick),
  };
  return out;
}

export function readInputs(state) {
  const p1 = readPlayer(state, P1_MOVE, P1_ATTACK);
  const p2 = readPlayer(state, P2_MOVE, P2_ATTACK);
  const ui = {
    enter: state.pressed.has('Enter') || state.pressed.has('Space'),
    escape: state.pressed.has('Escape'),
    back: state.pressed.has('Backspace'),
    // Snapshot the mouse: readInputs clears the live flag below, so the UI
    // must get its own copy or every click reads as already consumed.
    mouse: {
      x: state.mouse.x, y: state.mouse.y,
      clicked: state.mouse.clicked,
      clickX: state.mouse.clickX, clickY: state.mouse.clickY,
    },
    digit: [...state.pressed].find((c) => /^Digit[1-6]$/.test(c)) ?? null,
  };
  state.pressed.clear();
  state.mouse.clicked = false;
  return { p1, p2, ui };
}

export function emptyInput() {
  return {
    left: false, right: false, jump: false, down: false, block: false,
    jab: false, cross: false, roundhouse: false, uppercut: false, sweep: false,
    dashStrike: false, projectile: false, special: false, super: false,
    throw: false, crouchKick: false,
  };
}
