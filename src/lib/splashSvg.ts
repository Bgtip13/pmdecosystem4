// Semua gambar splash dibuat dari kode (SVG). Kanvas desain 360 x 640.
const M = "#DC241F", ABU = "#9AA8BA";
const svg = (isi: string, vb = "0 0 360 640") => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">${isi}</svg>`;

/** Tapak kucing bercakar, titik pusat (180,300). */
export const TAPAK = svg(
  `<g fill="${M}">` +
  `<path d="M180 303 C196 303 201 318 212 327 C224 337 219 354 204 354 C195 354 188 350 180 350 C172 350 165 354 156 354 C141 354 136 337 148 327 C159 318 164 303 180 303 Z"/>` +
  [[145, 303, -28], [165, 276, -9], [195, 276, 9], [215, 303, 28]].map(([x, y, r]) =>
    `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="10.5" ry="16"/><path d="M-4 -18 Q-2 -30 3 -34 Q3 -24 5 -18 Z"/></g>`).join("") +
  `</g>`);

export const CAHAYA = svg(`<defs><radialGradient id="g"><stop offset="0" stop-color="${M}" stop-opacity="0.28"/><stop offset="1" stop-color="${M}" stop-opacity="0"/></radialGradient></defs><circle cx="180" cy="300" r="105" fill="url(#g)"/>`);

/** Satu riak: lingkaran tipis dengan busur yang tidak penuh supaya terlihat berputar. */
export const riak = (r: number, putus: number) => svg(
  `<g fill="none" stroke="${M}" transform="rotate(${putus} 180 300)">` +
  `<circle cx="180" cy="300" r="${r}" stroke-opacity="0.10" stroke-width="7"/>` +
  `<circle cx="180" cy="300" r="${r}" stroke-opacity="0.30" stroke-width="1.6" stroke-dasharray="${r * 3.4} ${r * 0.9}"/>` +
  `<circle cx="180" cy="300" r="${r - 6}" stroke-opacity="0.16" stroke-width="0.8" stroke-dasharray="${r * 1.7} ${r * 0.6}"/></g>`);

const petir = (jalur: string[]) => svg(jalur.map((d) =>
  `<path d="${d}" fill="none" stroke="${M}" stroke-width="5" stroke-opacity="0.3" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="${M}" stroke-width="2.2" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="0.7" stroke-linejoin="round"/>`).join(""));
export const PETIR = [
  petir(["M128 286 L150 281 L146 297 L170 306 L165 322 L188 318 L204 334 L236 322", "M214 262 L226 280 L218 292 L240 306 L234 322"]),
  petir(["M132 344 L150 330 L141 318 L160 300 L148 286 L168 272 L190 280", "M190 366 L208 350 L204 336 L232 340 L238 316 L250 308"]),
  petir(["M120 312 L142 304 L150 324 L172 332 L170 352 L196 344 L220 358", "M168 258 L188 272 L204 262 L222 282 L246 278"]),
];

export const PERCIKAN = svg(Array.from({ length: 34 }, (_, i) => {
  const a = i * 2.39996, r = 86 + ((i * 37) % 62), x = 180 + Math.cos(a) * r, y = 300 + Math.sin(a) * r;
  return `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x + Math.cos(a) * (3 + (i % 4) * 2)).toFixed(1)}" y2="${(y + Math.sin(a) * (3 + (i % 4) * 2)).toFixed(1)}" stroke="${M}" stroke-width="1.6" stroke-linecap="round" stroke-opacity="${0.35 + (i % 3) * 0.2}"/>`;
}).join(""));

/** Peta dunia titik-titik (tiap benua = beberapa elips). */
const DARAT = [[78,176,30,13],[96,192,14,10],[112,212,11,18],[150,164,13,8],[182,176,18,9],[188,202,17,22],[228,172,42,17],[252,196,20,10],[282,218,18,9],[131,160,10,6]];
let titik = "";
for (let y = 152; y <= 238; y += 3.6) for (let x = 46; x <= 314; x += 3.6)
  if (DARAT.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)) titik += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1"/>`;
const SIMPUL = [[22,262],[48,232],[36,318],[58,384],[300,212],[340,252],[326,330],[302,392]];
export const PETA = svg(
  `<g fill="${ABU}" fill-opacity="0.32">${titik}</g>` +
  `<g stroke="${ABU}" stroke-opacity="0.35" stroke-width="0.7" fill="none"><path d="M22 262 L48 232 L92 210 M22 262 L36 318 L58 384 L96 400 M300 212 L340 252 L326 330 L302 392 L268 402 M48 232 L36 318 M268 190 L300 212"/></g>` +
  `<g fill="${ABU}" fill-opacity="0.6">${SIMPUL.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join("")}</g>`);

const g = (isi: string) => svg(`<g fill="none" stroke="${ABU}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${isi}</g>`);
const teks = (x: number, y: number, t: string, warna = ABU, s = 8) => `<text x="${x}" y="${y}" font-family="sans-serif" font-size="${s}" font-weight="bold" text-anchor="middle" fill="${warna}" stroke="none">${t}</text>`;
export const IKON = [
  // grafik naik
  g(`<g fill="${ABU}" stroke="none"><rect x="50" y="262" width="6" height="10"/><rect x="59" y="255" width="6" height="17"/><rect x="68" y="248" width="6" height="24"/><rect x="77" y="241" width="6" height="31"/></g><path d="M50 251 Q70 244 84 229 M76 229 L85 228 L84 237"/>`),
  // megafon
  g(`<path fill="${ABU}" d="M48 310 L58 310 L74 301 L74 329 L58 320 L48 320 Z M54 321 L58 334 L64 334 L61 321"/><path d="M79 307 L85 303 M80 315 L87 315 M79 323 L85 327"/>`),
  // awan CRM
  g(`<path fill="${ABU}" d="M83 367 C73 367 73 353 83 353 C84 343 100 342 103 350 C115 348 118 367 106 367 Z"/>${teks(95, 363, "CRM", "#fff")}`),
  // orang CRM
  g(`<circle cx="298" cy="248" r="22" stroke-opacity="0.6"/><g fill="${ABU}" stroke="none"><circle cx="298" cy="236" r="4.5"/><circle cx="288" cy="240" r="3.5"/><circle cx="308" cy="240" r="3.5"/><path d="M290 253 Q298 238 306 253 Z M281 252 Q287 241 292 250 Z M304 250 Q309 241 315 252 Z"/></g>${teks(298, 263, "CRM")}`),
  // tagihan Rp + jam
  g(`<path d="M280 300 L302 300 L308 306 L308 336 L280 336 Z M286 309 L301 309 M286 316 L298 316 M286 323 L292 323"/><circle cx="305" cy="322" r="8" fill="${ABU}" stroke="none"/>${teks(305, 325, "Rp", "#fff", 7)}<circle cx="304" cy="340" r="7" fill="#fff"/><path d="M304 336 L304 340 L307 342"/>`),
  // kalender
  g(`<rect x="294" y="362" width="24" height="22" rx="2"/><path d="M294 369 L318 369 M300 358 L300 364 M312 358 L312 364"/><path stroke-width="3" d="M300 374 h0.1 M306 374 h0.1 M312 374 h0.1 M300 379 h0.1 M306 379 h0.1 M312 379 h0.1"/>`),
];

/** Garis lengkung merah di bawah tulisan. */
export const SAPUAN = svg(`<path d="M82 422 C130 409 215 405 292 412 C216 411 140 414 82 422 Z" fill="${M}" stroke="${M}" stroke-width="0.8"/>`);
