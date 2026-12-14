// Generates all DearME brand assets from one vector source.  Run: node scripts/make-icons.mjs
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const glyph = (scale = 1) => `
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M178 134 V378 H252 A122 122 0 0 0 252 134 Z" fill="none" stroke="#F5F3FF" stroke-width="46" stroke-linejoin="round" stroke-linecap="round" transform="translate(6 0)"/>
    <circle cx="262" cy="240" r="30" fill="url(#p)"/>
    <rect x="253" y="252" width="18" height="52" rx="9" fill="url(#p)"/>
  </g>`;
const defs = `<defs>
  <radialGradient id="bg" cx="30%" cy="20%" r="95%"><stop offset="0" stop-color="#2a2140"/><stop offset="0.55" stop-color="#141417"/><stop offset="1" stop-color="#0b0b0d"/></radialGradient>
  <linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C4B5FD"/><stop offset="1" stop-color="#8B5CF6"/></linearGradient></defs>`;
const svg = (rx, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" rx="${rx}" fill="url(#bg)"/>${glyph(scale)}</svg>`;

writeFileSync("public/favicon.svg", svg(112, 1));
const png = (s, rx, scale) => sharp(Buffer.from(svg(rx, scale)), { density: 384 }).resize(s, s).png().toBuffer();
const out = async (name, s, rx, scale) => writeFileSync(`public/${name}`, await png(s, rx, scale));
await out("icon-192.png", 192, 112, 1);
await out("icon-512.png", 512, 112, 1);
await out("icon-maskable-512.png", 512, 0, 0.78);
await out("apple-touch-icon.png", 180, 0, 0.92);

const sizes = [16, 32, 48];
const imgs = await Promise.all(sizes.map((s) => png(s, 112, 1.05)));
const head = Buffer.alloc(6); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(imgs.length, 4);
let offset = 6 + 16 * imgs.length;
const dirs = imgs.map((b, i) => {
  const d = Buffer.alloc(16);
  d.writeUInt8(sizes[i], 0); d.writeUInt8(sizes[i], 1); d.writeUInt16LE(1, 4); d.writeUInt16LE(32, 6);
  d.writeUInt32LE(b.length, 8); d.writeUInt32LE(offset, 12); offset += b.length; return d;
});
writeFileSync("public/favicon.ico", Buffer.concat([head, ...dirs, ...imgs]));
console.log("icons written");
