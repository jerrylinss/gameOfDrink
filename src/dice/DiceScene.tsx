import { memo } from "react";

// Tilt only the dice toward the viewer for clearer pips.
const SIN = 0.48;
const DIE_SIN = Math.sin(Math.asin(SIN) + 9 * Math.PI / 180);
const DIE_COS = Math.sqrt(1 - DIE_SIN * DIE_SIN);

export const Tray = memo(function Tray() {
  return (
    <svg className="dice-tray" viewBox="0 0 440 518" aria-hidden="true">
      <defs>
        <linearGradient id="tray-edge">
          <stop stopColor="#000" stopOpacity=".46" />
          <stop offset=".22" stopColor="#fff" stopOpacity=".04" />
          <stop offset=".62" stopColor="#000" stopOpacity=".26" />
          <stop offset=".93" stopColor="#000" stopOpacity=".58" />
          <stop offset="1" stopColor="#000" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id="tray-felt">
          <stop stopColor="#000" stopOpacity=".12" />
          <stop offset=".88" stopColor="#000" stopOpacity=".29" />
          <stop offset="1" stopColor="#000" stopOpacity=".55" />
        </radialGradient>
      </defs>
      <g transform="translate(220 389)" fill="var(--ceramic)">
        <path id="tray-base" d="M-211 0H211V10A211 101 0 0 1 -211 10Z" />
        <use href="#tray-base" fill="url(#tray-edge)" />
        <ellipse rx="211" ry={211 * SIN} />
        <ellipse rx="210" ry={210 * SIN} fill="#fff" fillOpacity=".12" stroke="#fff" strokeOpacity=".32" />
        <ellipse rx="199" ry={199 * SIN} stroke="#fff" strokeOpacity=".24" strokeWidth="2" />
        <ellipse rx="199" ry={199 * SIN} fill="url(#tray-felt)" />
        <ellipse rx="182" ry={182 * SIN} fill="none" stroke="#fff" strokeOpacity=".19" />
      </g>
    </svg>
  );
});

export const Cup = memo(function Cup() {
  return (
    <svg viewBox="0 0 320 278" aria-hidden="true">
      <defs>
        <linearGradient id="cup-wall">
          <stop stopColor="#000" stopOpacity=".3" />
          <stop offset=".06" stopColor="#000" stopOpacity=".04" />
          <stop offset=".22" stopColor="#fff" stopOpacity=".23" />
          <stop offset=".46" stopColor="#fff" stopOpacity=".02" />
          <stop offset=".7" stopColor="#000" stopOpacity=".21" />
          <stop offset=".91" stopColor="#000" stopOpacity=".46" />
          <stop offset="1" stopColor="#000" stopOpacity=".24" />
        </linearGradient>
        <linearGradient id="cup-cap" x1=".1" y1="0" x2=".8" y2="1">
          <stop stopColor="#fff" stopOpacity=".46" />
          <stop offset="1" stopColor="#fff" stopOpacity=".07" />
        </linearGradient>
        <linearGradient id="cup-shade" x2="0" y2="1">
          <stop stopColor="#fff" stopOpacity=".08" />
          <stop offset=".57" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".3" />
        </linearGradient>
        <path id="cup-shell" d="M41 56A119 55 0 0 1 279 56L317 193Q319 200 318 204
          A158 74 0 0 1 2 204Q1 200 3 193Z" />
      </defs>
      <use href="#cup-shell" fill="var(--ceramic)" />
      <use href="#cup-shell" fill="url(#cup-wall)" />
      <use href="#cup-shell" fill="url(#cup-shade)" />
      <ellipse cx="160" cy="58" rx="119" ry={119 * SIN} fill="var(--ceramic)" />
      <ellipse cx="160" cy="58" rx="118" ry={118 * SIN} fill="url(#cup-cap)" stroke="white" strokeOpacity=".4" strokeWidth="2" />
      <ellipse cx="160" cy="58" rx="105" ry={105 * SIN} fill="#000" fillOpacity=".065" stroke="#000" strokeOpacity=".1" />
      <path d="M55 58a105 50.4 0 0 0 210 0" fill="none" stroke="white" strokeOpacity=".27" />
      <path d="M3 193A157 75 0 0 0 317 193" stroke="#000" strokeOpacity=".34" fill="none" strokeWidth="2" />
      <path d="M3 195A157 75 0 0 0 317 195" stroke="#fff" strokeOpacity=".25" fill="none" />
    </svg>
  );
});

const PIPS = [
  [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8],
];
// Adjacent faces in clockwise order for each possible top, with opposite sides summing to 7.
const SIDES = [
  [2, 3, 5, 4], [6, 3, 1, 4], [2, 6, 5, 1],
  [2, 1, 5, 6], [1, 3, 6, 4], [2, 4, 5, 3],
];

export function rollDie() {
  return {
    value: 1 + Math.floor(Math.random() * 6),
    turn: Math.floor(Math.random() * 4),
    angle: (Math.random() < .5 ? -1 : 1) * (.19 + Math.random() * .36),
    dx: Math.random() * 5 - 2.5,
    dy: Math.random() * 4 - 2,
  };
}

type Die = ReturnType<typeof rollDie>;

function Face({ value, transform, top = false }: { value: number; transform: string; top?: boolean }) {
  const red = value === 1 || value === 4;
  return (
    <g transform={transform}>
      <rect x="-50" y="-50" width="100" height="100" rx="14" fill={top ? "#fffefa" : "currentColor"} />
      {!top && <rect x="-50" y="-50" width="100" height="100" rx="14" fill="url(#die-shade)" />}
      <g fill={red ? "url(#pip-red)" : "url(#pip-black)"} opacity={top ? 1 : .56}>
        {PIPS[value - 1].map((p) => (
          <circle key={p} r={value === 1 ? 17 : 9.5} cx={(p % 3 - 1) * 27} cy={(Math.floor(p / 3) - 1) * 27} />
        ))}
      </g>
    </g>
  );
}

// Project the three local cube axes. The side faces share the top edges,
// and their vertical edges stay upright as the die turns on the tray.
function Cube({ die }: { die: Die }) {
  const a = Math.cos(die.angle);
  const b = Math.abs(Math.sin(die.angle));
  const sign = Math.sign(die.angle);
  const sides = SIDES[die.value - 1];
  const front = sides[die.turn];
  const side = sides[(die.turn + sign + 4) % 4];
  const x = a * 50, y = b * 50, h = DIE_COS * 100;
  const outer = x + y, inner = x - y;
  const outline = [
    [-inner, -outer * DIE_SIN], [outer, -inner * DIE_SIN], [outer, h - inner * DIE_SIN],
    [inner, h + outer * DIE_SIN], [-outer, h + inner * DIE_SIN], [-outer, inner * DIE_SIN],
  ];
  return (
    <g transform={`scale(${sign} 1)`}>
      <ellipse cx="4" cy={h + 4} rx="82" ry={74 * SIN} fill="url(#die-shadow)" />
      <polygon points={outline.map(([u, v]) => `${u * .87},${(v - h / 2) * .87 + h / 2}`).join(" ")}
        fill="#c6cecb" stroke="#c6cecb" strokeWidth="14" strokeLinejoin="round" />
      <g color={sign > 0 ? "#dce2df" : "#c4cdcb"}>
        <Face value={front} transform={`matrix(${a} ${b * DIE_SIN} 0 ${DIE_COS} ${-y} ${x * DIE_SIN + h / 2})`} />
      </g>
      <g color={sign > 0 ? "#a6b3b4" : "#e4e8e5"}>
        <Face value={side} transform={`matrix(${b} ${-a * DIE_SIN} 0 ${DIE_COS} ${x} ${y * DIE_SIN + h / 2})`} />
      </g>
      <Face top value={die.value} transform={`matrix(${a} ${b * DIE_SIN} ${-b} ${a * DIE_SIN} 0 0) rotate(${die.turn * 90})`} />
    </g>
  );
}

export const Dice = memo(function Dice({ dice, open }: { dice: Die[]; open: boolean }) {
  const count = dice.length;
  const back = count <= 2 ? 0 : Math.ceil(count / 2);
  const size = count === 1 ? 92 : count === 2 ? 75 : count <= 4 ? 54 : count <= 6 ? 50 : 43;
  return (
    <svg className="dice-result" viewBox="0 0 440 518" role="img" aria-hidden={!open}
      aria-label={open ? dice.map((die) => `${die.value} 点`).join("、") : undefined}>
      <defs>
        <radialGradient id="die-shadow">
          <stop stopOpacity=".65" />
          <stop offset=".65" stopOpacity=".37" />
          <stop offset="1" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="die-shade" x2=".15" y2="1">
          <stop stopColor="#fff" stopOpacity=".32" />
          <stop offset=".8" stopColor="#213036" stopOpacity=".06" />
          <stop offset="1" stopColor="#213036" stopOpacity=".21" />
        </linearGradient>
        <linearGradient id="pip-red" x2=".2" y2="1">
          <stop stopColor="#922527" /><stop offset="1" stopColor="#f44745" />
        </linearGradient>
        <linearGradient id="pip-black" x2=".2" y2="1">
          <stop stopColor="#0c1620" /><stop offset="1" stopColor="#34404a" />
        </linearGradient>
      </defs>
      {dice.map((die, i) => {
        const rowCount = i < back ? back : count - back;
        const column = i < back ? i : i - back;
        const x = 220 + (column - (rowCount - 1) / 2) * (size * 1.4) + die.dx;
        const y = (!back ? 398 - size * DIE_COS : i < back ? 325 : 386) + die.dy;
        return (
          <g className="die" key={i} transform={`translate(${x} ${y}) scale(${size / 100})`}>
            <Cube die={die} />
          </g>
        );
      })}
    </svg>
  );
});
