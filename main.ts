// news-image-20261206 — "The World in One Page"
// Sums up Sunday 6 December 2026 in a single 1024x1024 PNG, drawn in code.
// Deterministic: fixed data, no clock, no network, stdlib only.
// Run: MAKEFUN_OUTPUT_DIR=out node main.ts   (or writes /output/entry.png)

import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { join } from 'node:path';

const W = 1024;
const H = 1024;

type RGB = [number, number, number];

// ------------------------------------------------------------------ palette
const INK: RGB = [24, 28, 36];
const PAPER: RGB = [250, 247, 239];
const NAVY: RGB = [14, 30, 60];
const NAVY2: RGB = [26, 52, 96];
const RED: RGB = [178, 34, 34];
const BLUE: RGB = [31, 90, 160];
const TEAL: RGB = [15, 120, 110];
const GOLD: RGB = [176, 124, 24];
const GREEN: RGB = [34, 120, 60];
const GREY: RGB = [96, 102, 112];
const LGREY: RGB = [214, 211, 202];
const WHITE: RGB = [255, 255, 255];
const CREAM: RGB = [243, 237, 222];
const ORANGE: RGB = [204, 92, 16];
const PURPLE: RGB = [96, 60, 140];
const SKY: RGB = [158, 196, 228];
const SAND: RGB = [232, 214, 170];
const LAND: RGB = [206, 216, 190];
const SEA: RGB = [196, 220, 236];

// ---------------------------------------------------------------- PNG output
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE.push(c >>> 0);
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(rgb: Uint8Array, w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type 2 = RGB
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    raw.set(rgb.subarray(y * w * 3, (y + 1) * w * 3), y * (1 + w * 3) + 1);
  }
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// ------------------------------------------------------------------- canvas
class Canvas {
  buf: Uint8Array;
  constructor() {
    this.buf = new Uint8Array(W * H * 3);
  }
  px(x: number, y: number, c: RGB): void {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.buf[i] = c[0]; this.buf[i + 1] = c[1]; this.buf[i + 2] = c[2];
  }
  fill(x: number, y: number, w: number, h: number, c: RGB): void {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const x0 = Math.max(0, x), y0 = Math.max(0, y);
    const x1 = Math.min(W, x + w), y1 = Math.min(H, y + h);
    for (let yy = y0; yy < y1; yy++) {
      let i = (yy * W + x0) * 3;
      for (let xx = x0; xx < x1; xx++) {
        this.buf[i] = c[0]; this.buf[i + 1] = c[1]; this.buf[i + 2] = c[2];
        i += 3;
      }
    }
  }
  rect(x: number, y: number, w: number, h: number, c: RGB): void {
    this.fill(x, y, w, 1, c);
    this.fill(x, y + h - 1, w, 1, c);
    this.fill(x, y, 1, h, c);
    this.fill(x + w - 1, y, 1, h, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 1): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx - dy, x = x0, y = y0;
    for (let guard = 0; guard < 4096; guard++) {
      for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.px(x + a, y + b, c);
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
    }
  }
  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let y = -r; y <= r; y++) {
      const half = Math.floor(Math.sqrt(r * r - y * y));
      for (let x = -half; x <= half; x++) this.px(cx + x, cy + y, c);
    }
  }
  ring(cx: number, cy: number, r: number, c: RGB, t = 1): void {
    for (let a = 0; a < 360; a += 2) {
      const rad = (a * Math.PI) / 180;
      for (let k = 0; k < t; k++) this.px(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
    }
  }
  tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
    const minX = Math.max(0, Math.min(x0, x1, x2)), maxX = Math.min(W - 1, Math.max(x0, x1, x2));
    const minY = Math.max(0, Math.min(y0, y1, y2)), maxY = Math.min(H - 1, Math.max(y0, y1, y2));
    const d = (x: number, y: number, ax: number, ay: number, bx: number, by: number): number => (x - bx) * (ay - by) - (ax - bx) * (y - by);
    const d0 = d(x2, y2, x0, y0, x1, y1);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const w0 = d(x, y, x1, y1, x2, y2) / d0;
        const w1 = d(x, y, x2, y2, x0, y0) / d0;
        const w2 = d(x, y, x0, y0, x1, y1) / d0;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) this.px(x, y, c);
      }
    }
  }
  poly(pts: [number, number][], c: RGB): void {
    if (pts.length < 3) return;
    for (let i = 1; i < pts.length - 1; i++) this.tri(pts[0]![0], pts[0]![1], pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1], c);
  }
}

// ------------------------------------------------------------- 5x7 bitmap font
// Each glyph: 7 rows of 5 bits. Uppercase ASCII only; anything else -> space.
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '*': ['00000', '10101', '01110', '10101', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '>': ['10000', '01000', '00100', '00010', '00100', '01000', '10000'],
  '<': ['00001', '00010', '00100', '01000', '00100', '00010', '00001'],
  '$': ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  'x': ['00000', '00000', '10001', '01010', '00100', '01010', '10001'],
};

function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function drawText(cv: Canvas, x: number, y: number, s: string, c: RGB, scale = 1): void {
  const up = s.toUpperCase();
  for (let ci = 0; ci < up.length; ci++) {
    const g = FONT[up[ci]!] ?? FONT[' ']!;
    for (let r = 0; r < 7; r++) {
      const row = g[r]!;
      for (let col = 0; col < 5; col++) {
        if (row[col] === '1') cv.fill(x + ci * 6 * scale + col * scale, y + r * scale, scale, scale, c);
      }
    }
  }
}
function drawTextRight(cv: Canvas, xRight: number, y: number, s: string, c: RGB, scale = 1): void {
  drawText(cv, xRight - textWidth(s, scale), y, s, c, scale);
}
function drawTextCenter(cv: Canvas, cx: number, y: number, s: string, c: RGB, scale = 1): void {
  drawText(cv, cx - Math.floor(textWidth(s, scale) / 2), y, s, c, scale);
}
// Wrap a string into lines of at most maxChars characters, splitting on spaces.
function wrap(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (cur === '') cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur !== '') lines.push(cur);
  return lines;
}
// Truncate with ellipsis to fit maxChars.
function trunc(s: string, maxChars: number): string {
  if (s.length <= maxChars) return s;
  return s.slice(0, Math.max(0, maxChars - 1)) + '.';
}

// ------------------------------------------------------------- hand-drawn scenes
// Each scene draws inside a square box of side s at (x, y). u = s/60 for scale.
type SceneFn = (cv: Canvas, x: number, y: number, s: number) => void;
function tileBg(cv: Canvas, x: number, y: number, s: number, c: RGB): void {
  cv.fill(x, y, s, s, c);
  cv.rect(x, y, s, s, LGREY);
}

// 1. Courthouse + flag (Fort Hood execution)
const sceneCourt: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, CREAM);
  cv.fill(x + 8 * u, y + 38 * u, 44 * u, 4 * u, NAVY); // base
  cv.fill(x + 12 * u, y + 34 * u, 36 * u, 4 * u, NAVY);
  for (let i = 0; i < 4; i++) cv.fill(x + (13 + i * 10) * u, y + 16 * u, 4 * u, 18 * u, NAVY);
  cv.tri(x + 8 * u, y + 16 * u, x + 30 * u, y + 4 * u, x + 52 * u, y + 16 * u, RED); // pediment
  cv.line(x + 50 * u, y + 4 * u, x + 50 * u, y + 20 * u, INK, 2 * u); // flagpole
  cv.fill(x + 50 * u, y + 4 * u, 8 * u, 5 * u, RED); // flag
  cv.fill(x + 20 * u, y + 46 * u, 20 * u, 8 * u, GOLD); // steps
};

// 2. Tunnel fire (China tunnel blaze)
const sceneTunnel: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [40, 40, 48]);
  cv.fill(x + 10 * u, y + 14 * u, 40 * u, 34 * u, [70, 70, 80]); // tunnel mouth
  cv.fill(x + 16 * u, y + 20 * u, 28 * u, 22 * u, [20, 20, 26]); // dark inside
  cv.tri(x + 26 * u, y + 44 * u, x + 30 * u, y + 22 * u, x + 34 * u, y + 44 * u, ORANGE); // flame
  cv.tri(x + 20 * u, y + 44 * u, x + 24 * u, y + 30 * u, x + 28 * u, y + 44 * u, GOLD);
  cv.tri(x + 32 * u, y + 44 * u, x + 37 * u, y + 28 * u, x + 41 * u, y + 44 * u, RED);
  cv.fill(x + 18 * u, y + 44 * u, 24 * u, 4 * u, [120, 120, 130]); // road
  cv.disc(x + 22 * u, y + 10 * u, 3 * u, GREY); // smoke
  cv.disc(x + 30 * u, y + 6 * u, 4 * u, GREY);
};

// 3. Jet over sea (F-16 down near Hormuz)
const sceneJet: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, SKY);
  cv.fill(x, y + 44 * u, 60 * u, 16 * u, BLUE); // sea
  cv.line(x + 4 * u, y + 48 * u, x + 56 * u, y + 48 * u, WHITE, u);
  cv.line(x + 8 * u, y + 54 * u, x + 52 * u, y + 54 * u, WHITE, u);
  // jet diving
  cv.poly([[x + 14 * u, y + 26 * u], [x + 40 * u, y + 34 * u], [x + 14 * u, y + 38 * u], [x + 20 * u, y + 32 * u]], [70, 76, 86]);
  cv.tri(x + 40 * u, y + 34 * u, x + 48 * u, y + 30 * u, x + 46 * u, y + 38 * u, [70, 76, 86]);
  cv.tri(x + 22 * u, y + 30 * u, x + 26 * u, y + 22 * u, x + 30 * u, y + 31 * u, [70, 76, 86]); // wing
  cv.disc(x + 44 * u, y + 40 * u, 3 * u, ORANGE); // fire
  cv.disc(x + 46 * u, y + 44 * u, 2 * u, GOLD);
  // rescue boat
  cv.fill(x + 38 * u, y + 50 * u, 16 * u, 3 * u, ORANGE);
  cv.fill(x + 42 * u, y + 46 * u, 4 * u, 4 * u, WHITE);
};

// 4. Missile shield over skyline (Riyadh / Houthi threat)
const sceneShield: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [30, 36, 54]);
  // skyline
  cv.fill(x + 6 * u, y + 34 * u, 8 * u, 20 * u, [90, 100, 120]);
  cv.fill(x + 18 * u, y + 26 * u, 8 * u, 28 * u, [110, 120, 140]);
  cv.fill(x + 30 * u, y + 38 * u, 8 * u, 16 * u, [90, 100, 120]);
  cv.fill(x + 42 * u, y + 30 * u, 10 * u, 24 * u, [110, 120, 140]);
  cv.tri(x + 18 * u, y + 26 * u, x + 22 * u, y + 18 * u, x + 26 * u, y + 26 * u, [110, 120, 140]); // spire
  // incoming missile streak
  cv.line(x + 8 * u, y + 8 * u, x + 26 * u, y + 22 * u, GOLD, 2 * u);
  cv.disc(x + 8 * u, y + 8 * u, 3 * u, ORANGE);
  // shield
  cv.poly([[x + 36 * u, y + 8 * u], [x + 54 * u, y + 8 * u], [x + 54 * u, y + 24 * u], [x + 45 * u, y + 34 * u], [x + 36 * u, y + 24 * u]], BLUE);
  cv.line(x + 45 * u, y + 12 * u, x + 45 * u, y + 28 * u, WHITE, 2 * u);
  cv.line(x + 40 * u, y + 16 * u, x + 50 * u, y + 16 * u, WHITE, 2 * u);
};

// 5. Podium + microphone (Trump speech)
const scenePodium: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, NAVY2);
  cv.fill(x + 18 * u, y + 30 * u, 24 * u, 22 * u, [120, 90, 50]); // podium
  cv.fill(x + 18 * u, y + 30 * u, 24 * u, 4 * u, GOLD);
  cv.disc(x + 30 * u, y + 16 * u, 8 * u, [232, 196, 160]); // head
  cv.fill(x + 20 * u, y + 24 * u, 20 * u, 8 * u, INK); // shoulders
  cv.line(x + 38 * u, y + 26 * u, x + 44 * u, y + 18 * u, GREY, 2 * u); // mic arm
  cv.disc(x + 44 * u, y + 17 * u, 3 * u, GREY);
  cv.fill(x + 24 * u, y + 40 * u, 12 * u, 6 * u, WHITE); // paper
  cv.line(x + 8 * u, y + 8 * u, x + 52 * u, y + 8 * u, RED, 2 * u); // bunting line
  cv.tri(x + 12 * u, y + 8 * u, x + 16 * u, y + 8 * u, x + 14 * u, y + 14 * u, RED);
  cv.tri(x + 28 * u, y + 8 * u, x + 32 * u, y + 8 * u, x + 30 * u, y + 14 * u, WHITE);
  cv.tri(x + 44 * u, y + 8 * u, x + 48 * u, y + 8 * u, x + 46 * u, y + 14 * u, BLUE);
};

// 6. Spy dossier (MI6 toll)
const sceneSpy: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [38, 44, 58]);
  cv.disc(x + 30 * u, y + 20 * u, 10 * u, [232, 196, 160]); // head
  cv.fill(x + 14 * u, y + 30 * u, 32 * u, 22 * u, INK); // coat
  cv.fill(x + 26 * u, y + 30 * u, 8 * u, 10 * u, WHITE); // shirt
  cv.tri(x + 30 * u, y + 30 * u, x + 27 * u, y + 38 * u, x + 33 * u, y + 38 * u, RED); // tie
  cv.fill(x + 8 * u, y + 6 * u, 44 * u, 6 * u, [60, 66, 80]); // hat brim
  cv.fill(x + 16 * u, y + 0 * u, 28 * u, 8 * u, INK); // hat
  // dossier
  cv.fill(x + 38 * u, y + 38 * u, 18 * u, 14 * u, SAND);
  cv.line(x + 41 * u, y + 42 * u, x + 53 * u, y + 42 * u, RED, u);
  cv.line(x + 41 * u, y + 46 * u, x + 53 * u, y + 46 * u, INK, u);
  cv.line(x + 41 * u, y + 50 * u, x + 49 * u, y + 50 * u, INK, u);
  cv.disc(x + 52 * u, y + 14 * u, 4 * u, RED); // red stamp dot
};

// 7. Christmas tree + drone (Ukraine strikes)
const sceneTree: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [24, 40, 56]);
  // tree
  cv.tri(x + 18 * u, y + 44 * u, x + 30 * u, y + 16 * u, x + 42 * u, y + 44 * u, GREEN);
  cv.tri(x + 20 * u, y + 50 * u, x + 30 * u, y + 30 * u, x + 40 * u, y + 50 * u, [28, 100, 50]);
  cv.fill(x + 27 * u, y + 50 * u, 6 * u, 6 * u, [120, 90, 50]); // trunk
  cv.disc(x + 30 * u, y + 12 * u, 3 * u, GOLD); // star
  cv.disc(x + 24 * u, y + 30 * u, 2 * u, RED);
  cv.disc(x + 36 * u, y + 34 * u, 2 * u, GOLD);
  cv.disc(x + 28 * u, y + 42 * u, 2 * u, WHITE);
  // drone
  cv.fill(x + 44 * u, y + 8 * u, 12 * u, 3 * u, GREY);
  cv.line(x + 42 * u, y + 7 * u, x + 46 * u, y + 7 * u, WHITE, u);
  cv.line(x + 52 * u, y + 7 * u, x + 56 * u, y + 7 * u, WHITE, u);
  cv.disc(x + 50 * u, y + 12 * u, 2 * u, RED);
  cv.line(x + 50 * u, y + 14 * u, x + 44 * u, y + 26 * u, ORANGE, u); // streak
};

// 8. Tent in flood water (Gaza)
const sceneFlood: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [200, 222, 236]);
  cv.line(x + 10 * u, y + 6 * u, x + 8 * u, y + 14 * u, BLUE, u); // rain
  cv.line(x + 26 * u, y + 4 * u, x + 24 * u, y + 12 * u, BLUE, u);
  cv.line(x + 46 * u, y + 8 * u, x + 44 * u, y + 16 * u, BLUE, u);
  cv.fill(x, y + 40 * u, 60 * u, 20 * u, [60, 120, 180]); // water
  cv.line(x + 4 * u, y + 46 * u, x + 56 * u, y + 46 * u, WHITE, u);
  cv.line(x + 10 * u, y + 52 * u, x + 50 * u, y + 52 * u, WHITE, u);
  // tent
  cv.tri(x + 14 * u, y + 42 * u, x + 30 * u, y + 18 * u, x + 46 * u, y + 42 * u, SAND);
  cv.tri(x + 26 * u, y + 42 * u, x + 30 * u, y + 30 * u, x + 34 * u, y + 42 * u, INK); // door
  cv.line(x + 30 * u, y + 18 * u, x + 30 * u, y + 10 * u, INK, 2 * u); // pole
};

// 9. Mountains + mine (Pakistan)
const sceneMine: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [226, 214, 188]);
  cv.tri(x + 2 * u, y + 46 * u, x + 18 * u, y + 12 * u, x + 34 * u, y + 46 * u, [120, 110, 96]);
  cv.tri(x + 14 * u, y + 18 * u, x + 18 * u, y + 12 * u, x + 22 * u, y + 18 * u, WHITE); // snowcap
  cv.tri(x + 26 * u, y + 46 * u, x + 44 * u, y + 18 * u, x + 58 * u, y + 46 * u, [140, 128, 110]);
  cv.tri(x + 40 * u, y + 24 * u, x + 44 * u, y + 18 * u, x + 48 * u, y + 24 * u, WHITE);
  cv.fill(x + 22 * u, y + 40 * u, 16 * u, 14 * u, [70, 64, 56]); // mine mouth
  cv.fill(x + 26 * u, y + 44 * u, 8 * u, 10 * u, [20, 18, 16]);
  cv.disc(x + 48 * u, y + 10 * u, 4 * u, GOLD); // sun
  cv.line(x + 6 * u, y + 52 * u, x + 54 * u, y + 52 * u, [90, 82, 70], 2 * u); // track
};

// 10. Chip fab (TSMC / Nvidia)
const sceneChip: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [22, 34, 52]);
  for (let i = 0; i < 5; i++) {
    cv.fill(x + (14 + i * 6) * u, y + 8 * u, 2 * u, 6 * u, GOLD); // top pins
    cv.fill(x + (14 + i * 6) * u, y + 46 * u, 2 * u, 6 * u, GOLD); // bottom pins
    cv.fill(x + 8 * u, y + (14 + i * 6) * u, 6 * u, 2 * u, GOLD); // left pins
    cv.fill(x + 46 * u, y + (14 + i * 6) * u, 6 * u, 2 * u, GOLD); // right pins
  }
  cv.fill(x + 14 * u, y + 14 * u, 32 * u, 32 * u, TEAL);
  cv.fill(x + 20 * u, y + 20 * u, 20 * u, 20 * u, [10, 60, 54]);
  cv.disc(x + 30 * u, y + 30 * u, 6 * u, GOLD);
  cv.line(x + 20 * u, y + 20 * u, x + 40 * u, y + 40 * u, [140, 220, 210], u);
  cv.line(x + 40 * u, y + 20 * u, x + 20 * u, y + 40 * u, [140, 220, 210], u);
};

// 11. Padlock with crack (crypto weakness)
const sceneLock: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, CREAM);
  cv.ring(x + 30 * u, y + 20 * u, 10 * u, GREY, 3 * u); // shackle
  cv.fill(x + 14 * u, y + 26 * u, 32 * u, 24 * u, GOLD); // body
  cv.fill(x + 14 * u, y + 26 * u, 32 * u, 4 * u, [200, 150, 40]);
  cv.line(x + 30 * u, y + 30 * u, x + 26 * u, y + 36 * u, RED, 2 * u); // crack
  cv.line(x + 26 * u, y + 36 * u, x + 32 * u, y + 42 * u, RED, 2 * u);
  cv.line(x + 32 * u, y + 42 * u, x + 28 * u, y + 48 * u, RED, 2 * u);
  cv.disc(x + 30 * u, y + 38 * u, 3 * u, INK); // keyhole
  cv.fill(x + 29 * u, y + 38 * u, 2 * u, 5 * u, INK);
};

// 12. Football + goal (sport)
const sceneBall: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [34, 110, 58]);
  cv.fill(x, y + 46 * u, 60 * u, 14 * u, [28, 92, 48]); // pitch
  cv.line(x + 4 * u, y + 52 * u, x + 56 * u, y + 52 * u, WHITE, u);
  // goal
  cv.line(x + 8 * u, y + 18 * u, x + 8 * u, y + 40 * u, WHITE, 2 * u);
  cv.line(x + 8 * u, y + 18 * u, x + 30 * u, y + 18 * u, WHITE, 2 * u);
  cv.line(x + 30 * u, y + 18 * u, x + 30 * u, y + 40 * u, WHITE, 2 * u);
  // ball
  cv.disc(x + 42 * u, y + 34 * u, 9 * u, WHITE);
  cv.poly([[x + 39 * u, y + 31 * u], [x + 45 * u, y + 31 * u], [x + 47 * u, y + 36 * u], [x + 42 * u, y + 39 * u], [x + 37 * u, y + 36 * u]], INK);
  cv.line(x + 42 * u, y + 25 * u, x + 42 * u, y + 31 * u, INK, u);
};

// 13. Corgi in a Christmas jumper
const sceneCorgi: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [240, 228, 210]);
  // body
  cv.fill(x + 12 * u, y + 30 * u, 32 * u, 14 * u, [200, 140, 80]);
  cv.fill(x + 12 * u, y + 30 * u, 32 * u, 6 * u, RED); // jumper
  cv.line(x + 12 * u, y + 36 * u, x + 44 * u, y + 36 * u, GREEN, 2 * u);
  // head
  cv.disc(x + 46 * u, y + 26 * u, 9 * u, [200, 140, 80]);
  cv.tri(x + 40 * u, y + 20 * u, x + 42 * u, y + 12 * u, x + 46 * u, y + 19 * u, [200, 140, 80]); // ear
  cv.tri(x + 48 * u, y + 19 * u, x + 52 * u, y + 12 * u, x + 54 * u, y + 20 * u, [200, 140, 80]); // ear
  cv.disc(x + 49 * u, y + 25 * u, 1 * u, INK); // eye
  cv.disc(x + 54 * u, y + 29 * u, 2 * u, INK); // nose
  // legs
  cv.fill(x + 16 * u, y + 44 * u, 4 * u, 8 * u, [200, 140, 80]);
  cv.fill(x + 36 * u, y + 44 * u, 4 * u, 8 * u, [200, 140, 80]);
  // tail
  cv.fill(x + 8 * u, y + 28 * u, 5 * u, 5 * u, WHITE);
  // snow
  cv.disc(x + 10 * u, y + 10 * u, 1 * u, WHITE);
  cv.disc(x + 24 * u, y + 8 * u, 1 * u, WHITE);
  cv.disc(x + 52 * u, y + 8 * u, 1 * u, WHITE);
};

// 14. Blazing sun over waves (El Nino)
const sceneSun: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [250, 226, 170]);
  cv.disc(x + 30 * u, y + 24 * u, 12 * u, ORANGE);
  for (let a = 0; a < 12; a++) {
    const rad = (a * 30 * Math.PI) / 180;
    cv.line(x + 30 * u, y + 24 * u, Math.round(x + 30 * u + 19 * u * Math.cos(rad)), Math.round(y + 24 * u + 19 * u * Math.sin(rad)), GOLD, 2 * u);
  }
  cv.disc(x + 30 * u, y + 24 * u, 12 * u, GOLD);
  cv.fill(x, y + 42 * u, 60 * u, 18 * u, [40, 110, 170]); // sea
  cv.line(x + 4 * u, y + 48 * u, x + 56 * u, y + 48 * u, WHITE, 2 * u);
  cv.line(x + 8 * u, y + 54 * u, x + 52 * u, y + 54 * u, WHITE, u);
  // thermometer
  cv.fill(x + 48 * u, y + 8 * u, 4 * u, 20 * u, WHITE);
  cv.disc(x + 50 * u, y + 30 * u, 5 * u, RED);
  cv.fill(x + 49 * u, y + 14 * u, 2 * u, 16 * u, RED);
};

// 15. Mars moons mission (rocket + planet)
const sceneMars: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [18, 20, 40]);
  cv.disc(x + 12 * u, y + 12 * u, 1 * u, WHITE);
  cv.disc(x + 50 * u, y + 8 * u, 1 * u, WHITE);
  cv.disc(x + 54 * u, y + 30 * u, 1 * u, WHITE);
  cv.disc(x + 8 * u, y + 40 * u, 1 * u, WHITE);
  // planet
  cv.disc(x + 40 * u, y + 40 * u, 12 * u, [190, 90, 50]);
  cv.line(x + 30 * u, y + 36 * u, x + 50 * u, y + 36 * u, [160, 70, 40], 2 * u);
  cv.line(x + 30 * u, y + 44 * u, x + 50 * u, y + 44 * u, [160, 70, 40], 2 * u);
  // small moon
  cv.disc(x + 22 * u, y + 46 * u, 4 * u, GREY);
  // rocket
  cv.tri(x + 16 * u, y + 10 * u, x + 22 * u, y + 22 * u, x + 10 * u, y + 22 * u, WHITE);
  cv.fill(x + 10 * u, y + 22 * u, 12 * u, 10 * u, RED);
  cv.tri(x + 10 * u, y + 32 * u, x + 16 * u, y + 26 * u, x + 14 * u, y + 36 * u, ORANGE);
  cv.tri(x + 22 * u, y + 32 * u, x + 16 * u, y + 26 * u, x + 18 * u, y + 36 * u, ORANGE);
  cv.disc(x + 16 * u, y + 38 * u, 2 * u, GOLD);
};

// 16. Scales of justice (EU war crimes / Mangione)
const sceneScales: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, CREAM);
  cv.line(x + 30 * u, y + 10 * u, x + 30 * u, y + 48 * u, INK, 2 * u); // post
  cv.line(x + 12 * u, y + 14 * u, x + 48 * u, y + 14 * u, INK, 2 * u); // beam
  cv.line(x + 12 * u, y + 14 * u, x + 8 * u, y + 28 * u, INK, u);
  cv.line(x + 12 * u, y + 14 * u, x + 16 * u, y + 28 * u, INK, u);
  cv.line(x + 48 * u, y + 14 * u, x + 44 * u, y + 28 * u, INK, u);
  cv.line(x + 48 * u, y + 14 * u, x + 52 * u, y + 28 * u, INK, u);
  cv.tri(x + 4 * u, y + 28 * u, x + 12 * u, y + 28 * u, x + 8 * u, y + 36 * u, GOLD); // pan
  cv.tri(x + 44 * u, y + 28 * u, x + 52 * u, y + 28 * u, x + 48 * u, y + 36 * u, GOLD);
  cv.fill(x + 22 * u, y + 48 * u, 16 * u, 4 * u, INK); // base
  cv.disc(x + 30 * u, y + 8 * u, 2 * u, GOLD);
};

// 17. Hospital cross (Lula lesion removed)
const sceneHospital: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, WHITE);
  cv.fill(x + 6 * u, y + 20 * u, 48 * u, 32 * u, [220, 232, 240]); // building
  cv.fill(x + 6 * u, y + 20 * u, 48 * u, 4 * u, BLUE);
  for (let i = 0; i < 4; i++) cv.fill(x + (11 + i * 11) * u, y + 30 * u, 6 * u, 8 * u, SKY);
  cv.fill(x + 24 * u, y + 42 * u, 12 * u, 10 * u, INK); // door
  cv.disc(x + 30 * u, y + 12 * u, 9 * u, RED); // cross badge
  cv.fill(x + 28 * u, y + 5 * u, 4 * u, 14 * u, WHITE);
  cv.fill(x + 23 * u, y + 10 * u, 14 * u, 4 * u, WHITE);
};

// 18. Globe (UN / Hormuz diplomacy)
const sceneGlobe: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, SKY);
  cv.disc(x + 30 * u, y + 30 * u, 20 * u, BLUE);
  cv.disc(x + 30 * u, y + 30 * u, 20 * u, [40, 100, 170]);
  cv.poly([[x + 18 * u, y + 22 * u], [x + 28 * u, y + 18 * u], [x + 34 * u, y + 26 * u], [x + 26 * u, y + 30 * u], [x + 18 * u, y + 30 * u]], GREEN);
  cv.poly([[x + 36 * u, y + 36 * u], [x + 46 * u, y + 34 * u], [x + 48 * u, y + 44 * u], [x + 38 * u, y + 46 * u]], GREEN);
  cv.line(x + 30 * u, y + 10 * u, x + 30 * u, y + 50 * u, [160, 200, 230], u);
  cv.line(x + 10 * u, y + 30 * u, x + 50 * u, y + 30 * u, [160, 200, 230], u);
  cv.ring(x + 30 * u, y + 30 * u, 20 * u, WHITE, 2 * u);
};

// 19. Falling chart (Nvidia delay)
const sceneChart: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, WHITE);
  cv.line(x + 8 * u, y + 10 * u, x + 8 * u, y + 50 * u, GREY, u); // axes
  cv.line(x + 8 * u, y + 50 * u, x + 54 * u, y + 50 * u, GREY, u);
  cv.line(x + 10 * u, y + 16 * u, x + 20 * u, y + 20 * u, GREEN, 2 * u);
  cv.line(x + 20 * u, y + 20 * u, x + 30 * u, y + 18 * u, GREEN, 2 * u);
  cv.line(x + 30 * u, y + 18 * u, x + 40 * u, y + 34 * u, RED, 2 * u);
  cv.line(x + 40 * u, y + 34 * u, x + 52 * u, y + 46 * u, RED, 2 * u);
  cv.tri(x + 52 * u, y + 46 * u, x + 46 * u, y + 44 * u, x + 50 * u, y + 52 * u, RED); // arrowhead
  cv.disc(x + 30 * u, y + 18 * u, 2 * u, GREEN);
  cv.fill(x + 12 * u, y + 44 * u, 8 * u, 6 * u, RED);
  cv.fill(x + 24 * u, y + 40 * u, 8 * u, 10 * u, RED);
};

// 20. Satellite (China space test)
const sceneSat: SceneFn = (cv, x, y, s) => {
  const u = s / 60;
  tileBg(cv, x, y, s, [16, 20, 38]);
  cv.disc(x + 10 * u, y + 10 * u, 1 * u, WHITE);
  cv.disc(x + 50 * u, y + 14 * u, 1 * u, WHITE);
  cv.disc(x + 46 * u, y + 48 * u, 1 * u, WHITE);
  cv.fill(x + 24 * u, y + 22 * u, 12 * u, 14 * u, GOLD); // body
  cv.fill(x + 24 * u, y + 22 * u, 12 * u, 3 * u, [220, 180, 60]);
  cv.fill(x + 8 * u, y + 24 * u, 14 * u, 10 * u, BLUE); // panel
  cv.fill(x + 38 * u, y + 24 * u, 14 * u, 10 * u, BLUE);
  cv.line(x + 22 * u, y + 29 * u, x + 24 * u, y + 29 * u, GREY, u);
  cv.line(x + 36 * u, y + 29 * u, x + 38 * u, y + 29 * u, GREY, u);
  cv.disc(x + 30 * u, y + 44 * u, 3 * u, RED); // projectile
  cv.line(x + 30 * u, y + 38 * u, x + 30 * u, y + 44 * u, ORANGE, 2 * u);
  cv.line(x + 12 * u, y + 46 * u, x + 48 * u, y + 46 * u, [120, 140, 170], u); // orbit arc
};

// ------------------------------------------------------------------ the day
// 44 stories, all events that happened or were first reported on Sunday 6 Dec
// 2026, as reported by AP, AFP, Reuters, BBC, UN News, WSJ and PBS.
// "*" after a tag = happened 5 Dec, first reported 6 Dec. "TBC" = unconfirmed.
interface Lead { scene: SceneFn; tag: string; head: string; sub: string }
interface Tile { scene: SceneFn; tag: string; head: string; sub: string }

const LEADS: Lead[] = [
  {
    scene: sceneCourt, tag: 'USA - JUSTICE',
    head: 'FIRING SQUAD AT FORT HOOD',
    sub: 'US military executes 2009 gunman Nidal Hasan - the first military execution since 1961.',
  },
  {
    scene: sceneTunnel, tag: 'CHINA - DISASTER',
    head: '26 KILLED IN CHINA TUNNEL FIRE',
    sub: 'A truck blaze traps drivers in an expressway tunnel in eastern China, state media say.',
  },
  {
    scene: sceneJet, tag: 'GULF - MILITARY',
    head: 'F-16 DOWN OVER THE GULF',
    sub: 'Jet crashes near the Strait of Hormuz; pilot rescued by drone boat. Cause: TBC.',
  },
];

const TILES: Tile[] = [
  { scene: scenePodium, tag: 'USA', head: 'TRUMP AT REAGAN LIBRARY', sub: 'Defends foreign policy; warns of 300% tariffs on firms not building in US.' },
  { scene: sceneSpy, tag: 'UK', head: 'MI6: 600,000 RUSSIAN DEAD', sub: 'Spy chief puts Russian war dead in Ukraine above 600,000 since 2022.' },
  { scene: sceneScales, tag: 'EU', head: 'EU: STRIKES ARE WAR CRIMES', sub: 'Kaja Kallas condemns Russian attacks on civilians in Ukraine.' },
  { scene: sceneTree, tag: 'UKRAINE', head: '12 KILLED IN UKRAINE*', sub: 'Russia fired 25 missiles and 123 drones, Kyiv says; power cuts nationwide.' },
  { scene: sceneFlood, tag: 'GAZA', head: 'GAZA FLOODS HIT TENT CAMPS', sub: 'Floodwater raises disease risk; suspected meningitis cases quadruple.' },
  { scene: sceneMine, tag: 'PAKISTAN', head: 'MINE ATTACK: 8 DEAD', sub: 'Gunmen kill 8 at Barrick gold mine; all 7 attackers slain, hostages freed.' },
  { scene: sceneHospital, tag: 'BRAZIL', head: 'LULA HAS LESION REMOVED', sub: 'Brazil president has a cancerous skin lesion taken off, palace says.' },
  { scene: sceneShield, tag: 'USA', head: 'ICE SHOOTING IN TEXAS', sub: 'Agent critically injures a man in San Antonio; victim stable, family says.' },
  { scene: sceneGlobe, tag: 'UN', head: 'UN CHIEF ON HORMUZ', sub: 'Guterres: strait can reopen if Iran keeps nuclear rights, US accepts them.' },
  { scene: sceneSat, tag: 'CHINA', head: 'CHINA TESTED SPACE WEAPON', sub: 'Reuters: satellite shot at a missile in Oct - a first known demo of its kind.' },
  { scene: sceneLock, tag: 'TECH', head: 'AI FINDS CRYPTO FLAW', sub: 'OpenAI and Anthropic warn of flaws in the maths behind internet security.' },
  { scene: sceneChart, tag: 'USA', head: 'NVIDIA DELAYS FILING', sub: 'Control lapses found; CEO Huang under independent inquiry, filings show.' },
  { scene: sceneChip, tag: 'USA', head: 'TSMC FIFTH ARIZONA FAB', sub: 'Trump joins groundbreaking with Apple, AMD, Broadcom and Qualcomm chiefs.' },
  { scene: sceneScales, tag: 'USA', head: "MANGIONE: 'NOT A HERO'", sub: 'Lawyers seek a 25-year maximum; he apologises to the victim\'s family.' },
  { scene: sceneCorgi, tag: 'UK', head: 'CORGIS IN XMAS JUMPERS', sub: 'London stroll honours the late Queen Elizabeth II in festive knitwear.' },
  { scene: sceneBall, tag: 'ENGLAND', head: 'UNITED WIN AFTER BUS ROW', sub: 'Fans block the team coach; United still beat Coventry 3-1 at Old Trafford.' },
  { scene: sceneSun, tag: 'CLIMATE', head: 'RECORD EL NINO PEAKS', sub: 'WMO: peak due Dec-Jan; Nov was the first month 2C above pre-industrial.' },
  { scene: sceneChip, tag: 'JAPAN', head: 'JAPAN EYES $18.8BN AID', sub: 'Household aid package of up to $18.8bn a year under discussion, reports say.' },
  { scene: sceneTunnel, tag: 'RUSSIA', head: 'SAROV BLAST: 5 DEAD*', sub: 'Munitions blast kills 5 at a Russian nuclear centre, authorities say.' },
  { scene: sceneCourt, tag: 'N. KOREA', head: 'KIM BACK FROM CHINA', sub: 'North Korean leader returns home after a trip to Beijing.' },
];

// One line each, three columns of seven.
const ALSO: string[] = [
  'Democrats seek curb on Iran war in shutdown talks',
  'Saudi coalition downs missile aimed at Riyadh',
  'Houthi missile hits pier at Saudi Farasan port',
  'US probes whether friendly fire downed F-16',
  'Guterres condemns West Bank church attacks',
  'First Ebola vaccine trial doses given',
  'Yemen water crisis deepens, UN warns',
  'Japan court recognises overseas same-sex marriage*',
  'Vatican report: nuns, friars abused by superiors*',
  'Trump: Putin unlikely at Florida G20 summit*',
  'Waltz named White House press secretary',
  'Judge lets Trump close Kennedy Center - not demolish it',
  'Flu surging across the US as holidays near',
  'Trumps light the National Christmas Tree',
  'Washington judge halts ban on trans girls in sport',
  "6 Indigenous dead in Paris 'human zoo' head home",
  "Canada's Carney: new climate plan, targets missed",
  'Somalia cholera surges as El Nino floods deepen',
  "Japan to fetch samples from Mars' moons",
  'Fortnite Infinite Season 1 launches, ends Chapters',
  'UK picks Quantinuum for quantum computing push',
];

const TIMELINE: string[] = [
  'TUNNEL FIRE TOLL: 26 DEAD IN CHINA',
  'F-16 DOWN NEAR HORMUZ',
  'MI6: 600,000 RUSSIANS KILLED',
  'EU: STRIKES MAY BE WAR CRIMES',
  'TRUMP SPEAKS AT REAGAN LIBRARY',
  'FORT HOOD EXECUTION DONE',
];

const REGIONS: [string, number][] = [
  ['N. AMERICA', 13], ['EUROPE', 9], ['MIDDLE EAST', 8],
  ['EAST + S. ASIA', 7], ['S. AMERICA', 2], ['AFRICA', 2], ['GLOBAL', 3],
];

// [lon, lat] of the day's datelines, plotted on the map.
const DOTS: [number, number][] = [
  [-97, 31], [47, 25], [56, 26], [30, 50], [34, 31], [116, 40], [-0.1, 51],
  [62, 29], [-48, -16], [139, 35], [125, 39], [45, 2], [-75, 45], [2, 49], [37, 56],
];

// Rough continent outlines in [lon, lat], equirectangular.
const CONTINENTS: [number, number][][] = [
  [[-168, 66], [-140, 70], [-125, 72], [-110, 70], [-95, 80], [-80, 73], [-75, 62], [-60, 55], [-55, 47], [-70, 44], [-75, 38], [-80, 32], [-85, 30], [-90, 21], [-97, 16], [-105, 20], [-115, 28], [-125, 40], [-125, 49], [-140, 60], [-168, 66]],
  [[-80, 10], [-60, 8], [-50, 0], [-40, -5], [-35, -10], [-40, -20], [-50, -30], [-60, -38], [-70, -52], [-73, -40], [-75, -20], [-80, -5], [-80, 10]],
  [[-10, 36], [-9, 43], [-2, 48], [0, 51], [5, 53], [8, 57], [10, 59], [18, 56], [21, 55], [24, 58], [28, 60], [30, 62], [32, 70], [40, 68], [45, 66], [40, 60], [35, 55], [30, 50], [28, 45], [23, 40], [19, 42], [12, 44], [3, 43], [-2, 37], [-10, 36]],
  [[-17, 15], [-10, 30], [0, 35], [10, 37], [20, 32], [32, 31], [35, 28], [40, 15], [43, 11], [48, 10], [51, 0], [40, -10], [35, -20], [30, -30], [20, -35], [15, -30], [12, -18], [9, -1], [4, 6], [-8, 5], [-17, 15]],
  [[40, 68], [55, 70], [70, 72], [90, 75], [110, 76], [130, 72], [150, 70], [170, 66], [178, 65], [162, 60], [158, 52], [142, 50], [140, 40], [130, 35], [122, 30], [110, 20], [105, 10], [100, 8], [95, 15], [90, 22], [80, 8], [75, 20], [70, 25], [60, 25], [55, 28], [50, 30], [45, 30], [40, 35], [40, 68]],
  [[113, -22], [114, -30], [120, -34], [130, -32], [140, -38], [150, -37], [153, -27], [146, -19], [142, -11], [135, -12], [130, -13], [122, -17], [113, -22]],
];

// ------------------------------------------------------------------ layout
function drawHeader(cv: Canvas): void {
  cv.fill(0, 0, W, 96, NAVY);
  cv.fill(0, 92, W, 4, GOLD);
  drawText(cv, 16, 12, 'THE WORLD IN ONE PAGE', WHITE, 3);
  drawTextRight(cv, W - 16, 16, 'NEWS-IMAGE DAILY', [180, 196, 220], 1);
  drawText(cv, 16, 46, 'SUNDAY 6 DECEMBER 2026', GOLD, 4);
  drawTextRight(cv, W - 16, 56, '44 STORIES - 15 DATELINES', WHITE, 2);
}

function drawLeads(cv: Canvas): void {
  const ys = 104, h = 128;
  for (let i = 0; i < 3; i++) {
    const L = LEADS[i]!;
    const x = 8 + i * 340;
    cv.fill(x, ys, 328, h, WHITE);
    cv.rect(x, ys, 328, h, LGREY);
    cv.fill(x, ys, 328, 4, RED);
    L.scene(cv, x + 8, ys + 14, 100);
    drawText(cv, x + 116, ys + 14, L.tag, RED, 1);
    const head = wrap(L.head, 15);
    for (let j = 0; j < head.length && j < 3; j++) drawText(cv, x + 116, ys + 28 + j * 15, head[j]!, INK, 2);
    const sub = wrap(L.sub, 33);
    for (let j = 0; j < sub.length && j < 3; j++) drawText(cv, x + 116, ys + 78 + j * 10, sub[j]!, GREY, 1);
  }
}

function drawMap(cv: Canvas): void {
  const mx = 8, my = 240, mw = 688, mh = 112;
  cv.fill(mx, my, mw, mh, SEA);
  cv.rect(mx, my, mw, mh, LGREY);
  drawText(cv, mx + 8, my + 6, 'WHERE IT HAPPENED', NAVY, 2);
  const px = (lon: number): number => mx + Math.round(((lon + 180) / 360) * mw);
  const py = (lat: number): number => my + 14 + Math.round(((90 - lat) / 150) * (mh - 14));
  for (const cont of CONTINENTS) {
    cv.poly(cont.map(([lo, la]) => [px(lo), py(la)] as [number, number]), LAND);
  }
  for (const [lo, la] of DOTS) {
    cv.disc(px(lo), py(la), 4, RED);
    cv.ring(px(lo), py(la), 6, WHITE, 1);
  }
  // a few labels, spread so they do not collide
  drawText(cv, px(30) - 30, py(50) - 12, 'KYIV', INK, 1);
  drawText(cv, px(56) + 10, py(26) - 4, 'RIYADH', INK, 1);
  drawText(cv, px(116) - 10, py(40) + 10, 'BEIJING', INK, 1);
  drawText(cv, px(-0.1) - 26, py(51) - 12, 'LONDON', INK, 1);
  drawText(cv, px(34) - 34, py(31) + 8, 'GAZA', INK, 1);
  // region panel
  const rx = 704, rw = 312;
  cv.fill(rx, my, rw, mh, CREAM);
  cv.rect(rx, my, rw, mh, LGREY);
  drawText(cv, rx + 10, my + 8, 'BY REGION', NAVY, 2);
  for (let i = 0; i < REGIONS.length; i++) {
    const [name, n] = REGIONS[i]!;
    const y = my + 30 + i * 11;
    drawText(cv, rx + 10, y, name, INK, 1);
    drawTextRight(cv, rx + rw - 10, y, String(n), RED, 1);
  }
  drawText(cv, rx + 10, my + 30 + 7 * 11, 'TOTAL', INK, 1);
  drawTextRight(cv, rx + rw - 10, my + 30 + 7 * 11, '44', RED, 1);
}

function drawTimeline(cv: Canvas): void {
  const y = 360, h = 44;
  cv.fill(8, y, 1008, h, NAVY2);
  drawText(cv, 16, y + 6, 'REPORTED', WHITE, 1);
  drawText(cv, 16, y + 16, 'THROUGH', WHITE, 1);
  drawText(cv, 16, y + 26, 'THE DAY', WHITE, 1);
  const cw = 146;
  for (let i = 0; i < 6; i++) {
    const x = 116 + i * (cw + 4);
    cv.fill(x, y + 4, cw, h - 8, [255, 255, 255]);
    cv.fill(x, y + 4, 18, h - 8, RED);
    drawText(cv, x + 5, y + 14, String(i + 1), WHITE, 2);
    const lines = wrap(TIMELINE[i]!, 17);
    for (let j = 0; j < lines.length && j < 2; j++) drawText(cv, x + 24, y + 8 + j * 11, lines[j]!, INK, 1);
    if (i < 5) drawText(cv, x + cw + 1, y + 14, '>', GOLD, 1);
  }
}

function drawGrid(cv: Canvas): void {
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 4; c++) {
      const t = TILES[r * 4 + c]!;
      const x = 8 + c * 256, y = 412 + r * 92;
      cv.fill(x, y, 240, 88, WHITE);
      cv.rect(x, y, 240, 88, LGREY);
      t.scene(cv, x + 5, y + 5, 50);
      drawText(cv, x + 5, y + 58, trunc(t.tag, 10), RED, 1);
      const head = wrap(t.head, 14);
      for (let j = 0; j < head.length && j < 2; j++) drawText(cv, x + 62, y + 8 + j * 15, head[j]!, INK, 2);
      const sub = wrap(t.sub, 28);
      for (let j = 0; j < sub.length && j < 3; j++) drawText(cv, x + 62, y + 42 + j * 10, sub[j]!, GREY, 1);
    }
  }
}

function drawAlso(cv: Canvas): void {
  const y0 = 876;
  drawText(cv, 8, y0, 'ALSO ON 6 DECEMBER', NAVY, 2);
  cv.fill(8, y0 + 16, 1008, 2, GOLD);
  for (let col = 0; col < 3; col++) {
    for (let row = 0; row < 7; row++) {
      const item = ALSO[col * 7 + row]!;
      const x = 8 + col * 340, y = y0 + 24 + row * 11;
      drawText(cv, x, y, '-', RED, 1);
      drawText(cv, x + 10, y, trunc(item, 52), INK, 1);
    }
  }
}

function drawFooter(cv: Canvas): void {
  const y = 972;
  cv.fill(0, y, W, H - y, NAVY);
  drawText(cv, 16, y + 8, 'SOURCES CHECKED 6 DEC: AP - AFP - REUTERS - BBC - UN NEWS - WSJ - PBS.  * = HAPPENED 5 DEC, FIRST REPORTED 6 DEC.', [200, 210, 225], 1);
  drawText(cv, 16, y + 20, 'TBC: CAUSE OF THE F-16 CRASH (US INQUIRY UNDER WAY); FULL DETAILS OF CHINA\'S OCTOBER SPACE TEST (SINGLE-SOURCE REPORT).', [200, 210, 225], 1);
  drawText(cv, 16, y + 32, 'EVERY OTHER FIGURE IS AS REPORTED. DRAWN IN CODE - NO PHOTO USED - ONE DAY, ONE IMAGE.', GOLD, 1);
  drawTextRight(cv, W - 16, y + 32, '1024 X 1024', [200, 210, 225], 1);
}

// -------------------------------------------------------------------- main
function main(): void {
  const cv = new Canvas();
  cv.fill(0, 0, W, H, PAPER);
  drawHeader(cv);
  drawLeads(cv);
  drawMap(cv);
  drawTimeline(cv);
  drawGrid(cv);
  drawAlso(cv);
  drawFooter(cv);
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(out, { recursive: true });
  const png = encodePNG(cv.buf, W, H);
  writeFileSync(join(out, 'entry.png'), png);
  console.log(`wrote ${join(out, 'entry.png')} (${png.length} bytes)`);
}

main();
