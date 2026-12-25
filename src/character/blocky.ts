/* Port of lib/core/widgets/blocky_character.dart (BlockyCharacterPainter) to Canvas 2D.
 * Real 3D: blocks are posed, perspective projected, lit from the top left and drawn as one solid
 * (see solid.ts), face included, so nothing flickers while turning. An original HUSS character;
 * no third-party avatar assets. */
import { type AvatarConfig, ACCESSORIES, wears, SKIN_TONES, HAIR_COLORS, SHIRT_COLORS, PANTS_COLORS } from "./avatar";
import { type Poly, type RGB, type Tree, type V, add, addBox, buildTree, dot, poly, sub, unit, v3, visit } from "./solid";

/** One block in model units: the figure is about 5.4 tall, feet at y = 0, facing +z. */
interface Part {
  x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; color: RGB; alpha: number;
  /** -1 for a block of the left arm, 1 for the right, 0 for the rest. */
  arm: number; head: boolean;
}

function rgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c: RGB, k: number): RGB => (k <= 1 ? [c[0] * k, c[1] * k, c[2] * k] : mix(c, WHITE, Math.min(1, k - 1)));

const WHITE: RGB = [255, 255, 255];
const INK = rgb("#1B1F24"), CREAM = rgb("#F2F1EC"), NAVY = rgb("#263040"), GOLD = rgb("#E8C45A");
const CAMERA = 16;

/** A block from its extents. */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: RGB, o: { alpha?: number; arm?: number; head?: boolean } = {}): Part =>
  ({ x0, x1, y0, y1, z0, z1, color, alpha: o.alpha ?? 1, arm: o.arm ?? 0, head: o.head ?? false });

const armXOf = (cfg: AvatarConfig) => [2.1 / 2 + 0.98 / 2, 1.75 / 2 + 0.8 / 2, 1.9 / 2 + 0.88 / 2][cfg.body] + 0.02;

/** Draws one shoe and returns the height where the leg starts above it. */
function shoes(p: Part[], style: number, cx: number, legW: number, td: number, top: RGB, skin: RGB): number {
  const sw = legW / 2 + 0.02;
  const zb = -td / 2 - 0.05, zf = td / 2 + 0.25;
  const b = (hw: number, y0: number, y1: number, z0: number, z1: number, c: RGB) => p.push(box(cx - hw, cx + hw, y0, y1, z0, z1, c));
  switch (style) {
    case 1: b(sw, 0, 0.12, zb - 0.02, zf + 0.02, rgb("#241812")); b(sw, 0.12, 0.84, zb, zf, rgb("#4A3426")); return 0.84;
    case 2: b(sw, 0, 0.1, zb - 0.02, zf + 0.02, INK); b(sw, 0.1, 0.2, zb, zf, skin); b(sw, 0.2, 0.3, td / 2 + 0.01, zf, INK); return 0.2;
    case 3: b(sw, 0, 0.1, zb - 0.02, zf + 0.02, rgb("#E9E7E0")); b(sw, 0.1, 0.68, zb, zf, top); b(sw, 0.1, 0.3, zf, zf + 0.06, WHITE); return 0.68;
    case 4: {
      const red = rgb("#C2185B"), deep = rgb("#7A0F3B");
      b(sw * 0.7, 0, 0.2, zb, zb + 0.25, deep); b(sw, 0, 0.08, td / 2 - 0.3, zf, deep);
      b(sw, 0.08, 0.2, td / 2 - 0.2, zf, red); b(sw, 0.2, 0.38, zb, zf, red); return 0.38;
    }
    case 5: b(sw, 0, 0.16, zb - 0.02, zf + 0.02, rgb("#8B5A2B")); b(sw, 0.16, 0.42, zb, zf, rgb("#C98B5E")); return 0.42;
    case 6:
      for (const z of [zb + 0.05, zb + 0.4, zf - 0.55, zf - 0.2]) b(sw * 0.8, 0, 0.12, z, z + 0.15, INK);
      b(sw, 0.12, 0.2, zb, zf, rgb("#5A5F66")); b(sw, 0.2, 0.7, zb, zf, WHITE); b(sw, 0.7, 0.78, zb, zf, top); return 0.78;
    case 7: {
      const black = rgb("#14161A");
      b(sw, 0, 0.12, zb - 0.02, zf + 0.04, black); b(sw, 0.12, 0.34, zb, zf - 0.25, black); b(sw, 0.12, 0.22, zf - 0.25, zf + 0.04, rgb("#2A2D33")); return 0.34;
    }
    case 8:
      b(sw, 0, 0.12, zb - 0.02, zf + 0.02, rgb("#241812")); b(sw, 0.12, 1.2, zb, zf, rgb("#4A3426"));
      p.push(box(cx - sw - 0.03, cx + sw + 0.03, 1.2, 1.36, zb - 0.03, zf + 0.03, rgb("#2E2018"))); return 1.36;
    case 9: {
      const ivory = rgb("#F6F0E4"), gild = rgb("#D9B66A");
      b(sw * 0.6, 0, 0.22, zb, zb + 0.22, gild); b(sw, 0, 0.08, td / 2 - 0.3, zf, ivory); b(sw, 0.08, 0.2, td / 2 - 0.2, zf, ivory);
      b(sw, 0.2, 0.4, zb, zf, ivory); b(sw * 0.45, 0.28, 0.42, zf - 0.02, zf + 0.04, gild); return 0.4;
    }
    case 10: { // cowboy boots
      const leather = rgb("#8A5530"), dk = rgb("#3F2312");
      b(sw, 0, 0.12, zb - 0.02, zf + 0.1, dk); b(sw, 0.12, 0.5, zb, zf + 0.1, leather); b(sw * 0.6, 0.12, 0.3, zf + 0.1, zf + 0.25, leather);
      b(sw, 0.5, 0.95, zb, td / 2 + 0.02, leather); b(sw + 0.02, 0.95, 1.05, zb - 0.02, td / 2 + 0.04, shade(leather, 0.8));
      b(sw * 0.3, 0.6, 0.9, td / 2 + 0.02, td / 2 + 0.05, rgb("#E2C27A")); return 1.05;
    }
    case 11: // sparkle boots
      b(sw, 0, 0.12, zb - 0.02, zf + 0.02, INK); b(sw, 0.12, 1.3, zb, zf, rgb("#C8CCD6"));
      for (const [y, w] of [[0.35, 0.3], [0.7, 0.2], [1.05, 0.3]]) b(sw * w, y, y + 0.1, zf, zf + 0.04, WHITE);
      return 1.3;
    case 12: // platform sneakers
      b(sw, 0, 0.3, zb - 0.04, zf + 0.06, WHITE); b(sw, 0.3, 0.62, zb, zf, top); b(sw, 0.3, 0.46, zf, zf + 0.06, rgb("#F4F3EE")); return 0.62;
    case 13: // mary janes with white socks
      b(sw, 0, 0.1, zb - 0.02, zf + 0.02, INK); b(sw, 0.1, 0.3, zb, zf, INK); b(sw, 0.3, 0.7, -td / 2, td / 2, rgb("#F4F1EA"));
      b(sw, 0.3, 0.34, zf - 0.45, zf - 0.25, INK); b(0.07, 0.34, 0.4, zf - 0.4, zf - 0.3, rgb("#E2B33C")); return 0.7;
    case 14: { // rain boots
      const yellow = rgb("#FFC53D");
      b(sw, 0, 0.1, zb - 0.02, zf + 0.02, shade(yellow, 0.6)); b(sw, 0.1, 0.4, zb, zf, yellow); b(sw, 0.4, 1.0, zb, td / 2 + 0.02, yellow);
      b(sw + 0.02, 1.0, 1.08, zb - 0.02, td / 2 + 0.04, shade(yellow, 1.3)); return 1.08;
    }
    case 15: { // bunny slippers
      const fluff = rgb("#F7F4F1"), pinkIn = rgb("#FF9DB5");
      b(sw + 0.03, 0, 0.3, zb - 0.03, zf + 0.1, fluff);
      for (const dx of [-0.2, 0.06]) p.push(
        box(cx + dx, cx + dx + 0.14, 0.3, 0.7, zf - 0.3, zf - 0.18, fluff), box(cx + dx + 0.03, cx + dx + 0.11, 0.34, 0.62, zf - 0.18, zf - 0.15, pinkIn));
      return 0.3;
    }
    case 16: { // combat boots
      const cream = rgb("#EDE6D6");
      b(sw + 0.02, 0, 0.18, zb - 0.04, zf + 0.04, rgb("#2B2E33")); b(sw, 0.18, 0.45, zb, zf, INK); b(sw, 0.45, 0.9, zb, td / 2 + 0.02, INK);
      b(0.09, 0.45, 0.9, td / 2 + 0.02, td / 2 + 0.05, cream); b(0.09, 0.18, 0.45, zf, zf + 0.03, cream); return 0.9;
    }
    case 17: // ballet flats with ankle ribbons
      b(sw, 0, 0.06, zb, zf, rgb("#F2E6DA")); b(sw, 0.06, 0.2, zb, zf, top); b(sw, 0.2, 0.28, -td / 2, td / 2, shade(top, 0.85)); return 0.28;
    default: b(sw, 0, 0.1, zb - 0.02, zf + 0.02, top); b(sw, 0.1, 0.4, zb, zf, rgb("#F4F3EE")); return 0.4;
  }
}

/** A bow tie at the collar. */
function bowTie(B: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB) => void, tf: number, hex: string) {
  const c = rgb(hex), dk = shade(c, 0.7);
  B(-0.3, -0.06, 3.68, 3.96, tf, tf + 0.07, c); B(0.06, 0.3, 3.68, 3.96, tf, tf + 0.07, c); B(-0.07, 0.07, 3.72, 3.92, tf, tf + 0.1, dk);
}

function build(cfg: AvatarConfig): Part[] {
  const skin = rgb(SKIN_TONES[cfg.skin]);
  const hair = rgb(HAIR_COLORS[cfg.hairColor]);
  const top = rgb(SHIRT_COLORS[cfg.shirt]);
  const bottomC = rgb(PANTS_COLORS[cfg.pants]);
  const fem = cfg.body === 1;
  const masc = cfg.body === 0;
  const tw = fem ? 1.75 : masc ? 2.1 : 1.9;
  const td = fem ? 0.95 : 1.05;
  const armW = fem ? 0.8 : masc ? 0.98 : 0.88;
  const legW = fem ? 0.86 : masc ? 0.98 : 0.92;
  const legX = legW / 2 + 0.035, legHw = legW / 2 + 0.02;
  const armX = armXOf(cfg);
  const shoulderY = 3.95, headY = 4.62;
  const tf = td / 2, tb = -td / 2;
  const parts: Part[] = [];
  const sparkleGown = cfg.top === 23;
  const gown = cfg.top === 16 || sparkleGown;
  const dress = cfg.top === 5 || gown;
  const scarf = wears(cfg, 19) || wears(cfg, 23) || wears(cfg, 24);
  const B = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB) => parts.push(box(x0, x1, y0, y1, z0, z1, c));

  // ---- legs, shoes and bottoms ----
  for (const side of [-1, 1]) {
    const cx = side * legX;
    const leg = (hw: number, y0: number, y1: number, d: number, c: RGB) => B(cx - hw, cx + hw, y0, y1, -d / 2, d / 2, c);
    const st = shoes(parts, cfg.shoes, cx, legW, td, top, skin);
    let skinTop = st;
    if (gown) skinTop = st; // legs stay hidden under the skirt
    else if (dress) skinTop = 1.0;
    else switch (cfg.bottom) {
      case 1: skinTop = 1.0; leg(legHw, 1.0, 2.0, td + 0.04, bottomC); break;
      case 2: case 11: case 14: skinTop = 1.3; break; // skirts (flare added below)
      case 3: leg(legHw, st, st + 0.14, td + 0.06, shade(bottomC, 0.7)); leg(legHw, st + 0.14, 2.0, td, bottomC); break;
      case 4:
        leg(legHw, st, st + 0.12, td + 0.04, shade(bottomC, 0.75)); leg(legHw, st + 0.12, 2.0, td, bottomC);
        B(cx - legW * 0.35, cx + legW * 0.35, 1.1, 1.5, tf, tf + 0.07, shade(bottomC, 0.82));
        B(cx - legW * 0.35, cx + legW * 0.35, 1.5, 1.62, tf, tf + 0.09, shade(bottomC, 0.65));
        break;
      case 5: leg(legW / 2 + 0.01, st, 2.0, td * 0.97, shade(bottomC, 0.92)); break;
      case 6: skinTop = 1.3; break;
      case 7: skinTop = 0.9; leg(legHw, 0.9, 1.0, td + 0.04, shade(bottomC, 0.8)); leg(legHw, 1.0, 2.0, td + 0.04, bottomC); break;
      case 8:
        leg(legHw, st, 2.0, td, bottomC);
        B(cx - 0.04, cx + 0.04, st, 2.0, td / 2, td / 2 + 0.02, shade(bottomC, 0.72));
        break;
      case 9: skinTop = 1.3; break;
      case 10:
        leg(legHw, st, 2.0, td, bottomC);
        B(cx - 0.04, cx + 0.04, st, 2.0, td / 2, td / 2 + 0.02, shade(bottomC, 1.9));
        B(cx + side * legX, cx + side * (legX + 0.025), st, 2.0, -td * 0.2, td * 0.2, rgb("#3A3F46"));
        break;
      case 12: // fringe shorts: frayed hem
        skinTop = 0.8; leg(legHw, 1.0, 2.0, td + 0.04, bottomC);
        for (let k = 0; k < 4; k++) {
          const x0 = cx - legX + 0.03 + (k * (legX * 2 - 0.06)) / 4;
          B(x0, x0 + 0.17, 0.8, 1.0, -td / 2 - 0.02, td / 2 + 0.02, k % 2 === 0 ? shade(bottomC, 0.85) : bottomC);
        }
        break;
      case 13: // flare jeans
        B(side > 0 ? cx - legX : cx - legX - 0.12, side > 0 ? cx + legX + 0.12 : cx + legX, st, st + 0.5, -td / 2 - 0.1, td / 2 + 0.1, shade(bottomC, 0.9));
        leg(legHw, st + 0.5, 2.0, td, bottomC);
        break;
      case 15: // wide-leg trousers
        B(side > 0 ? cx - legX : cx - legX - 0.15, side > 0 ? cx + legX + 0.15 : cx + legX, st, 2.0, -td / 2 - 0.12, td / 2 + 0.12, bottomC);
        B(cx - 0.03, cx + 0.03, st, 2.0, td / 2 + 0.12, td / 2 + 0.14, shade(bottomC, 0.72));
        break;
      case 16: { // biker shorts: tight, with a side stripe
        skinTop = 1.0; leg(legW / 2 + 0.01, 1.0, 2.0, td * 0.97, shade(bottomC, 0.92));
        const a = cx + side * (legW / 2 + 0.01), c = cx + side * (legW / 2 + 0.035);
        B(Math.min(a, c), Math.max(a, c), 1.0, 2.0, -0.2, 0.2, WHITE);
        break;
      }
      default: leg(legHw, st, 2.0, td, bottomC);
    }
    if (skinTop > st) leg(legW / 2, st, skinTop, td * 0.95, skin);
  }
  if (gown) {
    // A full ball-gown skirt in three tiers, lace hem and a short train.
    const goldTrim = rgb("#E8C45A"), lace = sparkleGown ? goldTrim : shade(top, 0.9);
    for (const [y0, y1, extra] of [[1.3, 2.0, 0.55], [0.8, 1.3, 1.0], [0.28, 0.8, 1.45]]) {
      const w = (tw + extra) / 2, d = (td + extra * 0.8) / 2;
      B(-w, w, y0, y1, -d, d, top);
      B(-w - 0.02, w + 0.02, y0, y0 + 0.07, -d - 0.02, d + 0.02, lace);
      if (sparkleGown) for (let i = 0; i < 5; i++) {
        const ym = (y0 + y1) / 2 + 0.04, x = -w * 0.8 + i * (w * 1.6 / 4), c = i % 2 === 0 ? shade(top, 1.6) : goldTrim;
        B(x - 0.06, x + 0.06, ym - 0.06, ym + 0.06, d, d + 0.03, c); B(x - 0.06, x + 0.06, ym - 0.06, ym + 0.06, -d - 0.03, -d, c);
      }
    }
    const dw = (tw + 1.45) / 2, dd = (td + 1.16) / 2;
    B(-dw * 0.7, dw * 0.7, 0.28, 0.8, -dd - 0.7, -dd, top);
    B(-dw * 0.7, dw * 0.7, 0.28, 0.35, -dd - 0.7, -dd, lace);
  } else if (dress) {
    const w = (tw + 0.55) / 2, d = (td + 0.45) / 2; B(-w, w, 1.0, 2.0, -d, d, top);
  } else if (cfg.bottom === 2) {
    const w = (tw + 0.4) / 2, d = (td + 0.35) / 2; B(-w, w, 1.3, 2.0, -d, d, bottomC);
  } else if (cfg.bottom === 11) {
    // Glitter skirt: shiny hem band and scattered sequins.
    const w = (tw + 0.4) / 2, d = (td + 0.35) / 2, glint = shade(bottomC, 1.7);
    B(-w - 0.02, w + 0.02, 1.3, 1.4, -d - 0.02, d + 0.02, glint); B(-w, w, 1.4, 2.0, -d, d, bottomC);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) {
      const x = -w * 0.8 + (i + (r % 2 === 0 ? 0 : 0.5)) * (w * 1.6 / 5), y = 1.5 + r * 0.25, c = (i + r) % 2 === 0 ? glint : shade(bottomC, 0.7);
      B(x - 0.06, x + 0.06, y, y + 0.12, d, d + 0.03, c); B(x - 0.06, x + 0.06, y, y + 0.12, -d - 0.03, -d, c);
    }
  } else if (cfg.bottom === 14) {
    // Tutu: three frilly layers.
    for (const [y0, y1, extra, k] of [[1.72, 2.0, 0.3, 1.0], [1.5, 1.72, 0.55, 1.12], [1.3, 1.5, 0.8, 1.24]]) {
      const w = (tw + extra) / 2, d = (td + extra * 0.85) / 2; B(-w, w, y0, y1, -d, d, shade(bottomC, k));
    }
  } else if (cfg.bottom === 6) {
    let w = (tw + 0.3) / 2, d = (td + 0.25) / 2;
    B(-w, w, 1.65, 2.0, -d, d, bottomC);
    w = (tw + 0.6) / 2; d = (td + 0.5) / 2;
    B(-w, w, 1.3, 1.65, -d, d, shade(bottomC, 0.88));
  } else if (cfg.bottom === 9) {
    const w = (tw + 0.5) / 2, d = (td + 0.4) / 2, light = shade(bottomC, 1.35);
    B(-w, w, 1.3, 2.02, -d, d, bottomC);
    for (let i = 0; i < 6; i++) {
      const x = -w + (i + 0.5) * (2 * w / 6);
      B(x - 0.03, x + 0.03, 1.3, 2.02, d, d + 0.025, light);
      B(x - 0.03, x + 0.03, 1.3, 2.02, -d - 0.025, -d, light);
    }
    B(-w, w, 1.55, 1.62, d, d + 0.025, light);
    B(-w, w, 1.82, 1.89, d, d + 0.025, light);
  }

  // ---- torso ----
  const torso = (y0: number, y1: number, w: number, c: RGB, dd = 0) => B(-w / 2, w / 2, y0, y1, tb - dd, tf + dd, c);
  const frame = (y0: number, y1: number, hw: number, hd: number, t: number, c: RGB) => {
    B(-hw - t, hw + t, y0, y1, hd, hd + t, c); B(-hw - t, hw + t, y0, y1, -hd - t, -hd, c);
    B(hw, hw + t, y0, y1, -hd, hd, c); B(-hw - t, -hw, y0, y1, -hd, hd, c);
  };
  const lowW = fem ? tw - 0.22 : tw;
  switch (cfg.top) {
    case 3: for (let i = 0; i < 5; i++) { const y0 = 2.0 + i * 0.4; torso(y0, y0 + 0.4, tw, i % 2 === 0 ? top : CREAM); } break;
    case 7: torso(2.0, 3.0, lowW, skin); torso(3.0, 4.0, tw, top); break;
    case 10: for (let i = 0; i < 4; i++) torso(2.0 + i * 0.5, 2.5 + i * 0.5, tw, i % 2 === 0 ? top : shade(top, 0.88), i % 2 === 0 ? 0 : 0.05); break;
    default:
      if (fem) { torso(2.0, 3.0, lowW, top); torso(3.0, 4.0, tw, top); } else torso(2.0, 4.0, tw, top);
  }
  switch (cfg.top) {
    case 1:
      if (!scarf) {
        B(-tw * 0.31, tw * 0.31, 3.75, 4.06, tb - 0.3, tb, shade(top, 0.82));
        for (const s of [-1, 1]) B(s * 0.195 - 0.035, s * 0.195 + 0.035, 3.35, 3.95, tf, tf + 0.05, WHITE);
      }
      B(-tw * 0.31, tw * 0.31, 2.3, 2.8, tf, tf + 0.06, shade(top, 0.82));
      break;
    case 2:
      B(-tw * 0.15, tw * 0.15, 2.0, 4.0, tf, tf + 0.025, CREAM);
      B(-0.04, 0.04, 2.0, 4.0, tf + 0.025, tf + 0.075, shade(top, 0.6));
      if (!scarf) for (const s of [-1, 1]) {
        const x0 = s > 0 ? tw * 0.15 : -tw * 0.45, x1 = s > 0 ? tw * 0.45 : -tw * 0.15;
        B(x0, x1, 3.55, 4.0, tf, tf + 0.06, shade(top, 0.78));
      }
      break;
    case 5: frame(2.05, 2.19, tw / 2, td / 2, 0.035, shade(top, 0.7)); break;
    case 6: {
      const strapTop = scarf ? 3.6 : 4.0;
      B(-tw * 0.31, tw * 0.31, 2.0, 3.3, tf, tf + 0.05, bottomC);
      B(-tw * 0.18, tw * 0.18, 2.45, 2.8, tf + 0.05, tf + 0.1, shade(bottomC, 0.8));
      for (const s of [-1, 1]) {
        const xc = s * tw * 0.22;
        B(xc - 0.1, xc + 0.1, 3.3, strapTop, tf, tf + 0.05, bottomC);
        B(xc - 0.1, xc + 0.1, 3.3, strapTop, tb - 0.05, tb, bottomC);
      }
      B(-tw * 0.31, tw * 0.31, 2.0, 3.3, tb - 0.05, tb, bottomC);
      break;
    }
    case 8:
      frame(2.0, 2.2, tw / 2, td / 2, 0.04, shade(top, 0.85));
      if (!scarf) frame(3.82, 4.0, tw / 2, td / 2, 0.05, shade(top, 0.85));
      break;
    case 9:
      if (!scarf) {
        B(-tw * 0.4, tw * 0.4, 3.45, 4.0, tb - 0.045, tb, NAVY);
        for (const s of [-1, 1]) {
          const x0 = s > 0 ? 0.1 : -tw * 0.42, x1 = s > 0 ? tw * 0.42 : -0.1;
          B(x0, x1, 3.5, 4.0, tf, tf + 0.045, NAVY);
        }
        const red = rgb("#E5484D");
        B(-0.12, 0.12, 3.45, 3.7, tf + 0.045, tf + 0.1, red);
        B(-0.13, -0.02, 3.0, 3.45, tf + 0.045, tf + 0.08, red);
        B(0.02, 0.13, 3.0, 3.45, tf + 0.045, tf + 0.08, red);
      }
      break;
    case 11: {
      const w = tw / 2 + 0.05, d = td / 2 + 0.05, hem = 0.95, dk = shade(top, 0.72);
      B(-w, -0.03, hem, 2.02, d - 0.07, d, top); B(0.03, w, hem, 2.02, d - 0.07, d, top);
      B(-w, w, hem, 2.02, -d, -d + 0.07, top); B(w - 0.07, w, hem, 2.02, -d + 0.07, d - 0.07, top);
      B(-w, -w + 0.07, hem, 2.02, -d + 0.07, d - 0.07, top);
      B(-w, -0.03, hem, hem + 0.1, d - 0.07, d + 0.02, dk); B(0.03, w, hem, hem + 0.1, d - 0.07, d + 0.02, dk);
      B(-w, w, hem, hem + 0.1, -d - 0.02, -d + 0.07, dk);
      B(-0.03, 0.03, hem, 2.02, d - 0.07, d - 0.01, shade(top, 0.45));
      if (!scarf) {
        for (const s of [-1, 1]) B(s > 0 ? 0.05 : -tw * 0.47, s > 0 ? tw * 0.47 : -0.05, 3.25, 4.02, tf, tf + 0.07, dk);
        B(-tw * 0.42, tw * 0.42, 3.9, 4.14, tb - 0.1, tb, dk);
      }
      for (const y of [2.35, 2.85]) for (const s of [-1, 1]) B(s * 0.3 - 0.05, s * 0.3 + 0.05, y, y + 0.1, tf + 0.07, tf + 0.12, INK);
      break;
    }
    case 12: {
      const dk = shade(top, 0.7);
      B(-tw * 0.17, tw * 0.17, 2.0, 4.0, tf, tf + 0.03, WHITE);
      for (const s of [-1, 1]) {
        B(s > 0 ? tw * 0.17 : -tw * 0.45, s > 0 ? tw * 0.45 : -tw * 0.17, 2.0, 4.0, tf, tf + 0.045, top);
        if (!scarf) B(s > 0 ? tw * 0.17 : -tw * 0.4, s > 0 ? tw * 0.4 : -tw * 0.17, 3.1, 4.0, tf + 0.045, tf + 0.09, dk);
      }
      if (!scarf) {
        const tie = rgb("#3A1F2B");
        B(-0.1, 0.1, 3.68, 3.9, tf + 0.03, tf + 0.08, tie); B(-0.075, 0.075, 2.55, 3.68, tf + 0.03, tf + 0.07, tie);
      }
      B(-tw / 2, tw / 2, 2.0, 2.3, tf, tf + 0.06, dk); B(-tw / 2, tw / 2, 2.0, 2.3, tb - 0.06, tb, dk);
      break;
    }
    case 13: {
      const dk = shade(top, 0.78), red = rgb("#D6453D"), gold = rgb("#E2B33C");
      B(-tw * 0.2, tw * 0.2, 2.0, 4.0, tf, tf + 0.03, WHITE);
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? tw * 0.2 : -tw * 0.46, x1 = s > 0 ? tw * 0.46 : -tw * 0.2;
        B(x0, x1, 2.0, 4.0, tf, tf + 0.045, top);
        if (!scarf) B(x0, x1, 3.45, 4.0, tf + 0.045, tf + 0.09, dk);
      }
      if (!scarf) { B(-0.22, 0.22, 3.5, 3.78, tf + 0.03, tf + 0.1, red); B(-0.1, 0.1, 2.85, 3.5, tf + 0.03, tf + 0.08, red); }
      B(tw * 0.22, tw * 0.46, 3.0, 3.28, tf + 0.045, tf + 0.09, gold);
      B(-tw / 2, tw / 2, 2.0, 2.2, tf, tf + 0.05, dk);
      break;
    }
    case 15: {
      const satin = shade(top, 2.2);
      B(-tw * 0.17, tw * 0.17, 2.0, 4.0, tf, tf + 0.03, WHITE);
      for (const s of [-1, 1]) {
        B(s > 0 ? tw * 0.17 : -tw * 0.45, s > 0 ? tw * 0.45 : -tw * 0.17, 2.0, 4.0, tf, tf + 0.045, top);
        B(s > 0 ? tw * 0.17 : -tw * 0.36, s > 0 ? tw * 0.36 : -tw * 0.17, 2.7, 3.95, tf + 0.045, tf + 0.085, satin);
      }
      B(-tw / 2, tw / 2, 2.0, 2.28, tf, tf + 0.07, rgb("#8E1E3A"));
      for (const y of [2.55, 2.85, 3.15]) B(-0.03, 0.03, y, y + 0.06, tf + 0.03, tf + 0.07, WHITE);
      B(-tw / 2, -0.03, 1.1, 2.0, tb - 0.1, tb, top); B(0.03, tw / 2, 1.1, 2.0, tb - 0.1, tb, top);
      B(-tw * 0.4, -tw * 0.22, 3.2, 3.38, tf + 0.045, tf + 0.1, WHITE);
      B(tw * 0.24, tw * 0.38, 3.35, 3.55, tf + 0.085, tf + 0.16, rgb("#FF5C84"));
      B(tw * 0.28, tw * 0.34, 3.23, 3.35, tf + 0.085, tf + 0.12, rgb("#3E9B5E"));
      if (!scarf) bowTie(B, tf, "#14161A");
      break;
    }
    case 16: {
      const lace = shade(top, 0.88), sash = rgb("#E7B8C8");
      B(-tw * 0.38, tw * 0.38, 3.55, 3.95, tf, tf + 0.04, skin);
      for (let i = 0; i < 5; i++) { const x = -tw * 0.34 + i * (tw * 0.68 / 4); B(x - 0.05, x + 0.05, 2.2, 3.55, tf, tf + 0.035, lace); }
      frame(2.0, 2.22, tw / 2, td / 2, 0.04, sash);
      B(-0.1, 0.1, 2.0, 2.22, tf + 0.04, tf + 0.1, shade(sash, 0.85));
      B(-0.36, -0.08, 1.98, 2.3, tb - 0.1, tb, sash); B(0.08, 0.36, 1.98, 2.3, tb - 0.1, tb, sash);
      break;
    }
    case 17: {
      const rib = CREAM, gold = rgb("#E2B33C");
      B(-tw / 2, tw / 2, 2.0, 2.25, tb - 0.04, tf + 0.04, rib);
      B(-0.02, 0.02, 2.25, 3.95, tf, tf + 0.05, shade(top, 0.7));
      for (const y of [2.5, 2.95, 3.4]) B(-0.06, 0.06, y, y + 0.1, tf + 0.05, tf + 0.08, gold);
      B(tw * 0.14, tw * 0.4, 3.1, 3.55, tf, tf + 0.07, rib);
      B(tw * 0.2, tw * 0.34, 3.2, 3.45, tf + 0.07, tf + 0.1, top);
      if (!scarf) B(-tw * 0.4, tw * 0.4, 3.9, 4.08, tb - 0.04, tf + 0.04, rib);
      break;
    }
    case 18: { // cozy cardigan: open front over a tee, buttons, pockets
      const dk = shade(top, 0.8);
      B(-tw * 0.16, tw * 0.16, 2.0, 4.0, tf, tf + 0.03, CREAM);
      for (const s of [-1, 1]) {
        B(s > 0 ? tw * 0.16 : -tw * 0.45, s > 0 ? tw * 0.45 : -tw * 0.16, 2.0, 4.0, tf, tf + 0.05, top);
        B(s > 0 ? tw * 0.16 : -tw * 0.16 - 0.07, s > 0 ? tw * 0.16 + 0.07 : -tw * 0.16, 2.0, 4.0, tf + 0.05, tf + 0.08, dk);
      }
      for (const y of [2.4, 2.9, 3.4]) B(tw * 0.26, tw * 0.26 + 0.1, y, y + 0.1, tf + 0.05, tf + 0.09, rgb("#7A5230"));
      B(-tw * 0.43, -tw * 0.22, 2.15, 2.55, tf + 0.05, tf + 0.09, dk);
      B(-tw / 2, tw / 2, 2.0, 2.18, tb - 0.04, tb, dk); B(tw / 2, tw / 2 + 0.04, 2.0, 2.18, tb, tf, dk); B(-tw / 2 - 0.04, -tw / 2, 2.0, 2.18, tb, tf, dk);
      break;
    }
    case 19: { // sparkle bodysuit: sequin grid, gold trim
      frame(2.0, 2.14, tw / 2, td / 2, 0.035, GOLD);
      const cell = tw * 0.84 / 6;
      for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
        const x0 = -tw * 0.42 + i * cell, y0 = 2.28 + r * 0.4, c = shade(top, (r + i) % 2 === 0 ? 1.55 : 0.78);
        B(x0, x0 + cell, y0, y0 + 0.2, tf, tf + 0.03, c); B(x0, x0 + cell, y0, y0 + 0.2, tb - 0.03, tb, c);
      }
      break;
    }
    case 20: // era jacket: sequin blazer, shoulder pads, gold buttons
      B(-tw * 0.17, tw * 0.17, 2.0, 4.0, tf, tf + 0.03, INK);
      for (const s of [-1, 1]) {
        [1.3, 1.0, 0.85].forEach((k, i) => {
          const a = tw * (0.17 + i * 0.093), z = tw * (0.17 + (i + 1) * 0.093), x0 = s > 0 ? a : -z, x1 = s > 0 ? z : -a;
          B(x0, x1, 2.0, 4.0, tf, tf + 0.045, shade(top, k)); B(x0, x1, 2.0, 4.0, tb - 0.045, tb, shade(top, k));
        });
        if (!scarf) B(s > 0 ? tw * 0.17 : -tw * 0.4, s > 0 ? tw * 0.4 : -tw * 0.17, 3.3, 4.0, tf + 0.045, tf + 0.09, shade(top, 0.7));
        B(s > 0 ? tw / 2 : -tw / 2 - armW - 0.04, s > 0 ? tw / 2 + armW + 0.04 : -tw / 2, 3.96, 4.1, -0.5, 0.5, top);
      }
      for (const y of [2.4, 2.8]) B(tw * 0.3, tw * 0.3 + 0.1, y, y + 0.1, tf + 0.045, tf + 0.09, GOLD);
      break;
    case 21: { // bracelet tee: a row of letter beads across the chest
      const beads = ["#FF7EB6", "#E8C45A", "#6CCBFF", "#FFFFFF", "#B69CFF", "#4FD08C", "#FF8A65"].map(rgb), cell = tw * 0.84 / 7;
      for (let i = 0; i < 7; i++) { const x0 = -tw * 0.42 + i * cell; B(x0, x0 + cell - 0.02, 3.2, 3.5, tf, tf + 0.06, beads[i]); }
      for (let i = 0; i < 3; i++) { const x0 = -tw * 0.21 + i * (tw * 0.42 / 3); B(x0, x0 + tw * 0.42 / 3 - 0.02, 2.8, 3.05, tf, tf + 0.05, beads[(i * 2 + 1) % 7]); }
      break;
    }
    case 22: { // fringe vest over a tee
      const dk = shade(top, 0.75);
      B(-tw * 0.3, tw * 0.3, 3.0, 4.0, tf, tf + 0.03, CREAM);
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? tw * 0.3 : -tw * 0.5 - 0.02, x1 = s > 0 ? tw * 0.5 + 0.02 : -tw * 0.3;
        B(x0, x1, 3.0, 4.0, tf, tf + 0.045, top); B(x0, x1, 3.0, 3.1, tf + 0.045, tf + 0.08, dk);
        for (const x of [0.22, 0.5, 0.78]) { B(s * x - 0.05, s * x + 0.05, 1.62, 2.0, tf, tf + 0.05, dk); B(s * x - 0.05, s * x + 0.05, 1.62, 2.0, tb - 0.05, tb, dk); }
      }
      B(-0.07, 0.07, 3.35, 3.5, tf + 0.045, tf + 0.09, GOLD);
      break;
    }
    case 23: // sequin gown: sweetheart bodice, glittering columns
      B(-tw * 0.38, tw * 0.38, 3.55, 3.95, tf, tf + 0.04, skin);
      for (let i = 0; i < 6; i++) { const x = -tw * 0.35 + i * (tw * 0.7 / 5); B(x - 0.06, x + 0.06, 2.2, 3.55, tf, tf + 0.035, shade(top, i % 2 === 0 ? 1.5 : 0.8)); }
      frame(2.0, 2.22, tw / 2, td / 2, 0.04, GOLD);
      break;
    case 24: // flannel: plaid bands, collar and buttons
      for (const y of [2.4, 2.95, 3.5]) frame(y, y + 0.14, tw / 2, td / 2, 0.025, shade(top, 0.7));
      if (!scarf) {
        for (const s of [-1, 1]) B(s > 0 ? 0.02 : -tw * 0.38, s > 0 ? tw * 0.38 : -0.02, 3.74, 4.0, tf, tf + 0.05, shade(top, 0.82));
        B(-tw * 0.4, tw * 0.4, 3.74, 4.0, tb - 0.05, tb, shade(top, 0.82));
      }
      for (const [y0, y1] of [[2.1, 2.35], [2.6, 2.9], [3.1, 3.4]]) B(-0.04, 0.04, y0, y1, tf, tf + 0.04, CREAM);
      break;
    case 25: // polo: collar flaps, placket and buttons
      if (!scarf) {
        for (const s of [-1, 1]) B(s > 0 ? 0.02 : -tw * 0.4, s > 0 ? tw * 0.4 : -0.02, 3.72, 4.0, tf, tf + 0.05, CREAM);
        B(-tw * 0.4, tw * 0.4, 3.72, 4.0, tb - 0.05, tb, CREAM);
      }
      B(-0.07, 0.07, 3.2, 3.72, tf, tf + 0.03, shade(top, 0.8));
      for (const y of [3.28, 3.5]) B(-0.03, 0.03, y, y + 0.07, tf + 0.03, tf + 0.06, CREAM);
      break;
    case 26: { // ruffle blouse: frilly neckline and hem, bow
      const fr = shade(top, 1.25);
      if (!scarf) {
        B(-tw * 0.46, tw * 0.46, 3.65, 4.0, tf, tf + 0.08, fr); B(-tw * 0.46, tw * 0.46, 3.65, 4.0, tb - 0.08, tb, fr);
        B(-0.14, 0.14, 3.35, 3.65, tf, tf + 0.1, shade(top, 0.75));
      }
      frame(2.0, 2.22, tw / 2, td / 2, 0.06, fr);
      break;
    }
    case 27: // turtleneck: cable ribs and a folded collar
      for (let i = 0; i < 5; i++) { const x = -tw * 0.36 + i * (tw * 0.72 / 4); B(x - 0.05, x + 0.05, 2.15, 3.7, tf, tf + 0.03, shade(top, 0.86)); }
      frame(2.0, 2.14, tw / 2, td / 2, 0.04, shade(top, 0.8));
      if (!scarf) frame(3.72, 4.02, tw / 2, td / 2, 0.06, shade(top, 0.9));
      break;
    case 28: // track jacket: zip, side stripes, chest logo
      B(-tw * 0.15, tw * 0.15, 2.0, 4.0, tf, tf + 0.025, CREAM); B(-0.04, 0.04, 2.0, 4.0, tf + 0.025, tf + 0.075, shade(top, 0.6));
      B(tw * 0.19, tw * 0.36, 3.2, 3.45, tf, tf + 0.04, WHITE);
      B(tw / 2, tw / 2 + 0.03, 2.0, 4.0, -0.25, 0.25, WHITE); B(-tw / 2 - 0.03, -tw / 2, 2.0, 4.0, -0.25, 0.25, WHITE);
      if (!scarf) B(-tw * 0.35, tw * 0.35, 3.9, 4.1, tb - 0.04, tf + 0.04, shade(top, 0.85));
      break;
    case 29: // heart sweater
      frame(2.0, 2.2, tw / 2, td / 2, 0.04, shade(top, 0.85));
      if (!scarf) frame(3.82, 4.0, tw / 2, td / 2, 0.05, shade(top, 0.85));
      for (const [x0, x1, y0, y1] of [[-0.4, -0.08, 3.4, 3.6], [0.08, 0.4, 3.4, 3.6], [-0.44, 0.44, 3.15, 3.4], [-0.3, 0.3, 2.95, 3.15], [-0.14, 0.14, 2.8, 2.95]])
        B(x0, x1, y0, y1, tf, tf + 0.04, rgb("#FF5C84"));
      break;
    case 30: { // kimono: crossed collar, wide sash, a long wrap to the shins
      const dk = shade(top, 0.72), hi = shade(top, 1.4), w = tw / 2 + 0.05, d = td / 2 + 0.05, hem = 0.42;
      B(-w, 0.06, hem, 2.02, d - 0.07, d, top); B(0.06, w, hem, 2.02, d - 0.09, d - 0.02, dk);
      B(-w, w, hem, 2.02, -d, -d + 0.07, top);
      B(w - 0.07, w, hem, 2.02, -d + 0.07, d - 0.09, top); B(-w, -w + 0.07, hem, 2.02, -d + 0.07, d - 0.07, top);
      for (const [x, y] of [[-0.55, 0.7], [-0.3, 1.2], [-0.62, 1.6]]) B(x, x + 0.16, y, y + 0.16, d, d + 0.03, hi);
      frame(2.0, 2.62, tw / 2, td / 2, 0.06, GOLD);
      B(-0.14, 0.14, 2.2, 2.42, tf + 0.06, tf + 0.11, dk);
      B(-0.4, 0.4, 2.1, 2.75, tb - 0.24, tb - 0.06, dk);
      if (!scarf) for (let i = 0; i < 5; i++) {
        const x = tw * 0.32 - i * 0.14, y0 = 3.72 - i * 0.24;
        B(x - 0.14, x, y0, y0 + 0.28, tf, tf + 0.05, CREAM);
        if (i < 3) B(-x, -x + 0.14, y0, y0 + 0.28, tf, tf + 0.05, CREAM);
      }
      for (const [x, y] of [[0.42, 2.9], [-0.7, 3.0], [0.6, 3.4]]) B(x, x + 0.16, y, y + 0.16, tf, tf + 0.03, hi);
      break;
    }
    case 31: { // happi coat: open front, bold collar, crest on the back
      const dk = shade(top, 0.6);
      B(-tw * 0.14, tw * 0.14, 2.0, 4.0, tf, tf + 0.025, CREAM);
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? tw * 0.14 : -tw * 0.27, x1 = s > 0 ? tw * 0.27 : -tw * 0.14;
        B(x0, x1, 2.0, 4.0, tf, tf + 0.06, dk); B(x0 + 0.05, x1 - 0.05, 2.9, 3.5, tf + 0.06, tf + 0.08, WHITE);
      }
      frame(2.38, 2.56, tw / 2, td / 2, 0.05, WHITE); frame(2.0, 2.14, tw / 2, td / 2, 0.04, WHITE);
      B(-0.45, 0.45, 2.8, 3.7, tb - 0.04, tb, WHITE); B(-0.28, 0.28, 2.97, 3.53, tb - 0.07, tb - 0.04, dk);
      break;
    }
    case 32: case 33: { // half a heart each: side by side they make a whole one
      const left = cfg.top === 32, edge = tw / 2;
      for (const [len, y0, y1] of [[0.5, 3.35, 3.55], [0.72, 3.1, 3.35], [0.72, 2.9, 3.1], [0.52, 2.72, 2.9], [0.32, 2.56, 2.72], [0.14, 2.42, 2.56]])
        B(left ? edge - len : -edge, left ? edge : -edge + len, y0, y1, tf, tf + 0.045, rgb("#FF4F7B"));
      if (!scarf) B(-tw * 0.31, tw * 0.31, 3.75, 4.06, tb - 0.3, tb, shade(top, 0.82));
      frame(2.0, 2.2, tw / 2, td / 2, 0.04, shade(top, 0.85));
      break;
    }
    case 34: { // pajamas: piping, buttons, pocket and little stars
      const hi = shade(top, 1.35);
      B(-0.04, 0.04, 2.0, 3.7, tf, tf + 0.03, WHITE);
      for (const y of [2.3, 2.75, 3.2]) B(0.07, 0.16, y, y + 0.09, tf, tf + 0.05, WHITE);
      if (!scarf) { B(0.04, tw * 0.4, 3.7, 4.0, tf, tf + 0.05, hi); B(-tw * 0.4, -0.04, 3.7, 4.0, tf, tf + 0.05, hi); }
      B(tw * 0.18, tw * 0.4, 3.0, 3.35, tf, tf + 0.04, hi);
      for (const [x, y] of [[-0.6, 2.4], [-0.35, 3.1], [0.45, 2.45]]) {
        B(x, x + 0.13, y, y + 0.13, tf, tf + 0.025, WHITE); B(x, x + 0.13, y, y + 0.13, tb - 0.025, tb, WHITE);
      }
      frame(2.0, 2.1, tw / 2, td / 2, 0.03, WHITE);
      break;
    }
    case 35: case 36: { // jerseys with a big number, front and back
      const px = 0.17, rows = cfg.top === 35 ? ["010", "110", "010", "010", "111"] : ["111", "001", "111", "100", "111"];
      rows.forEach((row, r) => [...row].forEach((on, i) => {
        if (on !== "1") return;
        const x = -1.5 * px + i * px, y = 3.35 - r * px;
        B(x, x + px, y, y + px, tf, tf + 0.04, WHITE); B(-x - px, -x, y, y + px, tb - 0.04, tb, WHITE);
      }));
      B(tw / 2, tw / 2 + 0.03, 2.0, 4.0, -0.2, 0.2, WHITE); B(-tw / 2 - 0.03, -tw / 2, 2.0, 4.0, -0.2, 0.2, WHITE);
      frame(2.0, 2.12, tw / 2, td / 2, 0.035, WHITE);
      break;
    }
    case 37: { // bear onesie: soft tummy, zip, tail (the hood sits with the head)
      const belly = shade(top, 1.35), dk = shade(top, 0.75);
      B(-tw * 0.3, tw * 0.3, 2.1, 3.4, tf, tf + 0.05, belly);
      B(-0.03, 0.03, 3.4, 4.0, tf, tf + 0.04, dk);
      B(-0.17, 0.17, 2.05, 2.4, tb - 0.24, tb, belly);
      if (!scarf) frame(3.8, 4.06, tw / 2, td / 2, 0.08, dk);
      break;
    }
    case 14: {
      const steel = rgb("#59616B"), steelHi = rgb("#7D8896"), gold = rgb("#D9A93A"), leather = rgb("#3A2A20");
      B(-tw * 0.43, tw * 0.43, 2.45, 3.95, tf, tf + 0.14, steel);
      B(-0.06, 0.06, 2.45, 3.95, tf + 0.14, tf + 0.18, steelHi);
      for (const s of [-1, 1]) for (const y of [2.7, 3.2, 3.7]) B(s * 0.35 - 0.05, s * 0.35 + 0.05, y, y + 0.1, tf + 0.14, tf + 0.19, gold);
      B(-tw * 0.43, tw * 0.43, 2.45, 3.95, tb - 0.12, tb, steel);
      frame(2.0, 2.2, tw / 2, td / 2, 0.06, leather);
      B(-0.16, 0.16, 2.0, 2.2, tf + 0.06, tf + 0.1, gold);
      for (const s of [-1, 1]) B(s > 0 ? tw / 2 - 0.12 : -tw / 2 - armW - 0.14, s > 0 ? tw / 2 + armW + 0.14 : -tw / 2 + 0.12, 3.97, 4.22, -0.6, 0.6, steel);
      B(-tw * 0.43, tw * 0.43, 1.2, 2.02, tf, tf + 0.1, steel);
      B(-tw * 0.43, tw * 0.43, 1.2, 2.02, tb - 0.1, tb, steel);
      B(-tw * 0.43, tw * 0.43, 1.2, 1.3, tf + 0.1, tf + 0.14, gold);
      break;
    }
  }

  if (wears(cfg, 28) && cfg.top !== 15) bowTie(B, tf, "#C62F4B");

  // ---- scarf (worn instead of any neck detail) ----
  if (wears(cfg, 19)) {
    const red = rgb("#D9534F");
    B(-tw / 2, tw / 2, 3.6, 4.06, tf, tf + 0.07, red);
    B(-tw / 2, tw / 2, 3.6, 4.06, tb - 0.07, tb, red);
    B(tw / 2, tw / 2 + 0.05, 3.95, 4.06, tb, tf, red);
    B(-tw / 2 - 0.05, -tw / 2, 3.95, 4.06, tb, tf, red);
    B(0.12, 0.42, 2.85, 3.6, tf + 0.07, tf + 0.13, shade(red, 0.85));
  }

  // ---- necklaces (hang a little off the chest so no top detail hides them) ----
  const nz = tf + 0.14;
  if (wears(cfg, 33)) {
    const heart = rgb("#FF4F7B");
    for (const [w, y] of [[0.36, 3.9], [0.24, 3.78], [0.12, 3.66]]) B(-w, w, y, y + 0.06, nz, nz + 0.03, GOLD);
    B(-0.12, -0.02, 3.5, 3.62, nz, nz + 0.05, heart); B(0.02, 0.12, 3.5, 3.62, nz, nz + 0.05, heart);
    B(-0.12, 0.12, 3.42, 3.5, nz, nz + 0.05, heart); B(-0.06, 0.06, 3.36, 3.42, nz, nz + 0.05, heart);
  }
  if (wears(cfg, 38)) for (let i = 0; i < 7; i++) {
    const x = -0.36 + i * 0.12, u = Math.abs(x / 0.36), y = 3.62 + 0.3 * u * u;
    B(x - 0.06, x + 0.06, y, y + 0.12, nz, nz + 0.07, rgb("#F7F3EA"));
  }

  // ---- arms ----
  let sleeves: [number, RGB][];
  switch (cfg.top) {
    case 0: case 6: case 7: sleeves = [[0.85, top]]; break;
    case 3: sleeves = [[0.4, top], [0.45, CREAM]]; break;
    case 1: case 2: sleeves = [[1.65, top]]; break;
    case 8: sleeves = [[1.49, top], [0.16, shade(top, 0.85)]]; break;
    case 9: sleeves = [[0.73, top], [0.12, NAVY]]; break;
    case 10: sleeves = [[0.55, top], [0.55, shade(top, 0.88)], [0.55, top]]; break;
    case 11: sleeves = [[1.5, top], [0.2, shade(top, 0.7)]]; break;
    case 12: sleeves = [[1.55, top], [0.14, WHITE]]; break;
    case 13: sleeves = [[1.65, top]]; break;
    case 14: sleeves = [[1.0, top], [0.65, rgb("#59616B")]]; break;
    case 15: sleeves = [[1.55, top], [0.14, WHITE]]; break;
    case 16: case 23: sleeves = [[0.3, top]]; break;
    case 18: sleeves = [[1.6, top], [0.2, shade(top, 0.8)]]; break;
    case 19: sleeves = [[0.25, shade(top, 1.3)]]; break;
    case 20: sleeves = [[0.5, top], [0.5, shade(top, 1.25)], [0.55, top], [0.14, GOLD]]; break;
    case 21: sleeves = [[0.85, top]]; break;
    case 22: sleeves = [[0.85, CREAM]]; break;
    case 24: sleeves = [[1.55, top], [0.1, shade(top, 0.7)]]; break;
    case 25: sleeves = [[0.75, top], [0.1, CREAM]]; break;
    case 26: sleeves = [[1.3, top], [0.3, shade(top, 1.25)], [0.14, top]]; break;
    case 27: sleeves = [[1.7, top], [0.2, shade(top, 0.85)]]; break;
    case 28: sleeves = [[1.0, top], [0.12, WHITE], [0.12, top], [0.12, WHITE], [0.3, top]]; break;
    case 29: sleeves = [[1.49, top], [0.16, shade(top, 0.85)]]; break;
    case 17: sleeves = [[1.5, CREAM], [0.2, top]]; break;
    case 30: sleeves = [[0.9, top], [0.5, shade(top, 0.92)], [0.12, CREAM]]; break;
    case 31: sleeves = [[1.05, top], [0.12, WHITE]]; break;
    case 32: case 33: case 37: sleeves = [[1.65, top], [0.12, shade(top, 0.82)]]; break;
    case 34: sleeves = [[1.5, top], [0.1, WHITE]]; break;
    case 35: case 36: sleeves = [[0.75, top], [0.12, WHITE]]; break;
    default: sleeves = [];
  }
  const armLen = 1.95;
  for (const side of [-1, 1]) {
    let y = shoulderY;
    const seg = (len: number, hw: number, hd: number, c: RGB) => {
      parts.push(box(side * armX - hw, side * armX + hw, y - len, y, -hd, hd, c, { arm: side }));
      y -= len;
    };
    for (const [len, c] of sleeves) seg(len, armW / 2 + 0.02, armW / 2 + 0.02, c);
    if (wears(cfg, 31)) { // friendship bracelets: three beaded bands near the wrist
      seg(armLen - (shoulderY - y) - 0.5, armW / 2, armW / 2, skin);
      for (const c of ["#FF7EB6", "#E8C45A", "#6CCBFF"]) seg(0.1, armW / 2 + 0.035, armW / 2 + 0.035, rgb(c));
      seg(0.2, armW / 2, armW / 2, skin);
    } else seg(armLen - (shoulderY - y), armW / 2, armW / 2, skin);
  }

  // ---- head, hair, accessories ----
  parts.push(box(-0.57, 0.57, headY - 0.56, headY + 0.56, -0.56, 0.56, skin, { head: true }));
  if (cfg.top === 37) { // the onesie's hood: down the back of the head, with round ears
    B(-0.66, 0.66, headY - 0.5, headY + 0.72, -0.78, -0.62, top);
    for (const s of [-1, 1]) {
      B(s * 0.46 - 0.2, s * 0.46 + 0.2, headY + 0.72, headY + 1.04, -0.72, -0.5, top);
      B(s * 0.46 - 0.11, s * 0.46 + 0.11, headY + 0.78, headY + 0.96, -0.5, -0.46, shade(top, 1.35));
    }
  }
  const full = hairOf(cfg, headY, hair, skin, tf);
  const hat = HAT_LINE.find(([a]) => wears(cfg, a));
  const hairParts = hat ? underHat(full, headY, hat[1]) : full;
  parts.push(...hairParts);
  for (let a = 1; a < ACCESSORIES.length; a++) if (wears(cfg, a)) parts.push(...accessoryOf(a, headY, top, hair, hairParts));

  // ---- chunky mufflers ----
  if (wears(cfg, 23) || wears(cfg, 24)) {
    const plaid = wears(cfg, 24), red = rgb("#C62B34"), dk = rgb("#1E1E24");
    const seg = (i: number) => (plaid ? (i % 2 === 0 ? red : dk) : i % 2 === 0 ? red : shade(red, 0.84));
    const w = tw / 2;
    for (let i = 0; i < 4; i++) { const x0 = -w + i * (2 * w / 4); B(x0, x0 + 2 * w / 4, 3.45, 3.85, tf, tf + 0.16, seg(i)); }
    for (let i = 0; i < 3; i++) { const x0 = -0.7 + i * (1.4 / 3); B(x0, x0 + 1.4 / 3, 3.85, 4.14, tf, tf + 0.22, seg(i + 1)); }
    for (let i = 0; i < 4; i++) { const x0 = -w + i * (2 * w / 4); B(x0, x0 + 2 * w / 4, 3.6, 4.1, tb - 0.16, tb, seg(i)); }
    B(w, w + 0.14, 3.95, 4.12, tb, tf, seg(1)); B(-w - 0.14, -w, 3.95, 4.12, tb, tf, seg(1));
    for (let i = 0; i < 3; i++) { const y0 = 2.3 + i * (1.15 / 3); B(0.08, 0.55, y0, y0 + 1.15 / 3, tf, tf + 0.14, seg(i)); }
    for (let i = 0; i < 3; i++) { const x0 = 0.1 + i * 0.15; B(x0, x0 + 0.1, 2.1, 2.3, tf, tf + 0.1, shade(red, 0.7)); }
  }

  // ---- sword through the chest ----
  if (wears(cfg, 26)) {
    const steel = rgb("#C9D6E3"), glow = rgb("#7FD3FF"), gold = rgb("#E0B040"), grip = rgb("#3B2A20");
    const sx = -0.3, cy = 3.0;
    B(sx - 0.1, sx, cy - 0.12, cy + 0.12, tb - 1.1, tb, steel);
    B(sx, sx + 0.1, cy - 0.12, cy + 0.12, tb - 1.1, tb, glow);
    B(sx - 0.1, sx + 0.1, cy - 0.12, cy + 0.12, tf, tf + 0.2, steel);
    B(sx - 0.45, sx + 0.45, cy - 0.07, cy + 0.07, tf + 0.2, tf + 0.34, gold);
    B(sx - 0.08, sx + 0.08, cy - 0.08, cy + 0.08, tf + 0.34, tf + 0.95, grip);
    B(sx - 0.15, sx + 0.15, cy - 0.15, cy + 0.15, tf + 0.95, tf + 1.12, gold);
  }

  // ---- things worn on the back ----
  const backItem = wears(cfg, 20) ? 20 : wears(cfg, 21) ? 21 : wears(cfg, 34) ? 34 : 0;
  if (backItem !== 0) {
    let bz = tb;
    const lo = backItem === 20 ? 2.3 : backItem === 34 ? 2.0 : 3.4, hi = backItem === 20 ? 3.75 : backItem === 34 ? 3.6 : 4.5;
    for (const q of parts) {
      if (q.arm || q.head) continue;
      if (q.y1 <= lo || q.y0 >= hi || q.x0 >= 1.4 || q.x1 <= -1.4) continue;
      if (q.z1 <= 0) bz = Math.min(bz, q.z0);
    }
    if (backItem === 20) {
      const bag = shade(top, 0.62);
      B(-0.45, 0.45, 2.3, 3.75, bz - 0.45, bz, bag);
      B(-0.3, 0.3, 2.45, 3.0, bz - 0.52, bz - 0.45, shade(bag, 0.8));
      for (const s of [-1, 1]) {
        const x0 = s > 0 ? 0.28 : -0.46, x1 = s > 0 ? 0.46 : -0.28;
        B(x0, x1, 2.4, 4.0, tf, tf + 0.04, shade(bag, 0.8));
        B(x0, x1, 4.0, 4.04, tb, tf, shade(bag, 0.8));
        B(x0, x1, 3.75, 4.0, tb - 0.04, tb, shade(bag, 0.8));
      }
    } else if (backItem === 34) { // guitar
      const wood = rgb("#C98A4B"), dark = rgb("#6B3F1E");
      B(-0.6, 0.6, 1.9, 2.8, bz - 0.4, bz, wood); B(-0.44, 0.44, 2.8, 3.4, bz - 0.4, bz, wood);
      B(-0.2, 0.2, 2.2, 2.6, bz - 0.44, bz - 0.4, dark); B(-0.3, 0.3, 1.9, 2.0, bz - 0.44, bz - 0.4, dark);
      B(0.3, 0.42, 3.4, 4.75, bz - 0.3, bz - 0.1, dark); B(0.26, 0.46, 4.75, 5.05, bz - 0.34, bz - 0.06, rgb("#2B1A0E"));
      for (let i = 0; i < 5; i++) { const x = -0.55 + i * 0.25, y = 3.9 - i * 0.38; B(x, x + 0.28, y - 0.12, y + 0.06, tf + 0.1, tf + 0.13, rgb("#3B2A20")); }
    } else {
      const white = rgb("#F7F5F2");
      for (const s of [-1, 1]) {
        const lx = (p: number, q: number) => (s > 0 ? p : -q), hx = (p: number, q: number) => (s > 0 ? q : -p);
        B(lx(0.25, 0.65), hx(0.25, 0.65), 3.4, 4.15, bz - 0.1, bz, white);
        B(lx(0.65, 1.05), hx(0.65, 1.05), 3.65, 4.4, bz - 0.1, bz, shade(white, 0.94));
        B(lx(1.05, 1.4), hx(1.05, 1.4), 3.9, 4.6, bz - 0.1, bz, shade(white, 0.88));
      }
    }
  }
  return parts;
}

/** Height of the hair above the head's centre at column (x, z). A bare head tops out at 0.56. */
function topAt(hair: Part[], hy: number, x: number, z: number): number {
  let t = 0.56;
  for (const q of hair) if (x >= q.x0 - 1e-6 && x <= q.x1 + 1e-6 && z >= q.z0 && z <= q.z1) t = Math.max(t, q.y1 - hy);
  return t;
}
/** Highest hair over a rectangle on the crown. */
function plateauOf(hair: Part[], hy: number, x0: number, x1: number, z0: number, z1: number): number {
  let t = 0.56;
  const n = 6;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    t = Math.max(t, topAt(hair, hy, x0 + (x1 - x0) * i / (n - 1), z0 + (z1 - z0) * j / (n - 1)));
  }
  return t;
}
/** Widest the hair gets sideways between heights y0 and y1 (relative to the head's centre). */
function sideReach(hair: Part[], hy: number, y0: number, y1: number): number {
  let w = 0.57;
  for (const q of hair) {
    if (q.y1 - hy < y0 || q.y0 - hy > y1) continue;
    w = Math.max(w, Math.abs(q.x1), Math.abs(q.x0));
  }
  return w;
}

/** Hats that sit down over the hair, and how low each one reaches. */
const HAT_LINE: [number, number][] = [[1, 0.42], [6, 0.42], [39, 0.42], [14, 0.56], [25, 0.56], [30, 0.56]];

/** The hair as it looks under a hat: pressed flat inside the crown and untouched below the brim,
 *  so a hat never leaves a bald patch. */
function underHat(hair: Part[], hy: number, line: number): Part[] {
  if (!hair.length) return hair;
  const out: Part[] = [];
  for (const q of hair) {
    if (q.y0 >= hy + 0.56 - 1e-6) continue;
    const sticksOut = Math.max(q.x1, -q.x0) > 0.635 || q.z1 > 0.625 || q.z0 < -0.69;
    const top = sticksOut ? line : 0.56;
    if (q.y0 >= hy + top - 1e-6) continue;
    out.push({ ...q, y1: Math.min(q.y1, hy + top) });
  }
  // A short fringe always shows below the brim.
  out.push(box(-0.6, 0.6, hy + 0.27, hy + 0.56, 0.56, 0.615, hair[0].color));
  return out;
}

function hairOf(cfg: AvatarConfig, hy: number, h: RGB, skin: RGB, tf: number): Part[] {
  const dark = shade(h, 0.85);
  const ct = 0.56;
  const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: { c?: RGB } = {}) =>
    box(x0, x1, hy + y0, hy + y1, z0, z1, o.c ?? h);
  const both = (make: (x0: number, x1: number) => Part, x0: number, x1: number) => [make(x0, x1), make(-x1, -x0)];
  const cap = (sides = true, back = true): Part[] => [
    b(-0.62, 0.62, 0.56, 0.70, -0.68, 0.62),
    ...(back ? [b(-0.62, 0.62, -0.2, ct, -0.68, -0.56)] : []),
    ...(sides ? both((a, c) => b(a, c, -0.1, ct, -0.56, 0.4, { c: dark }), 0.57, 0.63) : []),
    b(-0.6, 0.6, 0.36, 0.56, 0.56, 0.62),
  ];
  let list: Part[];
  switch (cfg.hair) {
    case 1: list = [...cap(), b(-0.6, 0.6, 0.70, 1.05, -0.62, 0.58)]; break;
    case 2: list = [
      ...cap(false, false), b(-0.65, 0.65, -1.55, ct, -0.68, -0.56),
      ...both((a, c) => b(a, c, -0.62, ct, -0.56, 0.56), 0.57, 0.77),
      ...both((a, c) => b(a, c, -1.35, -0.62, tf, tf + 0.18), 0.57, 0.77),
    ]; break;
    case 3: list = []; break;
    case 4: list = [
      ...cap(false, false), b(-0.72, 0.72, -0.62, ct, -0.74, -0.56),
      ...both((a, c) => b(a, c, -0.62, ct, -0.56, 0.45), 0.57, 0.72),
    ]; break;
    case 5: list = [...cap(), b(-0.15, 0.15, 0.2, 0.5, -0.92, -0.68, { c: dark }), b(-0.17, 0.17, -1.0, 0.2, -0.92, -0.68)]; break;
    case 6: list = [...cap(), b(-0.28, 0.28, 0.70, 1.2, -0.38, 0.18)]; break;
    case 7: list = [
      b(-0.83, 0.83, 0.56, 1.05, -0.9, 0.7), b(-0.83, 0.83, 0.3, 0.56, 0.56, 0.7),
      b(-0.83, 0.83, -0.25, ct, -0.9, -0.56), ...both((a, c) => b(a, c, -0.25, ct, -0.56, 0.56), 0.57, 0.83),
    ]; break;
    case 8: {
      const c = mix(skin, h, 0.45); // stubble at the sides
      list = [
        b(-0.14, 0.14, 0.58, 1.05, -0.6, 0.55), b(-0.14, 0.14, -0.1, ct, -0.68, -0.56),
        b(-0.58, 0.58, 0.56, 0.58, -0.58, 0.5, { c }), b(-0.58, 0.58, 0.0, ct, -0.58, -0.56, { c }),
        ...both((x0, x1) => b(x0, x1, 0.0, ct, -0.56, 0.3, { c }), 0.57, 0.585),
      ];
      break;
    }
    case 9: list = [...cap(), b(-0.6, 0.3, 0.3, 0.56, 0.62, 0.72), b(-0.6, -0.42, -0.1, 0.3, 0.56, 0.66)]; break;
    case 10: list = [
      ...cap(), ...both((a, c) => b(a, c, 0.12, 0.38, -0.3, -0.06, { c: dark }), 0.63, 0.87),
      ...both((a, c) => b(a, c, -0.88, 0.12, -0.32, -0.04), 0.65, 0.95),
    ]; break;
    case 11: list = [
      ...cap(), b(-0.46, -0.2, 0.70, 1.1, -0.1, 0.16), b(-0.14, 0.14, 0.70, 1.26, -0.12, 0.16),
      b(0.2, 0.46, 0.70, 1.1, -0.1, 0.16), b(-0.3, -0.04, 0.70, 1.12, -0.42, -0.16),
      b(0.04, 0.3, 0.70, 1.12, -0.42, -0.16),
    ]; break;
    case 12: list = [...cap(), ...both((a, c) => b(a, c, 0.70, 1.15, -0.4, 0.0), 0.2, 0.6)]; break;
    case 13: {
      const braid: Part[] = [];
      for (let i = 0; i < 5; i++) braid.push(b(-0.15, 0.15, 0.1 - 0.3 * (i + 1), 0.1 - 0.3 * i, -0.88, -0.68, { c: i % 2 === 0 ? h : dark }));
      list = [...cap(), ...braid, b(-0.17, 0.17, 0.1, 0.4, -0.9, -0.68, { c: dark })];
      break;
    }
    case 14: list = [
      ...cap(), b(-0.5, -0.18, 0.70, 1.02, -0.45, -0.13), b(0.18, 0.5, 0.70, 1.02, -0.45, -0.13),
      b(-0.16, 0.16, 0.70, 1.06, -0.1, 0.22), b(-0.5, -0.18, 0.70, 1.0, 0.1, 0.42),
      b(0.18, 0.5, 0.70, 1.0, 0.1, 0.42),
      ...both((a, c) => b(a, c, 0.0, 0.36, -0.3, 0.2), 0.63, 0.93), ...both((a, c) => b(a, c, -0.36, 0.0, -0.2, 0.2), 0.63, 0.9),
      b(-0.55, -0.05, -0.2, 0.4, -0.95, -0.68), b(0.05, 0.55, -0.2, 0.4, -0.95, -0.68),
    ]; break;
    case 15: list = [...cap(), b(-0.5, 0.5, 0.70, 1.05, -0.5, 0.4), b(-0.5, 0.5, 0.70, 1.15, 0.4, 0.85)]; break;
    case 16: list = [...cap(), b(-0.6, 0.6, 0.70, 0.98, -0.58, 0.34), b(-0.5, 0.5, 0.98, 1.2, -0.46, 0.06)]; break;
    case 17: list = [
      ...cap(), b(-0.62, 0.62, 0.70, 0.84, -0.6, 0.5),
      b(-0.62, 0.0, 0.3, 0.7, 0.62, 0.72), b(0.0, 0.62, 0.56, 0.7, 0.62, 0.7),
    ]; break;
    case 18: list = [
      ...cap(), b(-0.2, 0.2, 0.70, 1.1, -0.2, 0.2),
      b(-0.08, 0.08, 0.0, 0.7, -0.82, -0.66, { c: dark }), b(-0.12, 0.12, -1.1, 0.0, -0.82, -0.66),
    ]; break;
    case 19: list = [ // long with straight bangs
      ...cap(false, false), b(-0.65, 0.65, -1.55, ct, -0.68, -0.56),
      ...both((a, c) => b(a, c, -0.62, ct, -0.56, 0.56), 0.57, 0.77), ...both((a, c) => b(a, c, -1.35, -0.62, tf, tf + 0.18), 0.57, 0.77),
      b(-0.62, 0.62, 0.24, 0.56, 0.62, 0.7),
    ]; break;
    case 20: list = [ // wavy long: the sides bow in and out
      ...cap(false, false), b(-0.65, 0.65, -1.55, ct, -0.68, -0.56),
      ...both((a, c) => b(a, c, -0.62, ct, -0.56, 0.56), 0.57, 0.77), ...both((a, c) => b(a, c, -0.92, -0.62, -0.56, 0.4), 0.57, 0.88),
      ...both((a, c) => b(a, c, -1.22, -0.92, -0.56, 0.4), 0.57, 0.74), ...both((a, c) => b(a, c, -1.5, -1.22, -0.56, 0.4), 0.57, 0.9),
    ]; break;
    case 21: list = [ // pixie: short, with a swept front
      ...cap(), b(-0.5, 0.5, 0.70, 0.98, -0.3, 0.4), b(-0.1, 0.5, 0.98, 1.15, 0.0, 0.4), b(0.1, 0.62, 0.3, 0.7, 0.62, 0.7),
    ]; break;
    default: list = cap();
  }
  return list;
}

function accessoryOf(which: number, hy: number, top: RGB, hair: RGB, hp: Part[]): Part[] {
  const b = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: RGB, alpha = 1) =>
    box(x0, x1, hy + y0, hy + y1, z0, z1, c, { alpha });
  const tAt = (x: number, z: number) => topAt(hp, hy, x, z);
  const plateau = (x0: number, x1: number, z0: number, z1: number) => plateauOf(hp, hy, x0, x1, z0, z1);
  const both = (make: (x0: number, x1: number) => Part, x0: number, x1: number) => [make(x0, x1), make(-x1, -x0)];
  const gold = rgb("#FFC53D"), pink = rgb("#FF9DB5"), frame = rgb("#2B323A");
  /** A flat flower or star standing on the hair, facing front. */
  const plus = (fx: number, fz: number, petal: RGB, centre: RGB): Part[] => {
    const t = plateau(fx - 0.2, fx + 0.2, fz, fz + 0.1);
    return [
      b(fx - 0.07, fx + 0.07, t, t + 0.14, fz, fz + 0.08, petal),
      b(fx - 0.2, fx - 0.07, t + 0.14, t + 0.28, fz, fz + 0.08, petal),
      b(fx + 0.07, fx + 0.2, t + 0.14, t + 0.28, fz, fz + 0.08, petal),
      b(fx - 0.07, fx + 0.07, t + 0.28, t + 0.42, fz, fz + 0.08, petal),
      b(fx - 0.07, fx + 0.07, t + 0.14, t + 0.28, fz, fz + 0.11, centre),
    ];
  };
  /** A mirrored pair of ear-like stacks that start on the hair at column x. */
  const pair = (x: number, z: number, make: (sd: number, tl: number, lo: (a: number, c: number) => number, hi: (a: number, c: number) => number) => Part[]) =>
    [-1, 1].flatMap((sd) => make(sd, tAt(sd * x, z), (a, c) => (sd > 0 ? a : -c), (a, c) => (sd > 0 ? c : -a)));

  switch (which) {
    case 1: {
      const band = shade(top, 0.85);
      return [
        b(-0.66, 0.66, 0.56, 0.9, -0.72, 0.66, top), b(-0.65, 0.65, 0.38, 0.56, 0.56, 0.64, band), b(-0.65, 0.65, 0.38, 0.56, -0.64, -0.56, band),
        ...both((a, c) => b(a, c, 0.38, 0.56, -0.56, 0.56, band), 0.57, 0.65), b(-0.5, 0.5, 0.4, 0.48, 0.64, 1.2, shade(top, 0.7)),
      ];
    }
    case 2: {
      const lens = rgb("#3A4452");
      return [b(-0.62, 0.62, -0.04, 0.22, 0.56, 0.63, INK), b(-0.5, -0.24, 0.12, 0.17, 0.63, 0.65, lens), b(0.24, 0.5, 0.12, 0.17, 0.63, 0.65, lens)];
    }
    case 3: {
      const reach = sideReach(hp, hy, -0.3, 0.3);
      const t = plateau(-reach, reach, -0.12, 0.12);
      return [
        b(-(reach + 0.12), reach + 0.12, t, t + 0.13, -0.11, 0.11, INK),
        ...both((a, c) => b(a, c, 0.3, t, -0.11, 0.11, INK), reach, reach + 0.12),
        ...both((a, c) => b(a, c, -0.3, 0.3, -0.31, 0.31, INK), reach, reach + 0.28),
        ...both((a, c) => b(a, c, -0.19, 0.19, -0.2, 0.2, top), reach + 0.28, reach + 0.32),
      ];
    }
    case 4: {
      const t = plateau(-0.5, 0.5, -0.5, 0.5);
      const out = [b(-0.5, 0.5, t, t + 0.24, -0.5, 0.5, gold)];
      for (const x of [-0.5, 0.28]) for (const z of [-0.5, 0.28]) out.push(b(x, x + 0.22, t + 0.24, t + 0.52, z, z + 0.22, gold));
      out.push(b(-0.11, 0.11, t + 0.24, t + 0.66, 0.28, 0.5, gold), b(-0.11, 0.11, t + 0.24, t + 0.52, -0.5, -0.28, gold),
        b(-0.08, 0.08, t + 0.06, t + 0.18, 0.5, 0.54, rgb("#E5484D")));
      return out;
    }
    case 5: {
      const lens = rgb("#BFE3FF");
      const out: Part[] = [];
      for (const cx of [-0.27, 0.27]) out.push(
        b(cx - 0.16, cx + 0.16, -0.03, 0.23, 0.56, 0.565, lens, 0x40 / 255),
        b(cx - 0.21, cx + 0.21, 0.23, 0.28, 0.56, 0.61, frame), b(cx - 0.21, cx + 0.21, -0.08, -0.03, 0.56, 0.61, frame),
        b(cx - 0.21, cx - 0.16, -0.03, 0.23, 0.56, 0.61, frame), b(cx + 0.16, cx + 0.21, -0.03, 0.23, 0.56, 0.61, frame));
      out.push(b(-0.06, 0.06, 0.1, 0.16, 0.56, 0.61, frame),
        ...both((a, c) => b(a, c, 0.14, 0.2, 0.56, 0.61, frame), 0.48, 0.68), ...both((a, c) => b(a, c, 0.14, 0.2, -0.25, 0.56, frame), 0.63, 0.68));
      return out;
    }
    case 17: {
      const lens = rgb("#FF5C8A"), rim = rgb("#D92F63"), la = 0xb0 / 255;
      const out: Part[] = [];
      for (const cx of [-0.27, 0.27]) out.push(
        b(cx - 0.2, cx - 0.01, 0.1, 0.26, 0.56, 0.6, lens, la), b(cx + 0.01, cx + 0.2, 0.1, 0.26, 0.56, 0.6, lens, la),
        b(cx - 0.2, cx + 0.2, -0.02, 0.1, 0.56, 0.6, lens, la), b(cx - 0.12, cx + 0.12, -0.12, -0.02, 0.56, 0.6, lens, la));
      out.push(b(-0.07, 0.07, 0.04, 0.1, 0.56, 0.6, rim),
        ...both((a, c) => b(a, c, 0.14, 0.2, 0.56, 0.6, rim), 0.47, 0.68), ...both((a, c) => b(a, c, 0.14, 0.2, -0.25, 0.56, rim), 0.63, 0.68));
      return out;
    }
    case 6: {
      const rim = shade(top, 0.75);
      return [
        b(-0.67, 0.67, 0.38, 0.56, 0.56, 0.66, rim), b(-0.67, 0.67, 0.38, 0.56, -0.66, -0.56, rim),
        ...both((a, c) => b(a, c, 0.38, 0.56, -0.56, 0.56, rim), 0.57, 0.67),
        b(-0.68, 0.68, 0.56, 1.02, -0.68, 0.68, top), b(-0.15, 0.15, 1.02, 1.3, -0.15, 0.15, shade(top, 1.3)),
      ];
    }
    case 7: {
      // On top of the hair, or on the front corner when the top is busy.
      const centre = plateau(-0.5, 0.5, -0.1, 0.1), edge = plateau(-0.5, -0.4, -0.1, 0.1);
      const onTop = centre - edge < 0.25;
      const s = onTop ? 1 : 0.72, cx = onTop ? 0 : -0.36, cz = onTop ? -0.05 : 0.3;
      const t = onTop ? plateau(cx - 0.56 * s, cx + 0.56 * s, cz - 0.1, cz + 0.12) : plateau(cx - 0.4, cx + 0.4, cz - 0.1, cz + 0.12);
      const lite = shade(top, 1.35), dim = shade(top, 0.72);
      const loop = (d: number): Part[] => {
        const x = (v: number) => cx + d * v * s;
        const lo = (a: number, c: number) => (d > 0 ? x(a) : x(c)), hi = (a: number, c: number) => (d > 0 ? x(c) : x(a));
        return [
          b(lo(0.3, 0.56), hi(0.3, 0.56), t, t + 0.42 * s, cz - 0.09, cz + 0.09, top),
          b(lo(0.11, 0.3), hi(0.11, 0.3), t + 0.07 * s, t + 0.35 * s, cz - 0.09, cz + 0.09, top),
          b(lo(0.34, 0.5), hi(0.34, 0.5), t + 0.08 * s, t + 0.34 * s, cz + 0.09, cz + 0.12, lite),
          b(lo(0.41, 0.46), hi(0.41, 0.46), t + 0.17 * s, t + 0.23 * s, cz + 0.12, cz + 0.14, WHITE),
        ];
      };
      return [...loop(-1), ...loop(1), b(cx - 0.11 * s, cx + 0.11 * s, t + 0.04 * s, t + 0.38 * s, cz - 0.1, cz + 0.12, dim)];
    }
    case 8: return pair(0.39, -0.09, (_sd, tl, lo, hi) => [
      b(lo(0.22, 0.56), hi(0.22, 0.56), tl, tl + 0.2, -0.2, 0.02, hair),
      b(lo(0.28, 0.5), hi(0.28, 0.5), tl + 0.2, tl + 0.4, -0.16, 0.0, hair),
      b(lo(0.3, 0.48), hi(0.3, 0.48), tl + 0.02, tl + 0.34, 0.02, 0.06, pink),
    ]);
    case 9: return plus(0.38, 0.28, rgb("#FF7EB6"), gold);
    case 22: return plus(-0.38, 0.3, gold, rgb("#FFF3B0"));
    case 10: {
      let half = 0.57, front = 0.56, back = -0.56;
      for (const q of hp) {
        if (q.y1 - hy < 0.34 || q.y0 - hy > 0.52) continue;
        half = Math.max(half, Math.abs(q.x1), Math.abs(q.x0));
        front = Math.max(front, q.z1); back = Math.min(back, q.z0);
      }
      const t = 0.06, y0 = 0.36, y1 = 0.5;
      return [
        b(-half - t, half + t, y0, y1, front, front + t, top), b(-half - t, half + t, y0, y1, back - t, back, top),
        b(half, half + t, y0, y1, back, front, top), b(-half - t, -half, y0, y1, back, front, top),
      ];
    }
    case 11: {
      const white = rgb("#F7F4F1");
      return pair(0.28, 0, (_sd, tl, lo, hi) => [
        b(lo(0.16, 0.4), hi(0.16, 0.4), tl, tl + 0.5, -0.1, 0.1, white),
        b(lo(0.2, 0.44), hi(0.2, 0.44), tl + 0.5, tl + 0.95, -0.1, 0.1, white),
        b(lo(0.22, 0.34), hi(0.22, 0.34), tl + 0.04, tl + 0.46, 0.1, 0.14, pink),
        b(lo(0.26, 0.38), hi(0.26, 0.38), tl + 0.54, tl + 0.88, 0.1, 0.14, pink),
      ]);
    }
    case 12: {
      const t = plateau(-0.5, 0.5, -0.5, 0.5) + 0.3, glow = rgb("#FFE27A");
      return [
        b(-0.5, 0.5, t, t + 0.07, 0.41, 0.5, glow), b(-0.5, 0.5, t, t + 0.07, -0.5, -0.41, glow),
        b(0.41, 0.5, t, t + 0.07, -0.41, 0.41, glow), b(-0.5, -0.41, t, t + 0.07, -0.41, 0.41, glow),
      ];
    }
    case 13: {
      const red = rgb("#C0392B");
      return pair(0.3, 0, (_sd, tl, lo, hi) => [
        b(lo(0.18, 0.42), hi(0.18, 0.42), tl, tl + 0.2, -0.1, 0.12, red),
        b(lo(0.26, 0.44), hi(0.26, 0.44), tl + 0.2, tl + 0.36, -0.06, 0.1, red),
        b(lo(0.34, 0.46), hi(0.34, 0.46), tl + 0.36, tl + 0.48, -0.03, 0.07, shade(red, 1.25)),
      ]);
    }
    case 14: {
      const felt = rgb("#22262B");
      return [
        b(-0.95, 0.95, 0.56, 0.64, -0.95, 0.95, felt), b(-0.52, 0.52, 0.64, 1.38, -0.52, 0.52, felt),
        b(-0.555, 0.555, 0.68, 0.82, 0.52, 0.555, top), b(-0.555, 0.555, 0.68, 0.82, -0.555, -0.52, top),
        b(0.52, 0.555, 0.68, 0.82, -0.52, 0.52, top), b(-0.555, -0.52, 0.68, 0.82, -0.52, 0.52, top),
      ];
    }
    case 15: {
      const out: Part[] = [], t = plateau(-0.3, 0.3, -0.3, 0.3);
      for (let i = 0; i < 4; i++) out.push(b(-(0.46 - i * 0.11), 0.46 - i * 0.11, t + i * 0.2, t + 0.2 + i * 0.2, -(0.46 - i * 0.11), 0.46 - i * 0.11, i % 2 === 0 ? top : shade(top, 1.45)));
      out.push(b(-0.1, 0.1, t + 0.8, t + 1.0, -0.1, 0.1, gold));
      return out;
    }
    case 16: {
      const t = plateau(-0.45, 0.45, 0.1, 0.5), silver = rgb("#E8EEF5");
      return [
        b(-0.45, 0.45, t, t + 0.1, 0.1, 0.5, silver), b(-0.35, -0.23, t + 0.1, t + 0.28, 0.3, 0.4, silver),
        b(0.23, 0.35, t + 0.1, t + 0.28, 0.3, 0.4, silver), b(-0.1, 0.1, t + 0.1, t + 0.42, 0.3, 0.4, silver),
        b(-0.05, 0.05, t + 0.16, t + 0.28, 0.4, 0.43, rgb("#FF5C8A")),
      ];
    }
    case 18: {
      const m = shade(hair, 0.6);
      return [...both((a, c) => b(a, c, -0.14, -0.06, 0.56, 0.62, m), 0.02, 0.32), ...both((a, c) => b(a, c, -0.18, -0.1, 0.56, 0.62, m), 0.32, 0.4)];
    }
    case 25: {
      const felt = rgb("#1B1D22"), band = rgb("#6B6F78");
      return [
        b(-0.88, 0.88, 0.56, 0.64, -0.88, 0.88, felt), b(-0.58, 0.58, 0.64, 1.2, -0.58, 0.58, felt),
        b(-0.14, 0.14, 1.2, 1.25, -0.5, 0.5, shade(felt, 0.8)),
        b(-0.595, 0.595, 0.68, 0.84, 0.58, 0.595, band), b(-0.595, 0.595, 0.68, 0.84, -0.595, -0.58, band),
        b(0.58, 0.595, 0.68, 0.84, -0.58, 0.58, band), b(-0.595, -0.58, 0.68, 0.84, -0.58, 0.58, band),
      ];
    }
    case 27: {
      let back = -0.56;
      for (const q of hp) { if (q.y1 - hy < -1.2) continue; back = Math.min(back, q.z0); }
      const veil = rgb("#F8F5EE"), veilDk = shade(veil, 0.93), t = tAt(0.0, 0.3);
      return [
        b(-0.6, 0.6, t - 0.02, t + 0.08, -0.05, 0.12, veil),
        ...plus(0.0, 0.3, rgb("#FFFFFF"), gold),
        b(-0.7, 0.7, -1.75, 0.42, back - 0.12, back - 0.02, veil),
        b(-0.8, 0.8, -1.75, -1.2, back - 0.2, back - 0.12, veilDk),
        b(-0.74, -0.6, -1.4, 0.4, back - 0.02, 0.5, veilDk),
        b(0.6, 0.74, -1.4, 0.4, back - 0.02, 0.5, veilDk),
      ];
    }
    case 29: {
      let half = 0.57, front = 0.56, back = -0.56;
      for (const q of hp) {
        if (q.y1 - hy < 0.34 || q.y0 - hy > 0.52) continue;
        half = Math.max(half, Math.abs(q.x1), Math.abs(q.x0)); front = Math.max(front, q.z1); back = Math.min(back, q.z0);
      }
      const leaf = rgb("#4FA36B"), blooms = [rgb("#FF7EB6"), rgb("#FFFFFF"), rgb("#FFC857"), rgb("#B69CFF")];
      const t = 0.07, y0 = 0.38, y1 = 0.5;
      const out: Part[] = [
        b(-half - t, half + t, y0, y1, front, front + t, leaf), b(-half - t, half + t, y0, y1, back - t, back, leaf),
        b(half, half + t, y0, y1, back, front, leaf), b(-half - t, -half, y0, y1, back, front, leaf),
      ];
      for (let i = 0; i < 5; i++) {
        const x = -half + 0.1 + i * ((2 * half - 0.2) / 4);
        out.push(b(x - 0.09, x + 0.09, y0 - 0.04, y1 + 0.1, front + 0.02, front + t + 0.07, blooms[i % 4]));
      }
      for (const sd of [-1, 1]) out.push(b(sd > 0 ? half + 0.02 : -half - t - 0.07, sd > 0 ? half + t + 0.07 : -half - 0.02, y0 - 0.04, y1 + 0.1, -0.12, 0.06, blooms[sd > 0 ? 0 : 2]));
      return out;
    }
    case 30: { // cowboy hat: wide curled brim, dented crown, band and concho
      const felt = rgb("#C9A66B"), band = shade(felt, 0.55);
      return [
        b(-1.0, 1.0, 0.56, 0.64, -1.0, 1.0, felt), b(-1.0, -0.84, 0.64, 0.8, -0.8, 0.8, felt), b(0.84, 1.0, 0.64, 0.8, -0.8, 0.8, felt),
        b(-0.56, 0.56, 0.64, 1.02, -0.56, 0.56, felt), b(-0.56, -0.1, 1.02, 1.18, -0.56, 0.56, felt), b(0.1, 0.56, 1.02, 1.18, -0.56, 0.56, felt),
        b(-0.575, 0.575, 0.68, 0.8, 0.56, 0.575, band), b(-0.575, 0.575, 0.68, 0.8, -0.575, -0.56, band),
        b(0.56, 0.575, 0.68, 0.8, -0.56, 0.56, band), b(-0.575, -0.56, 0.68, 0.8, -0.56, 0.56, band), b(-0.07, 0.07, 0.7, 0.78, 0.575, 0.6, gold),
      ];
    }
    case 32: { // heart earrings, hanging just outside the hair
      const reach = sideReach(hp, hy, -0.4, -0.1), heart = rgb("#FF4F7B");
      return [
        ...both((a, c) => b(a, c, -0.3, -0.16, -0.07, 0.07, heart), reach, reach + 0.06),
        ...both((a, c) => b(a, c, -0.36, -0.3, -0.03, 0.03, heart), reach, reach + 0.06),
      ];
    }
    case 35: return [ // face gems
      b(0.3, 0.37, -0.08, -0.01, 0.56, 0.6, rgb("#8FE3FF")), b(0.4, 0.46, -0.16, -0.1, 0.56, 0.6, rgb("#FF9DD2")), b(0.28, 0.34, -0.2, -0.14, 0.56, 0.6, rgb("#FFF3B0")),
    ];
    case 36: { // butterfly clip
      const t = plateau(-0.58, -0.22, 0.3, 0.4);
      return [
        b(-0.58, -0.42, t, t + 0.2, 0.3, 0.38, rgb("#7FC8F8")), b(-0.42, -0.38, t, t + 0.24, 0.3, 0.38, INK), b(-0.38, -0.22, t + 0.04, t + 0.24, 0.3, 0.38, rgb("#FF9DD2")),
      ];
    }
    case 37: { // cat-eye glasses with winged frames
      const rim = rgb("#B0306A"), out: Part[] = [];
      for (const cx of [-0.27, 0.27]) out.push(
        b(cx - 0.16, cx + 0.16, -0.03, 0.23, 0.56, 0.565, rgb("#FFC8E0"), 0x40 / 255),
        b(cx - 0.21, cx + 0.21, 0.23, 0.3, 0.56, 0.61, rim), b(cx - 0.21, cx + 0.21, -0.08, -0.03, 0.56, 0.61, rim),
        b(cx - 0.21, cx - 0.16, -0.03, 0.23, 0.56, 0.61, rim), b(cx + 0.16, cx + 0.21, -0.03, 0.23, 0.56, 0.61, rim),
        b(cx < 0 ? cx - 0.3 : cx + 0.21, cx < 0 ? cx - 0.21 : cx + 0.3, 0.23, 0.36, 0.56, 0.61, rim));
      out.push(b(-0.06, 0.06, 0.1, 0.16, 0.56, 0.61, rim), ...both((a, c) => b(a, c, 0.14, 0.2, -0.25, 0.56, rim), 0.63, 0.68));
      return out;
    }
    case 39: { // beret
      const rim = shade(top, 0.75);
      return [
        b(-0.67, 0.67, 0.38, 0.56, 0.56, 0.66, rim), b(-0.67, 0.67, 0.38, 0.56, -0.66, -0.56, rim),
        ...both((a, c) => b(a, c, 0.38, 0.56, -0.56, 0.56, rim), 0.57, 0.67),
        b(-0.8, 0.7, 0.56, 0.82, -0.78, 0.72, top), b(-0.06, 0.06, 0.82, 0.96, -0.06, 0.06, shade(top, 0.7)),
      ];
    }
    case 40: { // big bow
      const t = plateau(-0.55, 0.55, -0.1, 0.1), lite = shade(top, 1.4);
      return [
        b(-0.55, -0.1, t, t + 0.4, -0.1, 0.1, top), b(0.1, 0.55, t, t + 0.4, -0.1, 0.1, top), b(-0.1, 0.1, t + 0.05, t + 0.35, -0.1, 0.1, shade(top, 0.72)),
        b(-0.45, -0.2, t + 0.12, t + 0.28, 0.1, 0.13, lite), b(0.2, 0.45, t + 0.12, t + 0.28, 0.1, 0.13, lite),
      ];
    }
    default: return []; // scarf, bracelets, necklaces, backpack, wings and guitar are built with the body
  }
}

/** Turns `p` about `pivot`: sideways by rz, then forwards by rx. */
function turn(p: V, pivot: V, rx: number, rz: number): V {
  const o = sub(p, pivot);
  const cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx);
  const y = o.x * sz + o.y * cz;
  return add(v3(o.x * cz - o.y * sz, y * cx - o.z * sx, y * sx + o.z * cx), pivot);
}

interface Pose { arms: number; leftArm: number; rightArm: number; mouth: number; blink: number; look: number }

/** Every face of the figure in its pose. */
function facesOf(cfg: AvatarConfig, parts: Part[], pose: Pose): Poly[] {
  const out: Poly[] = [];
  const solid = (q: Part, place?: (p: V) => V) => addBox(out, v3(q.x0, q.y0, q.z0), v3(q.x1, q.y1, q.z1), q.color, q.alpha, place);
  const elbow = 3.0;
  for (const q of parts) {
    if (q.arm) {
      const up = pose.arms * (q.arm < 0 ? pose.leftArm : pose.rightArm);
      const shoulder = v3(q.arm * armXOf(cfg), 3.75, 0), hinge = v3((q.x0 + q.x1) / 2, elbow, 0);
      const bend = -1.4 * up * (1 - up);
      const root = (p: V) => turn(p, shoulder, 0, q.arm * (0.07 + up * 2.6));
      const lower = (p: V) => root(turn(p, hinge, bend, 0));
      if (Math.abs(bend) < 0.03 || q.y0 >= elbow) solid(q, root);
      else if (q.y1 <= elbow) solid(q, lower);
      else {
        solid({ ...q, y0: elbow }, root); solid({ ...q, y1: elbow }, lower);
        // A rounded-off knuckle fills the wedge that opens on the outside.
        const r = Math.min(0.34, q.y1 - elbow, elbow - q.y0);
        solid({ ...q, x0: q.x0 + 0.012, x1: q.x1 - 0.012, y0: elbow - r, y1: elbow + r, z0: q.z0 * 0.97, z1: q.z1 * 0.97 }, (p) => root(turn(p, hinge, bend / 2, 0)));
      }
    } else solid(q);
    if (q.head) faceOn(out, cfg, pose);
  }
  return out;
}

type P = [number, number];

/** The face, laid flat on the front of the head so it is part of the solid: whatever is in front
 *  (glasses, a raised hand) covers it exactly. */
function faceOn(out: Poly[], cfg: AvatarConfig, { mouth: talk, blink, look }: Pose): void {
  const cy = 4.62, inside = v3(0, cy, 0);
  const shape = (pts: P[], c: RGB) => {
    const q = poly(pts.map(([u, v]) => v3(-0.57 + u * 1.14, cy + 0.56 - v * 1.12, 0.56)), inside, c, 1, true);
    if (q) out.push(q);
  };
  const ellipse = (u: number, v: number, ru: number, rv: number, c: RGB) =>
    shape(Array.from({ length: 16 }, (_, i): P => [u + Math.cos((i / 8) * Math.PI) * ru, v + Math.sin((i / 8) * Math.PI) * rv]), c);
  const quad = (a: P, c: P, b: P, n: number): P[] => Array.from({ length: n + 1 }, (_, i): P => {
    const t = i / n, s = 1 - t;
    return [a[0] * s * s + c[0] * 2 * s * t + b[0] * t * t, a[1] * s * s + c[1] * 2 * s * t + b[1] * t * t];
  });
  /** A round-ended line that bows by `bend`. */
  const curve = (u0: number, v0: number, u1: number, v1: number, bend: number, width = 0.045, c = INK) => {
    const n = bend === 0 ? 1 : 8, half = width / 2;
    const pts = quad([u0, v0], [(u0 + u1) / 2, (v0 + v1) / 2 + bend], [u1, v1], n);
    const normal = (i: number): P => {
      const a = pts[Math.max(i - 1, 0)], b = pts[Math.min(i + 1, n)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) / half;
      return [-dy / l, dx / l];
    };
    ellipse(u0, v0, half, half, c); ellipse(u1, v1, half, half, c);
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[i + 1], na = normal(i), nb = normal(i + 1);
      shape([[a[0] + na[0], a[1] + na[1]], [b[0] + nb[0], b[1] + nb[1]], [b[0] - nb[0], b[1] - nb[1]], [a[0] - na[0], a[1] - na[1]]], c);
    }
  };

  const skin = rgb(SKIN_TONES[cfg.skin]), f = cfg.face, fem = cfg.body === 1, gaze = look * 0.022;

  // Cheeks go first, under everything.
  if (f === 5 || f === 7 || f === 12 || f === 13) {
    const blush = mix(skin, rgb("#FF7B8F"), 0.45);
    ellipse(0.17, 0.62, 0.075, 0.05, blush); ellipse(0.83, 0.62, 0.075, 0.05, blush);
  }

  // Eyes.
  const big = f === 7 || f === 12, shiny = big || f === 4 || f === 5;
  const ru = big ? 0.075 : shiny ? 0.062 : 0.05;
  const open = (1 - blink) * (1 - 0.35 * talk);
  const rv = (big ? 0.135 : shiny ? 0.115 : f === 2 ? 0.065 : f === 10 ? 0.07 : 0.095) * open;
  const heart = (u: number, v: number) => {
    const pink = rgb("#FF4F7B");
    ellipse(u - 0.035, v - 0.025, 0.04, 0.04, pink); ellipse(u + 0.035, v - 0.025, 0.04, 0.04, pink);
    shape([[u - 0.072, v], [u + 0.072, v], [u, v + 0.075]], pink);
  };
  const eye = (u: number) => {
    if (rv < 0.02) { curve(u - ru, 0.43, u + ru, 0.43, 0.02, 0.035); return; }
    ellipse(u + gaze, 0.42, ru, rv, INK);
    if (shiny && open > 0.6) {
      ellipse(u + gaze - 0.015, 0.39, 0.02, 0.035 * open, WHITE);
      if (big) ellipse(u + gaze + 0.02, 0.47, 0.014, 0.022 * open, WHITE);
    }
  };
  if (f === 3) { eye(0.3); curve(0.62, 0.43, 0.78, 0.43, -0.07); }
  else if (f === 6) { curve(0.2, 0.42, 0.4, 0.42, 0.1); curve(0.6, 0.42, 0.8, 0.42, 0.1); }
  else if (f === 9) { heart(0.3, 0.42); heart(0.7, 0.42); }
  else { eye(0.3); eye(0.7); }
  if (f === 10) { curve(0.18, 0.26, 0.4, 0.34, 0); curve(0.6, 0.34, 0.82, 0.26, 0); }
  if (f === 8) {
    const whisker = mix(skin, INK, 0.7);
    for (const dv of [-0.04, 0.04]) { curve(0.16, 0.62 + dv, 0.04, 0.6 + dv * 2, 0, 0.02, whisker); curve(0.84, 0.62 + dv, 0.96, 0.6 + dv * 2, 0, 0.02, whisker); }
  }
  if (f === 2) { curve(0.2, 0.29, 0.4, 0.26, 0); curve(0.6, 0.26, 0.8, 0.29, 0); }
  if ((fem || f === 11) && f !== 3 && f !== 6 && f !== 9 && blink < 0.5) { curve(0.22, 0.34, 0.17, 0.28, 0, 0.03); curve(0.78, 0.34, 0.83, 0.28, 0, 0.03); }

  // Mouth.
  if (talk > 0.05) {
    const o = 0.05 + 0.12 * talk;
    ellipse(0.5, 0.74, 0.14 + 0.05 * talk, o, INK);
    if (talk > 0.4) ellipse(0.5, 0.74 + o * 0.5, 0.09, o * 0.45, rgb("#E5645F"));
    return;
  }
  switch (f) {
    case 1:
      shape(quad([0.7, 0.66], [0.5, 0.98], [0.3, 0.66], 10), INK);
      shape([[0.34, 0.67], [0.66, 0.67], [0.63, 0.72], [0.37, 0.72]], WHITE);
      break;
    case 2: curve(0.4, 0.74, 0.64, 0.7, 0.03); break;
    case 4: ellipse(0.5, 0.76, 0.06, 0.08, INK); break;
    case 5: curve(0.42, 0.72, 0.58, 0.72, 0.06); break;
    case 6: ellipse(0.5, 0.75, 0.045, 0.055, INK); break;
    case 8: curve(0.36, 0.71, 0.5, 0.71, 0.06); curve(0.5, 0.71, 0.64, 0.71, 0.06); break;
    case 10: curve(0.38, 0.76, 0.62, 0.76, -0.07); break;
    case 11: curve(0.34, 0.7, 0.66, 0.7, 0.14, 0.085, rgb("#D7263D")); break;
    case 13: curve(0.42, 0.72, 0.5, 0.72, 0.05); curve(0.5, 0.72, 0.58, 0.72, 0.05); break;
    default: curve(0.34, 0.7, 0.66, 0.7, 0.14);
  }
}

/** Keeps the most recently used `limit` values. */
function remember<T>(cache: Map<string, T>, limit: number, key: string, make: () => T): T {
  const value = cache.has(key) ? cache.get(key)! : make();
  cache.delete(key); cache.set(key, value);
  if (cache.size > limit) cache.delete(cache.keys().next().value!);
  return value;
}
const partCache = new Map<string, Part[]>();
const treeCache = new Map<string, Tree | null>();

export interface DrawOptions extends Partial<Pose> {
  jump?: number; rings?: number[]; tilt?: number;
  yaw?: number; pitch?: number; crop?: boolean; wide?: boolean; shadow?: boolean;
  /** Colour of the sound rings (the page's accent). */
  ring?: string;
  /** Size of the box the figure is scaled to, when the canvas is larger (headroom for the hop). */
  fit?: [number, number];
  /** Moves the figure's centre down, in px. */
  shiftY?: number;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

/** Faces get darker towards the floor, up to this height. */
const GROUND_SHADE = 0.16, GROUND_HEIGHT = 2.6;

/** Draws one character into a w x h box (CSS pixels) of an already scaled context. */
export function drawCharacter(ctx: CanvasRenderingContext2D, w: number, h: number, cfg: AvatarConfig, o: DrawOptions = {}): void {
  const { jump = 0, rings = [], tilt = 0, yaw = -0.42, pitch = 0.1, crop = false, wide = false, shadow = true } = o;
  const pose: Pose = { arms: o.arms ?? 0, leftArm: o.leftArm ?? 1, rightArm: o.rightArm ?? 1, mouth: o.mouth ?? 0, blink: o.blink ?? 0, look: o.look ?? 0 };
  const id = JSON.stringify(cfg);
  const parts = remember(partCache, 64, id, () => build(cfg));
  const hy = jump * 0.55;

  // Fit the figure (or its head and shoulders), zooming out just enough that tall hats are never cut off.
  const highest = parts.reduce((m, p) => Math.max(m, p.y1), 0);
  let scale: number, focusY: number;
  const [fw, fh] = o.fit ?? [w, h];
  if (crop) {
    const bottom = wide ? 1.75 : 3.43;
    const span = Math.max(wide ? 3.9 : 2.25, highest + 0.25 - bottom);
    scale = Math.min(fw, fh) / span; focusY = bottom + span / 2;
  } else {
    const span = Math.max(6.9, highest + 0.55);
    scale = Math.min(fh / span, fw / 4.5); focusY = -0.6 + span / 2;
  }
  const cx = w / 2, cy = h / 2 + (o.shiftY ?? 0);
  const sy = Math.sin(yaw), cyw = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), st = Math.sin(tilt), ct = Math.cos(tilt);

  // The figure hops, leans round its feet, turns, then the view pitches.
  const view = (p: V): V => {
    const x0 = p.x * ct - (p.y + hy) * st, y0 = p.x * st + (p.y + hy) * ct;
    const x1 = x0 * cyw + p.z * sy, z1 = -x0 * sy + p.z * cyw, y1 = y0 - focusY;
    return v3(x1, y1 * cp - z1 * sp, y1 * sp + z1 * cp);
  };
  const project = (p: V): P => {
    const q = view(p), f = (CAMERA * scale) / Math.max(0.05, CAMERA - q.z);
    return [cx + q.x * f, cy - q.y * f];
  };
  // The camera and the light as the figure sees them, so the solid itself never has to move.
  const origin = view(v3(0, 0, 0));
  const ax = sub(view(v3(1, 0, 0)), origin), ay = sub(view(v3(0, 1, 0)), origin), az = sub(view(v3(0, 0, 1)), origin);
  const back = (v: V) => v3(dot(ax, v), dot(ay, v), dot(az, v));
  const eye = back(sub(v3(0, 0, CAMERA), origin));
  const light = unit(back(v3(-0.42, 0.72, 0.62)));

  ctx.clearRect(0, 0, w, h);

  // Soft shadow under the feet. It stays on the ground when they hop.
  if (shadow && !crop) {
    const [gx, gy] = project(v3(0, -hy, 0));
    const k = 1 - 0.45 * Math.min(1, Math.max(0, jump)), r = scale * 1.9 * k;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0.35, `rgba(0,0,0,${0.6 * k})`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.save();
    ctx.translate(gx, gy); ctx.scale(1, 0.27);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  const paint = (q: Poly) => {
    const pts = q.pts.map(project);
    const css = (k: number) => `rgba(${q.color.map((c) => Math.min(255, Math.round(c * k))).join()},${q.alpha})`;
    if (q.flat) ctx.fillStyle = css(1);
    else {
      const k = 0.72 + 0.32 * Math.max(-0.35, dot(q.n, light));
      const ground = (y: number) => k * (1 - GROUND_SHADE * (1 - Math.min(1, Math.max(0, y / GROUND_HEIGHT))));
      let lo = 0, hi = 0;
      q.pts.forEach((p, i) => { if (p.y < q.pts[lo].y) lo = i; if (p.y > q.pts[hi].y) hi = i; });
      const y0 = q.pts[lo].y, y1 = q.pts[hi].y;
      if (y0 < GROUND_HEIGHT && y1 - y0 > 0.2) {
        const g = ctx.createLinearGradient(0, pts[lo][1], 0, pts[hi][1]);
        g.addColorStop(0, css(ground(y0)));
        if (y1 > GROUND_HEIGHT) g.addColorStop((GROUND_HEIGHT - y0) / (y1 - y0), css(k));
        g.addColorStop(1, css(ground(y1)));
        ctx.fillStyle = g;
      } else ctx.fillStyle = css(ground((y0 + y1) / 2));
      // Neighbouring faces overlap by a hair, so no background shows between.
      if (q.alpha === 1) {
        const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length, my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
        for (const p of pts) {
          const dx = p[0] - mx, dy = p[1] - my, len = Math.hypot(dx, dy);
          if (len >= 0.01) { p[0] += (dx / len) * 0.4; p[1] += (dy / len) * 0.4; }
        }
      }
    }
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath(); ctx.fill();
  };
  if (pose.arms === 0 && pose.mouth === 0) {
    // Same pose as last frame: the tree is reused and only the view changes.
    pose.blink = Math.round(pose.blink * 3) / 3; pose.look = Math.round(pose.look);
    visit(remember(treeCache, 48, `${id}|${pose.blink}|${pose.look}`, () => buildTree(facesOf(cfg, parts, pose))), eye, paint);
  } else visit(buildTree(facesOf(cfg, parts, pose).filter((q) => dot(q.n, eye) > q.d)), eye, paint);

  // Soundwave rings from the mouth.
  if (rings.length && !crop) {
    const [mx, my] = project(v3(0, 4.4, 0.6));
    const k = scale / 31;
    for (const p of rings) {
      if (p < 0 || p > 1) continue;
      const e = easeOutCubic(p);
      ctx.beginPath();
      ctx.arc(mx, my, (26 + 210 * e) * k, 0, Math.PI * 2);
      ctx.lineWidth = (3 + 5 * (1 - e)) * k;
      ctx.strokeStyle = o.ring ?? "#C7FF63";
      ctx.globalAlpha = (1 - p) * 0.9;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

/** Aspect used by the app's IdleBlockyCharacter: width = 0.72 x height. */
export const CHARACTER_ASPECT = 0.72;
