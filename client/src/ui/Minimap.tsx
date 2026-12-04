import { useEffect, useRef, useState } from "react";
import { SLEEPER, SPAWN, WORLD } from "../../../shared/world.ts";
import { VARIANTS, runtime } from "../game/runtime.ts";
import { getState, useGame } from "../game/store.ts";
import { network, ocean } from "../net/network.ts";
import { CAVE } from "../scene/cave.ts";
import { CHOIRS, COLORS } from "../scene/SingingCoral.tsx";

const FRAME_MS = 1000 / 30;

/**
 * 바다 전체를 위에서 내려다본 작은 지도. 위쪽이 북쪽(-Z)으로 고정되어 있고,
 * 가운데 출발점·동굴·잠든 빛·노래하는 산호와 함께 나(화살표와 시야)와 다른 해파리(빛점)가 보인다.
 * 누르면 크게 볼 수 있다.
 */
export function Minimap() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [big, setBig] = useState(false);
  const touch = useGame((s) => s.touch);
  const size = big ? 232 : touch ? 112 : 148;

  useEffect(() => {
    const cv = canvas.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(size * dpr);
    cv.height = Math.round(size * dpr);
    const ctx = cv.getContext("2d");
    if (!ctx) return;

    const R = size / 2;
    const scale = (R - 7) / WORLD.radius;
    const sx = (x: number) => R + x * scale;
    const sy = (z: number) => R + z * scale;

    let raf = 0;
    let last = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (now - last < FRAME_MS) return;
      last = now;
      const t = now / 1000;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // 바다 — 가장자리로 갈수록 어두워지는 원
      const bg = ctx.createRadialGradient(R, R, 0, R, R, R);
      bg.addColorStop(0, "rgba(30, 70, 140, 0.55)");
      bg.addColorStop(0.85, "rgba(10, 30, 72, 0.6)");
      bg.addColorStop(1, "rgba(5, 18, 48, 0.0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(R, R, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(160, 205, 255, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(R, R, WORLD.radius * scale, 0, Math.PI * 2);
      ctx.stroke();

      // 출발점
      ctx.strokeStyle = "rgba(220, 235, 255, 0.55)";
      ctx.beginPath();
      ctx.arc(sx(SPAWN.x), sy(SPAWN.z), 3.2, 0, Math.PI * 2);
      ctx.stroke();

      // 동굴 — 어두운 돔
      ctx.fillStyle = "rgba(4, 10, 28, 0.75)";
      ctx.strokeStyle = "rgba(255, 210, 150, 0.5)";
      ctx.beginPath();
      ctx.arc(sx(CAVE.x), sy(CAVE.z), CAVE.radius * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 잠든 빛 — 깨어 있으면 환하게
      const awake = ocean.sleeperAwake;
      const glowR = (awake ? 9 : 5.5) + Math.sin(t * (awake ? 3 : 1.2)) * 1.2;
      const sg = ctx.createRadialGradient(sx(SLEEPER.x), sy(SLEEPER.z), 0, sx(SLEEPER.x), sy(SLEEPER.z), glowR);
      sg.addColorStop(0, awake ? "rgba(255, 245, 210, 0.95)" : "rgba(200, 220, 255, 0.7)");
      sg.addColorStop(1, "rgba(160, 190, 255, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx(SLEEPER.x), sy(SLEEPER.z), glowR, 0, Math.PI * 2);
      ctx.fill();

      // 노래하는 산호
      CHOIRS.forEach(([cx, cz], i) => {
        ctx.fillStyle = COLORS[i];
        ctx.globalAlpha = 0.75;
        ctx.beginPath();
        ctx.arc(sx(cx), sy(cz), 1.8, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // 다른 해파리
      network.remotes.forEach((r, id) => {
        const p = r.buffer[r.buffer.length - 1];
        if (!p || r.hidden) return;
        const partner = !!ocean.tagWith && ocean.tagWith === id;
        const color = partner && r.it ? "#ffb070" : VARIANTS[r.variant]?.glow ?? "#dbe9ff";
        ctx.globalAlpha = r.connected ? (r.resting ? 0.55 : 1) : 0.35;
        ctx.shadowColor = color;
        ctx.shadowBlur = 6;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.z), partner ? 3.4 : 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (partner) {
          ctx.strokeStyle = color;
          ctx.beginPath();
          ctx.arc(sx(p.x), sy(p.z), 5.5 + Math.sin(t * 4) * 0.8, 0, Math.PI * 2);
          ctx.stroke();
        }
      });
      ctx.globalAlpha = 1;

      // 나 — 카메라가 보는 쪽으로 옅은 시야, 그 위에 화살표
      const mx = sx(runtime.pos.x);
      const my = sy(runtime.pos.z);
      // 카메라 전방 = (-sin yaw, -cos yaw) → 지도에서는 x는 그대로, z는 아래로
      const a = Math.atan2(-Math.cos(runtime.camYaw), -Math.sin(runtime.camYaw));
      const cone = ctx.createRadialGradient(mx, my, 0, mx, my, 22);
      cone.addColorStop(0, "rgba(220, 235, 255, 0.35)");
      cone.addColorStop(1, "rgba(220, 235, 255, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.arc(mx, my, 22, a - 0.5, a + 0.5);
      ctx.closePath();
      ctx.fill();

      const mine = VARIANTS[getState().variant]?.glow ?? "#ffffff";
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(a);
      ctx.shadowColor = runtime.it ? "#ffb070" : mine;
      ctx.shadowBlur = 8;
      ctx.fillStyle = runtime.it ? "#ffd2a6" : "#ffffff";
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(-4, 4);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, -4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return (
    <button
      type="button"
      className={`minimap ${big ? "is-big" : ""}`}
      style={{ width: size, height: size }}
      onClick={() => setBig((b) => !b)}
      title={big ? "지도 작게 보기" : "지도 크게 보기 — 둥근 테: 출발점 · 어두운 원: 동굴 · 큰 빛: 잠든 빛 · 색 점: 노래하는 산호"}
      aria-label={big ? "지도 작게 보기" : "지도 크게 보기"}
    >
      <canvas ref={canvas} style={{ width: size, height: size }} />
      {big && (
        <span className="minimap__legend">
          <span>◯ 출발점</span>
          <span>● 동굴</span>
          <span>✦ 잠든 빛</span>
        </span>
      )}
    </button>
  );
}
