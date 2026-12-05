import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 768;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGB = [number, number, number];

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
  px[i + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
}

function roundRect(x: number, y: number, w: number, h: number, r: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const dx = xx < x + r ? x + r - xx : xx >= x + w - r ? xx - (x + w - r - 1) : 0;
      const dy = yy < y + r ? y + r - yy : yy >= y + h - r ? yy - (y + h - r - 1) : 0;
      if (dx * dx + dy * dy <= r * r || dx === 0 || dy === 0) setPx(xx, yy, c);
    }
  }
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++)
    for (let xx = cx - r; xx <= cx + r; xx++)
      if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r * r) setPx(xx, yy, c);
}

function ring(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++)
    for (let xx = cx - r; xx <= cx + r; xx++) {
      const d = (xx - cx) * (xx - cx) + (yy - cy) * (yy - cy);
      if (d <= r * r && d >= (r - 3) * (r - 3)) setPx(xx, yy, c);
    }
}

const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11110", "01000", "01000", "01000"],
  g: ["00000", "01110", "10001", "10001", "01111", "10001", "01110"],
  h: ["10000", "10000", "11110", "10001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "11110", "10001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11110", "10001", "11110", "10000", "10000"],
  q: ["00000", "00000", "01111", "10001", "01111", "00001", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11100", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function textW(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  let cx = x;
  for (const ch of s) {
    const glyph = FONT[ch] ?? FONT["?"];
    for (let gy = 0; gy < 7; gy++)
      for (let gx = 0; gx < 5; gx++)
        if (glyph[gy][gx] === "1") rect(cx + gx * scale, y + gy * scale, scale, scale, c);
    cx += 6 * scale;
  }
}

const ink: RGB = [17, 27, 33];
const gray: RGB = [102, 119, 129];
const white: RGB = [255, 255, 255];
const bg: RGB = [233, 228, 220];
const outBubble: RGB = [217, 253, 211];
const teal: RGB = [0, 128, 105];
const red: RGB = [214, 48, 49];

rect(0, 0, W, H, bg);
rect(0, 0, W, 54, white);
drawText(28, 16, "02:47", 3, ink);
drawText(W - 150, 16, "3%", 3, red);
rect(W - 86, 18, 46, 20, white);
rect(W - 86, 18, 46, 3, ink);
rect(W - 86, 35, 46, 3, ink);
rect(W - 86, 18, 3, 20, ink);
rect(W - 43, 18, 3, 20, ink);
rect(W - 83, 21, 8, 14, red);
rect(W - 38, 23, 5, 10, ink);

rect(0, 54, W, 92, white);
rect(0, 145, W, 2, [214, 214, 214]);
for (let i = 0; i < 16; i++) {
  setPx(34 + i, 100 - i, ink);
  setPx(35 + i, 100 - i, ink);
  setPx(34 + i, 100 + i, ink);
  setPx(35 + i, 100 + i, ink);
}
circle(104, 100, 30, teal);
drawText(96, 89, "B", 3, white);
drawText(150, 76, "Boss", 4, ink);
drawText(150, 112, "online", 2, gray);
ring(W - 92, 100, 17, gray);
ring(W - 42, 100, 17, gray);

for (let yy = 170; yy < H - 90; yy += 48)
  for (let xx = 24; xx < W; xx += 48) circle(xx + ((yy / 48) % 2) * 18, yy, 2, [238, 233, 224]);

roundRect(28, 160, W - 56, 78, 22, [250, 250, 250]);
roundRect(48, 178, 42, 42, 10, [255, 149, 0]);
drawText(60, 189, "C", 3, white);
drawText(108, 176, "Calendar", 3, ink);
drawText(108, 204, "Meeting started 12 min ago", 2, gray);
drawText(W - 92, 176, "now", 2, gray);

roundRect(W / 2 - 92, 252, 184, 42, 18, [255, 255, 255]);
drawText(W / 2 - textW("Today", 3) / 2, 263, "Today", 3, [90, 100, 105]);

function bubble(lines: string[], y: number, mine: boolean): number {
  const scale = 3;
  const lineH = 27;
  const padX = 22;
  const padY = 14;
  const w = Math.max(...lines.map((l) => textW(l, scale))) + padX * 2;
  const h = lines.length * lineH + padY * 2 + 18;
  const x = mine ? W - 34 - w : 34;
  roundRect(x + 2, y + 3, w, h, 20, [211, 205, 194]);
  roundRect(x, y, w, h, 20, mine ? outBubble : white);
  lines.forEach((line, i) => drawText(x + padX, y + padY + i * lineH, line, scale, ink));
  drawText(x + w - 76, y + h - 24, "02:47", 2, gray);
  return y + h;
}

let y = 314;
y = bubble(["Can you send the", "report?"], y, false) + 12;
y = bubble(["Yes. I ducking love", "deadlines."], y, true) + 12;
y = bubble(["ducking"], y, true) + 12;
y = bubble(["I will send it now."], y, true) + 12;
y = bubble(["Take your time. The", "duck sounds busy."], y, false) + 14;
roundRect(36, y + 5, 96, 42, 18, [211, 205, 194]);
roundRect(34, y + 2, 96, 42, 18, white);
circle(60, y + 23, 5, gray);
circle(82, y + 23, 5, gray);
circle(104, y + 23, 5, gray);

roundRect(24, 928, W - 112, 64, 30, white);
drawText(52, 947, "please ignore the duck", 3, ink);
rect(52 + textW("please ignore the duck", 3) + 8, 947, 3, 24, ink);
circle(W - 48, 960, 30, teal);
for (let i = 0; i < 18; i++) {
  rect(W - 58 + i, 960 - Math.floor(i / 3), 3, 3, white);
  rect(W - 58 + i, 960 + Math.floor(i / 3), 3, 3, white);
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const raw = Buffer.alloc(H * (1 + W * 4));
for (let yy = 0; yy < H; yy++) {
  raw[yy * (1 + W * 4)] = 0;
  raw.set(px.subarray(yy * W * 4, (yy + 1) * W * 4), yy * (1 + W * 4) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), png);
