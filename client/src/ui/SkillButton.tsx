import { useEffect, useState } from "react";
import { TAG } from "../../../shared/world.ts";
import { castSkill } from "../game/actions.ts";
import { runtime } from "../game/runtime.ts";
import { useGame } from "../game/store.ts";

/** 남은 쿨타임 0..1 (0이면 바로 쓸 수 있다) */
function useCooldown(active: boolean, it: boolean) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!active) return;
    const iv = setInterval(() => {
      const total = it ? TAG.dashCooldownMs : TAG.hideCooldownMs;
      setLeft(Math.max(0, Math.min(1, (runtime.skillReadyAt - performance.now()) / total)));
    }, 80);
    return () => clearInterval(iv);
  }, [active, it]);
  return active ? left : 0;
}

/**
 * 술래잡기 스킬 버튼 — 술래는 "돌진", 도망치는 쪽은 "빛 끄기".
 * 술래잡기 중에만 보이고, 다시 쓸 수 있을 때까지 테두리가 차오른다.
 */
export function SkillButton({ variant }: { variant: "chip" | "touch" }) {
  const tag = useGame((s) => s.tag);
  const it = tag === "it";
  const left = useCooldown(!!tag, it);
  if (!tag) return null;
  const name = it ? "돌진" : "빛 끄기";
  const ready = left <= 0;
  const style = { ["--cd" as string]: `${(1 - left) * 360}deg` };

  if (variant === "touch") {
    return (
      <button
        type="button"
        className={`touch-btn touch-btn--skill touch-btn--${it ? "dash" : "hide"} ${ready ? "is-ready" : ""}`}
        style={style}
        aria-label={`${name} (술래잡기 스킬)`}
        onPointerDown={(e) => {
          e.preventDefault();
          castSkill();
        }}
        onClick={(e) => {
          if (e.detail === 0) castSkill();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <span>{name}</span>
      </button>
    );
  }
  return (
    <button
      type="button"
      className={`skill-chip skill-chip--${it ? "dash" : "hide"} ${ready ? "is-ready" : ""}`}
      style={style}
      onClick={castSkill}
      title={it ? "잠깐 아주 빠르게 치고 나가요" : "3초 동안 빛을 끄고 거의 보이지 않게 돼요 (닿으면 여전히 잡혀요)"}
    >
      <kbd>Q</kbd>
      {name}
    </button>
  );
}
