import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { glow } from "../game/actions.ts";
import { setTouchMove, setTouchVertical } from "../game/input.ts";
import { SkillButton } from "./SkillButton.tsx";

/** 조이스틱 손잡이가 움직일 수 있는 반지름(px) */
const RADIUS = 52;
/** 이보다 작게 기울이면 멈춰 있는 것으로 본다 */
const DEAD = 0.12;

const noMenu = (e: { preventDefault: () => void }) => e.preventDefault();

/**
 * 왼쪽 아래의 가상 조이스틱. 영역 안 어디를 짚어도 그 자리가 중심이 되고,
 * 끄는 만큼 아날로그로 나아간다 (살짝 기울이면 천천히).
 */
function Joystick() {
  const zone = useRef<HTMLDivElement>(null);
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);
  const [used, setUsed] = useState(false);
  const active = useRef(-1);
  const origin = useRef({ x: 0, y: 0 });

  useEffect(() => () => setTouchMove(0, 0), []);

  const move = (cx: number, cy: number) => {
    let dx = cx - origin.current.x;
    let dy = cy - origin.current.y;
    const len = Math.hypot(dx, dy);
    if (len > RADIUS) {
      dx *= RADIUS / len;
      dy *= RADIUS / len;
    }
    const mag = Math.min(1, len / RADIUS);
    // 가운데 조금은 쉬는 자리, 그 바깥은 0..1로 다시 펼친다
    const k = mag < DEAD ? 0 : (mag - DEAD) / (1 - DEAD) / (mag || 1);
    setTouchMove((-dy / RADIUS) * k, (dx / RADIUS) * k);
    setStick({ x: origin.current.x, y: origin.current.y, dx, dy });
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (active.current !== -1) return;
    e.preventDefault();
    active.current = e.pointerId;
    try {
      zone.current?.setPointerCapture(e.pointerId);
    } catch {
      /* 포인터가 이미 사라졌으면 캡처 없이 진행 */
    }
    const rect = zone.current!.getBoundingClientRect();
    // 가장자리에 너무 붙여 짚으면 손잡이가 화면 밖으로 나가지 않게 중심을 안쪽으로 당긴다
    origin.current = {
      x: Math.max(rect.left + RADIUS + 8, Math.min(e.clientX, rect.right - RADIUS - 8)),
      y: Math.max(rect.top + RADIUS + 8, Math.min(e.clientY, rect.bottom - RADIUS - 8)),
    };
    setUsed(true);
    move(e.clientX, e.clientY);
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== active.current) return;
    move(e.clientX, e.clientY);
  };
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== active.current) return;
    active.current = -1;
    setTouchMove(0, 0);
    setStick(null);
  };

  return (
    <div
      ref={zone}
      className="joystick"
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onContextMenu={noMenu}
      aria-label="유영 조이스틱: 끌어서 움직입니다"
      role="application"
    >
      {stick ? (
        <div className="joystick__base" style={{ left: stick.x, top: stick.y }}>
          <div className="joystick__knob" style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }} />
        </div>
      ) : (
        <div className={`joystick__base joystick__base--rest ${used ? "is-used" : ""}`}>
          <div className="joystick__knob" />
          {!used && <span className="joystick__hint">끌어서 유영</span>}
        </div>
      )}
    </div>
  );
}

/** 누르고 있는 동안만 오르내리는 버튼 */
function HoldButton({ dir, label, glyph }: { dir: 1 | -1; label: string; glyph: string }) {
  const [held, setHeld] = useState(false);
  const pointer = useRef(-1);

  useEffect(() => {
    if (!held) return;
    setTouchVertical(dir);
    return () => setTouchVertical(0);
  }, [held, dir]);

  return (
    <button
      type="button"
      className={`touch-btn touch-btn--small ${held ? "is-held" : ""}`}
      aria-label={label}
      onPointerDown={(e) => {
        e.preventDefault();
        pointer.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* noop */
        }
        setHeld(true);
      }}
      onPointerUp={(e) => {
        if (e.pointerId === pointer.current) setHeld(false);
      }}
      onPointerCancel={() => setHeld(false)}
      onContextMenu={noMenu}
    >
      {glyph}
    </button>
  );
}

/** 휴대폰·태블릿용 조작: 왼손 조이스틱, 오른손 인사와 오르내리기 */
export function TouchControls() {
  const [flash, setFlash] = useState(0);

  return (
    <div className="touch">
      <Joystick />
      <div className="touch__right">
        <div className="touch__vertical">
          <HoldButton dir={1} label="떠오르기" glyph="▲" />
          <HoldButton dir={-1} label="가라앉기" glyph="▼" />
        </div>
        <div className="touch__main">
        <SkillButton variant="touch" />
        <button
          type="button"
          key={flash}
          className={`touch-btn touch-btn--glow ${flash ? "is-flashing" : ""}`}
          aria-label="빛으로 인사 (두 번 누르면 곁의 해파리에게 술래잡기를 청해요)"
          onPointerDown={(e) => {
            // click보다 먼저 반응해야 두 번 누르기(술래잡기)가 손에 맞는다
            e.preventDefault();
            glow();
            setFlash((n) => n + 1);
            try {
              navigator.vibrate?.(12);
            } catch {
              /* noop */
            }
          }}
          onClick={(e) => {
            // 키보드로 누른 경우 (pointerdown이 없었던 click)
            if (e.detail === 0) glow();
          }}
          onContextMenu={noMenu}
        >
          인사
        </button>
        </div>
      </div>
    </div>
  );
}
