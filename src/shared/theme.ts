import { theme as antdTheme } from "antd";
import type { ThemeConfig } from "antd";
import type { ThemeId } from "./types";

export const THEME_STORAGE_KEY = "jiuzhuo-theme";
export const DEFAULT_THEME: ThemeId = "jade";

export const THEME_OPTIONS = [
  { id: "jade", label: "青瓷", dark: false, accent: "#147466", text: "#193833", panel: "#ffffff" },
  { id: "amber", label: "杏茶", dark: false, accent: "#af502c", text: "#422f27", panel: "#fffdfa" },
  { id: "night", label: "夜蓝", dark: true, accent: "#92c7ff", text: "#e8f1ff", panel: "#1b293c" },
  { id: "iris", label: "暮紫", dark: true, accent: "#c4b1ff", text: "#f4efff", panel: "#2c273e" },
] as const;

const THEME_IDS = new Set<string>(THEME_OPTIONS.map((item) => item.id));

function getPalette(id: ThemeId) {
  return THEME_OPTIONS.find((item) => item.id === id) ?? THEME_OPTIONS[0];
}

export function readStoredTheme(): ThemeId {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    if (value && THEME_IDS.has(value)) return value as ThemeId;
  } catch {
    // ignore quota / private mode
  }
  return DEFAULT_THEME;
}

export function persistTheme(id: ThemeId) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // ignore quota / private mode
  }
}

export function applyThemeAttr(id: ThemeId) {
  const { accent, text, panel } = getPalette(id);
  const root = document.documentElement;
  root.dataset.theme = id;
  root.style.setProperty("--accent", accent);
  root.style.setProperty("--cream", text);
  root.style.setProperty("--panel-solid", panel);
}

export function getAntdTheme(id: ThemeId): ThemeConfig {
  const { dark, accent, text, panel } = getPalette(id);
  return {
    algorithm: dark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      borderRadius: 12,
      fontFamily: "var(--font-ui)",
      colorPrimary: accent,
      colorText: text,
      colorBgElevated: panel,
      colorBgContainer: panel,
      colorTextSecondary: text + "bb",
      colorBorder: text + "30",
    },
    components: {
      Switch: { colorPrimary: accent, handleBg: dark ? panel : "#ffffff" },
      Message: { contentBg: panel, colorText: text },
    },
  };
}
