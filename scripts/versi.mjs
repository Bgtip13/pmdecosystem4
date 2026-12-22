// Penaik versi otomatis: <generasi>.<build>.<ota>   contoh 4.0.6
//   generasi = 4  → aplikasi PMD Ecosystem generasi ke-4 (diubah manual kalau ganti generasi)
//   build    = 0  → naik 1 tiap build ulang APK, angka OTA kembali ke 0
//   ota      = 6  → naik 1 tiap `eas update`
//
// Pakai (dari folder project):
//   npm run ota -- "isi pesan update"                 → naik OTA, lalu eas update ke channel preview
//   npm run ota -- "pesan" --channel=production       → sama, ke channel lain
//   npm run build:apk                                 → naik build (OTA jadi 0), lalu eas build preview
//   npm run build:apk -- --runtime                    → sekaligus ikut menaikkan runtimeVersion
//   tambahkan --dry untuk hanya menaikkan versi tanpa menjalankan EAS
//
// Versi yang tampil di aplikasi dibaca dari app.json saat update/build dibuat,
// jadi angka di menu Akun otomatis sama dengan yang dicetak skrip ini.
import fs from "node:fs";
import { spawnSync } from "node:child_process";

const FILE = new URL("../app.json", import.meta.url);
const [, , mode, ...args] = process.argv;

if (mode !== "ota" && mode !== "build") {
  console.log('Pakai: node scripts/versi.mjs ota "pesan"  |  node scripts/versi.mjs build');
  process.exit(1);
}

const flags = args.filter((a) => a.startsWith("--"));
const plain = args.filter((a) => !a.startsWith("--"));
const dry = flags.includes("--dry");
const bumpRuntime = flags.includes("--runtime");
const opt = (name, def) => (flags.find((f) => f.startsWith(`--${name}=`)) ?? "").split("=")[1] ?? def;
const passthrough = flags.filter((f) => !["--dry", "--runtime"].includes(f) && !/^--(channel|profile)=/.test(f));

const raw = fs.readFileSync(FILE, "utf8");
const cfg = JSON.parse(raw);
const old = cfg.expo.version;
const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(old);
if (!m) { console.error(`Versi di app.json ("${old}") harus berformat X.Y.Z`); process.exit(1); }
let [gen, build, ota] = [Number(m[1]), Number(m[2]), Number(m[3])];

if (mode === "ota") ota += 1;
else { build += 1; ota = 0; }

const next = `${gen}.${build}.${ota}`;
cfg.expo.version = next;
const oldRuntime = cfg.expo.runtimeVersion;
if (mode === "build" && bumpRuntime) cfg.expo.runtimeVersion = `${gen}.${build}.0`;
const indent = 2;
fs.writeFileSync(FILE, JSON.stringify(cfg, null, indent) + (raw.endsWith("\n") ? "\n" : ""));
console.log(`Versi: ${old} → ${next}` + (cfg.expo.runtimeVersion !== oldRuntime ? `  (runtimeVersion ${oldRuntime} → ${cfg.expo.runtimeVersion})` : ""));

if (dry) process.exit(0);

const run = (cmd) => spawnSync(cmd, { stdio: "inherit", shell: true }).status ?? 1;
let code;
if (mode === "ota") {
  const channel = opt("channel", "preview");
  const msg = (plain.join(" ").trim() || "update").replace(/"/g, "'");
  code = run(`npx eas-cli update --channel ${channel} --message "v${next} - ${msg}" ${passthrough.join(" ")}`);
} else {
  const profile = opt("profile", "preview");
  code = run(`npx eas-cli build --platform android --profile ${profile} ${passthrough.join(" ")}`);
}

if (code !== 0) {
  // Gagal → kembalikan versi supaya nomor tidak loncat
  fs.writeFileSync(FILE, raw);
  console.error(`\nEAS gagal (kode ${code}). Versi dikembalikan ke ${old}.`);
  process.exit(code);
}
