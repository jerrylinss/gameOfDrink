import { useEffect, useLayoutEffect, useRef, useState } from "react";

type MotionAPI = typeof DeviceMotionEvent & {
  requestPermission?: () => Promise<PermissionState>;
};

type Vector = { x: number; y: number; z: number };
type Status = "off" | "asking" | "checking" | "on";

function vector(data: DeviceMotionEventAcceleration | null): Vector | null {
  if (!data || data.x == null || data.y == null || data.z == null) return null;
  const { x, y, z } = data;
  return [x, y, z].every(Number.isFinite) ? { x, y, z } : null;
}

export function usePhoneShake(onShake: () => void, paused: boolean) {
  const [status, setStatus] = useState<Status>("off");
  const [error, setError] = useState("");
  const listening = status === "checking" || status === "on";
  const handler = useRef<(() => void) | null>(null);

  // Keep sensor history across renders, including the entire roll animation.
  useLayoutEffect(() => {
    handler.current = paused ? null : onShake;
  }, [onShake, paused]);

  async function toggle(checked: boolean) {
    setError("");
    if (!checked) {
      setStatus("off");
      return;
    }
    const motion = window.DeviceMotionEvent as MotionAPI | undefined;
    if (!window.isSecureContext) {
      setError("请在手机浏览器中通过 HTTPS 打开游戏。");
      return;
    }
    if (!motion) {
      setError("当前浏览器不支持动作感应，可点按钮掷骰。");
      return;
    }
    // Safari requires the permission request directly inside the switch gesture.
    if (motion.requestPermission) {
      setStatus("asking");
      try {
        if (await motion.requestPermission() !== "granted") {
          setError("未获授权，请在浏览器中允许访问动作与方向。");
          setStatus("off");
          return;
        }
      } catch {
        setError("无法获取动作权限，请检查浏览器设置后重试。");
        setStatus("off");
        return;
      }
    }
    setStatus("checking");
  }

  useEffect(() => {
    if (!listening) return;
    let gravity: Vector | null = null;
    let peak: (Vector & { time: number }) | null = null;
    let lastStrong = -Infinity;
    let armed = true;
    let received = false;
    const timeout = window.setTimeout(() => {
      setStatus("off");
      setError("没有收到动作数据，请检查传感器权限或点按钮掷骰。");
    }, 3500);

    function readMotion(event: DeviceMotionEvent) {
      if (document.hidden) return;
      let sample = vector(event.acceleration);
      if (!sample) {
        const raw = vector(event.accelerationIncludingGravity);
        if (!raw) return;
        // Estimate the steady component when only gravity-inclusive data exists.
        gravity ??= { ...raw };
        sample = { x: raw.x - gravity.x, y: raw.y - gravity.y, z: raw.z - gravity.z };
        gravity.x += sample.x * .15;
        gravity.y += sample.y * .15;
        gravity.z += sample.z * .15;
      }
      if (!received) {
        received = true;
        window.clearTimeout(timeout);
        setStatus("on");
      }

      const now = performance.now();
      const { x, y, z } = sample;
      // Two opposite impulses in m/s² distinguish a shake from a single bump.
      if (Math.hypot(x, y, z) < 9) return;
      if (now - lastStrong > 450) armed = true;
      lastStrong = now;
      if (!handler.current || !armed) {
        peak = null;
        armed = false;
        return;
      }
      if (!peak || now - peak.time > 400) {
        peak = { x, y, z, time: now };
        return;
      }
      if (now - peak.time >= 50 && x * peak.x + y * peak.y + z * peak.z < -40) {
        armed = false;
        peak = null;
        handler.current();
      }
    }

    function resetMotion() {
      peak = null;
      gravity = null;
    }
    window.addEventListener("devicemotion", readMotion);
    document.addEventListener("visibilitychange", resetMotion);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener("devicemotion", readMotion);
      document.removeEventListener("visibilitychange", resetMotion);
    };
  }, [listening]);

  return { status, listening, toggle, error };
}
