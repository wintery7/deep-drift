import { useEffect } from "react";
import { castSkill, glow, setPaused } from "./game/actions.ts";
import { installInput } from "./game/input.ts";
import { getState, setState, useGame } from "./game/store.ts";
import { OceanScene } from "./scene/OceanScene.tsx";
import { Hud } from "./ui/Hud.tsx";
import { Menu } from "./ui/Menu.tsx";

function Toast() {
  const message = useGame((s) => s.toast);
  if (!message) return null;
  return (
    <div className="toast" role="status" key={message}>
      {message}
    </div>
  );
}

export function App() {
  const phase = useGame((s) => s.phase);
  const touch = useGame((s) => s.touch);

  useEffect(() => {
    installInput();
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.code === "Escape") {
        const s = getState();
        if (s.phase === "playing") setPaused(!s.paused);
      } else if (e.code === "KeyE") {
        glow();
      } else if (e.code === "KeyQ") {
        castSkill();
      }
    };
    // 실제로 쓰는 입력에 맞춰 터치 조작을 보이거나 숨긴다 (터치 노트북·키보드 붙인 태블릿)
    const onPointer = (e: PointerEvent) => {
      const touch = e.pointerType === "touch";
      if (touch !== getState().touch && e.pointerType !== "pen") setState({ touch });
    };
    const onMoveKey = (e: KeyboardEvent) => {
      if (getState().touch && /^(Key[WASD]|Arrow)/.test(e.code)) setState({ touch: false });
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keydown", onMoveKey);
    window.addEventListener("pointerdown", onPointer, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", onMoveKey);
      window.removeEventListener("pointerdown", onPointer, true);
    };
  }, []);

  return (
    <div className={`app app--${phase} ${touch ? "app--touch" : ""}`}>
      <div className="stage">
        <OceanScene />
      </div>
      {phase === "menu" ? <Menu /> : <Hud />}
      <Toast />
    </div>
  );
}
