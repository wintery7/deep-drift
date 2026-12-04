import { useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import { VARIANTS, runtime } from "../game/runtime.ts";
import { getState } from "../game/store.ts";
import { network, ocean } from "../net/network.ts";

/** 이보다 멀리 있는 해파리만 표시한다 (가까우면 이름표와 몸이 보인다) */
const SHOW_FROM = 16;
const FULL_AT = 24;
/** 화면 가장자리에서 이만큼 안쪽에 화살표를 둔다 (px) */
const EDGE = 34;

/** HUD가 표시를 그릴 DOM 층을 여기에 걸어 둔다 */
export const beaconLayer: { el: HTMLDivElement | null } = { el: null };

interface Marker {
  root: HTMLDivElement;
  label: HTMLSpanElement;
  text: string;
  labelW: number;
  color: string;
  edge: boolean;
}

const _v = new Vector3();
const _cam = new Vector3();

/**
 * 멀리 있는 해파리의 위치 표시. 안개 너머라 몸이 보이지 않을 만큼 멀어지면
 * 그 자리에 작은 빛점과 이름·거리가 뜨고, 화면 밖에 있으면 가장자리에 그쪽을 가리키는 화살표가 뜬다.
 * 빛을 끈 해파리(술래잡기 스킬)는 표시하지 않는다.
 */
export function Beacons() {
  const { camera, size } = useThree();

  useEffect(() => {
    const markers = new Map<string, Marker>();
    const layer = () => beaconLayer.el;

    const make = (): Marker => {
      const root = document.createElement("div");
      root.className = "beacon";
      const dot = document.createElement("span");
      dot.className = "beacon__dot";
      const label = document.createElement("span");
      label.className = "beacon__label";
      root.append(dot, label);
      layer()?.append(root);
      return { root, label, text: "", labelW: 0, color: "", edge: false };
    };

    beaconsTick = (w: number, h: number) => {
      const el = layer();
      const s = getState();
      const on = !!el && s.phase === "playing" && s.markers && !s.paused;
      const seen = new Set<string>();
      if (on) {
        camera.getWorldPosition(_cam);
        network.remotes.forEach((r, id) => {
          const last = r.buffer[r.buffer.length - 1];
          if (!last || r.hidden) return;
          const d = Math.hypot(last.x - runtime.pos.x, last.y - runtime.pos.y, last.z - runtime.pos.z);
          if (d < SHOW_FROM) return;
          seen.add(id);
          let m = markers.get(id);
          if (!m) {
            m = make();
            markers.set(id, m);
          }
          if (m.root.parentElement !== el) el!.append(m.root);

          // 화면 좌표로 옮긴다. 카메라 뒤에 있으면 방향을 뒤집어 가장자리에 붙인다.
          _v.set(last.x, last.y + 1.2, last.z).project(camera);
          const behind = _v.z > 1;
          let nx = behind ? -_v.x : _v.x;
          let ny = behind ? -_v.y : _v.y;
          const inside = !behind && Math.abs(nx) < 1 && Math.abs(ny) < 1;
          let x: number;
          let y: number;
          let angle = 0;
          if (inside) {
            x = ((nx + 1) / 2) * w;
            y = ((1 - ny) / 2) * h;
            x = Math.min(w - EDGE, Math.max(EDGE, x));
            y = Math.min(h - EDGE, Math.max(EDGE, y));
          } else {
            if (behind && Math.abs(nx) < 1e-3 && Math.abs(ny) < 1e-3) ny = -1;
            // 중심에서 그 방향으로 뻗어 화면 가장자리와 만나는 점
            const hx = w / 2 - EDGE;
            const hy = h / 2 - EDGE;
            const px = nx * (w / 2);
            const py = -ny * (h / 2);
            const k = Math.min(hx / Math.max(1e-6, Math.abs(px)), hy / Math.max(1e-6, Math.abs(py)));
            x = w / 2 + px * k;
            y = h / 2 + py * k;
            angle = Math.atan2(py, px);
            nx = px;
          }
          m.root.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          m.root.style.setProperty("--a", `${angle}rad`);
          const fade = Math.min(1, (d - SHOW_FROM) / (FULL_AT - SHOW_FROM));
          m.root.style.opacity = String((r.connected ? 1 : 0.4) * (r.resting ? 0.6 : 1) * fade);
          if (m.edge !== !inside) {
            m.edge = !inside;
            m.root.classList.toggle("is-edge", !inside);
          }
          const partner = !!ocean.tagWith && ocean.tagWith === id;
          const color = partner && r.it ? "#ffb070" : VARIANTS[r.variant]?.glow ?? "#dbe9ff";
          if (color !== m.color) {
            m.color = color;
            m.root.style.setProperty("--c", color);
          }
          const text = `${r.name || "누군가"} · ${Math.round(d)}m`;
          if (text !== m.text) {
            m.text = text;
            m.label.textContent = text;
            m.labelW = m.label.offsetWidth;
          }
          // 이름표가 화면 밖으로 잘리지 않게 안쪽으로 민다
          const lx = Math.min(Math.max(-m.labelW / 2, 8 - x), w - 8 - x - m.labelW);
          m.label.style.transform = `translateX(${lx.toFixed(1)}px)`;
        });
      }
      markers.forEach((m, id) => {
        if (!seen.has(id)) {
          m.root.remove();
          markers.delete(id);
        }
      });
    };

    return () => {
      beaconsTick = null;
      markers.forEach((m) => m.root.remove());
      markers.clear();
    };
  }, [camera]);

  // OceanScene에서 PlayerRig보다 뒤에 두어, 카메라가 이번 프레임 자리를 잡은 뒤에 계산한다
  useFrame(() => beaconsTick?.(size.width, size.height));

  return null;
}

let beaconsTick: ((w: number, h: number) => void) | null = null;
