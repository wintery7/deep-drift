/** 키보드 입력 상태. PRD FR-03의 키 배치를 따른다. */
const down = new Set<string>();

/** 터치 입력 상태 — 가상 조이스틱(-1..1, 아날로그)과 오르내리기 버튼 */
const touch = { forward: 0, strafe: 0, vertical: 0 };

export function setTouchMove(forward: number, strafe: number) {
  touch.forward = forward;
  touch.strafe = strafe;
}

export function setTouchVertical(vertical: number) {
  touch.vertical = vertical;
}

/** 터치 화면인가 — 처음 판단은 주 입력 장치로 하고, 이후 실제로 손가락이 닿으면 바꾼다 (App.tsx) */
export function detectTouch(): boolean {
  try {
    return matchMedia("(pointer: coarse)").matches;
  } catch {
    return false;
  }
}

const TRACKED = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "ShiftLeft",
  "ShiftRight",
]);

let installed = false;

export function installInput() {
  if (installed) return;
  installed = true;

  window.addEventListener("keydown", (e) => {
    if (!TRACKED.has(e.code)) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
    down.add(e.code);
    if (e.code === "Space" || e.code.startsWith("Arrow")) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    down.delete(e.code);
  });
  // 창을 벗어나면 눌린 키가 남지 않도록 비운다.
  window.addEventListener("blur", clearInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInput();
  });
}

const axis = (pos: boolean, neg: boolean) => (pos ? 1 : 0) - (neg ? 1 : 0);
const unit = (v: number) => Math.min(1, Math.max(-1, v));

export function readInput() {
  return {
    forward: unit(axis(down.has("KeyW") || down.has("ArrowUp"), down.has("KeyS") || down.has("ArrowDown")) + touch.forward),
    strafe: unit(axis(down.has("KeyD") || down.has("ArrowRight"), down.has("KeyA") || down.has("ArrowLeft")) + touch.strafe),
    vertical: unit(axis(down.has("Space"), down.has("ShiftLeft") || down.has("ShiftRight")) + touch.vertical),
  };
}

export function clearInput() {
  down.clear();
  touch.forward = 0;
  touch.strafe = 0;
  touch.vertical = 0;
}
