// Jalankan setiap menambah logo di public/brands:  node scripts/logo-brand.mjs
import fs from "node:fs";
const peta = new Map();
for (const f of fs.readdirSync("public/brands").sort()) {
  if (!/\.(png|jpe?g|webp)$/i.test(f)) continue;
  const k = f.replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!peta.has(k)) peta.set(k, f);
}
fs.writeFileSync("src/lib/logoBrandPeta.ts",
  "// Dibuat otomatis oleh scripts/logo-brand.mjs\nexport const LOGO: Record<string, any> = {\n" +
  [...peta].map(([k, f]) => `  ${JSON.stringify(k)}: require(${JSON.stringify("../../public/brands/" + f)}),`).join("\n") + "\n};\n");
console.log(peta.size, "logo");
