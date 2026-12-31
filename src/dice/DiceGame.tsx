import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Button, Switch } from "antd";
import { LockOutlined, UnlockOutlined, UpOutlined } from "@ant-design/icons";
import AppHeader from "../shared/AppHeader";
import { playClick, playDice, playLock, preloadDiceAudio } from "../shared/audio";
import type { GameScreenProps } from "../shared/types";
import { Cup, Dice, Tray, rollDie } from "./DiceScene";
import DiceIcon from "./DiceIcon";
import { usePhoneShake } from "./usePhoneShake";
import "./DiceGame.css";

const LIFT = 181;
const CLOSE_MS = 230;
const SHAKE_MS = 740;

type Phase = "idle" | "closing" | "shaking" | "ready";

export default function DiceGame({ theme, setTheme, onBack }: GameScreenProps) {
  const [count, setCount] = useState(5);
  const [dice, setDice] = useState<ReturnType<typeof rollDie>[]>([]);
  const [locked, setLocked] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [lift, setLift] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef<{ id: number; y: number; start: number; scale: number } | null>(null);
  const moved = useRef(false);
  const timer = useRef(0);
  const rolling = phase === "closing" || phase === "shaking";
  const open = phase === "ready" && lift === LIFT;
  const busy = rolling || dragging;
  const motion = usePhoneShake(roll, busy || locked || settingsOpen);

  useEffect(() => {
    void preloadDiceAudio();
    return () => window.clearTimeout(timer.current);
  }, []);

  function changeCount(next: number) {
    if (busy || locked || count === next) return;
    playClick();
    setLift(0);
    setCount(next);
    setDice([]);
    setPhase("idle");
  }

  function roll() {
    if (busy || locked) return;

    function shake() {
      setPhase("shaking");
      playDice();
      navigator.vibrate?.([18, 75, 18, 85, 20, 108, 18, 170, 35]);
      timer.current = window.setTimeout(() => {
        setDice(Array.from({ length: count }, rollDie));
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

  const hint = phase === "idle"
    ? motion.error || (motion.status === "on" ? "摇动手机或轻点骰盅" : "轻点骰盅，或在设置中开启摇手机")
    : rolling ? "摇动中…"
    : open ? "向下拖动盖回"
    : lift > 0 ? "上下拖动骰盅" : "向上拖动揭盅";

  return (
    <div className="app dice-game">
      <AppHeader
        title="摇色子" icon={<DiceIcon />} onBack={onBack} theme={theme} setTheme={setTheme}
        onOpenChange={setSettingsOpen}
        extraSettings={
          <>
            <label className="row">
              <span>骰子数量（1～8 颗）</span>
              <input
                className="dice-count-input"
                type="number"
                inputMode="numeric"
                min={1}
                max={8}
                step={1}
                defaultValue={count}
                disabled={busy || locked}
                onFocus={(e) => e.currentTarget.select()}
                onBlur={({ currentTarget: input }) => {
                  const next = input.valueAsNumber;
                  if (input.validity.valid && Number.isInteger(next)) {
                    changeCount(next);
                  } else {
                    input.value = String(count);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") e.currentTarget.value = String(count);
                  if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
                }}
              />
            </label>
            <div className="row">
              <span>摇手机掷骰</span>
              <Switch aria-label="摇手机掷骰" checked={motion.listening}
                loading={motion.status === "asking"} onChange={motion.toggle} />
            </div>
            <p role="status" className="motion-note">
              {motion.error || (motion.status === "on" ? "关闭设置，来回摇动手机即可掷骰。"
                : motion.status === "checking" ? "正在检测动作传感器…"
                : motion.status === "asking" ? "请允许访问手机动作数据。"
                : "仅本次游戏生效，整组锁定后暂停感应。")}
            </p>
          </>
        }
      />
      <main className="stage dice-stage">
        <div className="dice-space">
          <div className={`dice-board ${phase}${dragging ? " dragging" : ""}`}>
            <Tray />
            {phase === "ready" && lift < 60 && (
              <div className="cup-guide" aria-hidden="true" style={{ opacity: 1 - lift / 60 }}>
                <UpOutlined />
              </div>
            )}
            {(phase === "ready" || phase === "closing") && <Dice dice={dice} open={open} />}
            <div className="cup-shadow" style={{ opacity: 1 - lift / LIFT }} />
            <button type="button" className="dice-cup" disabled={rolling}
              aria-label={phase === "idle" ? "摇动骰盅" : open ? "盖上骰盅" : "揭开骰盅"}
              aria-expanded={open}
              style={{ transform: `translateY(${-100 * lift / 278}%)`, transitionDuration: dragging ? "0ms" : `${CLOSE_MS}ms` }}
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
              <span style={{ animationDuration: `${SHAKE_MS}ms` }}><Cup /></span>
            </button>
          </div>
        </div>

        <div className="dice-status" role="status">
          {locked && <span><LockOutlined /> 整组已锁定</span>}
          {hint}
        </div>
        <div className="dice-actions">
          <Button type="primary" disabled={busy || locked} onClick={roll}>
            <DiceIcon size={26} />{rolling ? "摇动中" : phase === "idle" ? "摇一摇" : "再摇一次"}
          </Button>
          <Button aria-pressed={locked} disabled={busy || phase !== "ready"}
            icon={locked ? <UnlockOutlined /> : <LockOutlined />}
            onClick={() => {
              playLock();
              setLocked(!locked);
            }}>
            {locked ? "解锁整组" : "锁定整组"}
          </Button>
        </div>
      </main>
    </div>
  );
}
