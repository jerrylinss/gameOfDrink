import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button } from "antd";
import { LockFilled, ReloadOutlined, UnlockOutlined, UpOutlined } from "@ant-design/icons";
import AppHeader from "../shared/AppHeader";
import { playClick, playDice, playLock, preloadDiceAudio } from "../shared/audio";
import type { GameScreenProps } from "../shared/types";
import DiceIcon from "./DiceIcon";
import "./DiceGame.css";

const PIPS = [
  [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
];
// A front face cannot be the top face or its opposite.
const FRONT = [3, 1, 5, 2, 4, 2];
// The tray is 440 × 518, the cup 320 × 282. Keep travel in the same units.
const LIFT = 168;
const CLOSE_MS = 230;
const SHAKE_MS = 740;

type Phase = "idle" | "closing" | "shaking" | "ready";
type DieState = { value: number; locked: boolean; angle: number; dx: number; dy: number };

function makeDice(count: number): DieState[] {
  return Array.from({ length: count }, () => ({ value: 1, locked: false, angle: 0, dx: 0, dy: 0 }));
}

function Face({ value }: { value: number }) {
  return (
    <span className={`die-face pips-${value}`}>
      {PIPS[value - 1].map((i) => (
        <span key={i} style={{ gridArea: `${1 + Math.floor(i / 3)} / ${1 + i % 3}` }} />
      ))}
    </span>
  );
}

// Keep both rows inside the curved lip of the closed cup.
function position(index: number, count: number, die: DieState) {
  const back = count <= 2 ? 0 : Math.ceil(count / 2);
  const columns = index < back ? back : count - back;
  const column = index < back ? index : index - back;
  const size = count <= 2 ? 88 : count <= 6 ? 59 : 54;
  const x = 220 + (column - (columns - 1) / 2) * (size + 10);
  const y = !back ? 376 : index < back ? 346 : 411 - Math.abs(x - 220) * 0.06;
  return {
    left: `${(x + die.dx) / 4.4}%`,
    top: `${(y + die.dy) / 5.18}%`,
    width: `${size / 4.4}%`,
    transform: `translate(-50%, -50%) rotate(${die.angle}deg)`,
  };
}

export default function DiceGame({ theme, setTheme, onBack }: GameScreenProps) {
  const [dice, setDice] = useState(() => makeDice(5));
  const [phase, setPhase] = useState<Phase>("idle");
  const [lift, setLift] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; y: number; start: number; scale: number } | null>(null);
  const moved = useRef(false);
  const timer = useRef(0);
  const rolling = phase === "closing" || phase === "shaking";
  const open = phase === "ready" && lift === LIFT;
  const locked = dice.filter((d) => d.locked).length;
  const allLocked = locked === dice.length;
  const busy = rolling || dragging;

  useEffect(() => {
    void preloadDiceAudio();
    return () => window.clearTimeout(timer.current);
  }, []);

  function reset(count: number) {
    if (busy) return;
    playClick();
    setLift(0);
    setDice(makeDice(count));
    setPhase("idle");
  }

  function roll() {
    if (busy || allLocked) return;

    function shake() {
      setPhase("shaking");
      playDice();
      navigator.vibrate?.([18, 75, 18, 85, 20, 108, 18, 170, 35]);
      timer.current = window.setTimeout(() => {
        setDice(dice.map((die) => die.locked ? die : {
          ...die,
          value: 1 + Math.floor(Math.random() * 6),
          angle: Math.random() * 18 - 9,
          dx: (Math.random() - 0.5) * (dice.length <= 2 ? 12 : 6),
          dy: (Math.random() - 0.5) * (dice.length <= 2 ? 18 : 5),
        }));
        setPhase("ready");
      }, SHAKE_MS);
    }

    if (lift > 0) {
      setPhase("closing");
      setLift(0);
      timer.current = window.setTimeout(shake, CLOSE_MS);
    } else {
      shake();
    }
  }

  function startDrag(e: PointerEvent<HTMLButtonElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return;
    moved.current = false;
    if (phase !== "ready") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const cup = e.currentTarget;
    const scale = 320 / cup.getBoundingClientRect().width;
    // A tap may still be animating when the user grabs the cup again.
    const start = -new DOMMatrixReadOnly(getComputedStyle(cup).transform).m42 * scale;
    drag.current = { id: e.pointerId, y: e.clientY, start, scale };
    setDragging(true);
  }

  function moveCup(e: PointerEvent<HTMLButtonElement>) {
    const grip = drag.current;
    if (!grip || grip.id !== e.pointerId) return;
    const distance = grip.y - e.clientY;
    if (!moved.current && Math.abs(distance) < 4) return;
    moved.current = true;
    setLift(Math.max(0, Math.min(LIFT, grip.start + distance * grip.scale)));
  }

  function endDrag(e: PointerEvent<HTMLButtonElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    setDragging(false);
    if (moved.current) {
      setLift((y) => y < 12 ? 0 : y > LIFT - 22 ? LIFT : y);
    }
  }

  const hint = phase === "idle" ? "轻点骰盅，开始摇色子"
    : rolling ? "摇晃中…"
    : open ? (allLocked ? "全部已锁定，点色子解锁" : "点色子锁定，下拖盖回")
    : lift > 0 ? "上拖揭开，下拖盖回" : "向上拖动骰盅，查看点数";

  return (
    <div className="app dice-game">
      <AppHeader title="摇色子" icon={<DiceIcon />} onBack={onBack} theme={theme} setTheme={setTheme} />
      <main className="stage dice-stage">
        <div className="dice-count" role="group" aria-label="色子个数">
          {Array.from({ length: 8 }, (_, i) => i + 1).map((n) => (
            <button key={n} type="button" disabled={busy} aria-pressed={dice.length === n}
              onClick={() => n !== dice.length && reset(n)}>{n}</button>
          ))}
        </div>

        <div className="dice-space">
          <div className={`dice-board ${phase}${dragging ? " dragging" : ""}`}>
            <div className="cup-guide" aria-hidden="true" style={{ opacity: Math.max(0, 1 - lift / 60) }}>
              {phase === "ready" && <UpOutlined />}
              {hint}
            </div>
            <div className="cup-shadow" style={{ opacity: 1 - lift / LIFT }} />
            {phase !== "idle" && phase !== "shaking" && dice.map((die, index) => (
              <button key={index} type="button" className="die" disabled={!open || dragging}
                aria-hidden={!open} aria-label={open ? `${die.value} 点` : undefined}
                aria-pressed={die.locked}
                style={position(index, dice.length, die)}
                onClick={() => {
                  playLock();
                  setDice(dice.map((d) => d === die ? { ...d, locked: !d.locked } : d));
                }}>
                <Face value={die.value} />
                <Face value={FRONT[die.value - 1]} />
                {die.locked && <span className="die-lock"><LockFilled /></span>}
              </button>
            ))}
            <button type="button" className="dice-cup" disabled={rolling}
              aria-label={phase === "idle" ? "摇动骰盅" : open ? "盖上骰盅" : "揭开骰盅"}
              aria-expanded={open}
              style={{ transform: `translateY(${-100 * lift / 282}%)`, transitionDuration: dragging ? "0ms" : `${CLOSE_MS}ms` }}
              onPointerDown={startDrag} onPointerMove={moveCup}
              onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
              onClick={(e) => {
                if (busy || (e.detail && moved.current)) return;
                if (phase === "idle") roll();
                else setLift(open ? 0 : LIFT);
              }}
              onKeyDown={(e) => {
                if (phase !== "ready" || dragging) return;
                if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                  e.preventDefault();
                  setLift(e.key === "ArrowUp" ? LIFT : 0);
                }
              }}>
              <span style={{ animationDuration: `${SHAKE_MS}ms` }} />
            </button>
          </div>
        </div>

        <div className="dice-status" role="status">
          {open && <strong>合计 {dice.reduce((sum, die) => sum + die.value, 0)} 点</strong>}
          <span className={lift < 60 ? "visually-hidden" : ""}>{hint}</span>
        </div>
        <div className="dice-actions">
          <Button disabled={busy || !locked} icon={<UnlockOutlined />} onClick={() => {
            playClick();
            setDice(dice.map((die) => ({ ...die, locked: false })));
          }}>解锁</Button>
          <Button type="primary" disabled={busy || allLocked} onClick={roll}>
            <DiceIcon size={26} />{rolling ? "摇晃中" : phase === "idle" ? "摇一摇" : "再摇"}
          </Button>
          <Button disabled={busy || phase === "idle"} icon={<ReloadOutlined />}
            onClick={() => reset(dice.length)}>重置</Button>
        </div>
      </main>
    </div>
  );
}
