// Remonta o planejador em um único HTML autocontido (dist/planejador-marketing.html).
// O app se salva reconstruindo o próprio documento, por isso a versão publicada
// precisa ter CSS, JS, logo e dados embutidos. Uso: npm run build
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => path.join(root, "src", p);

const html = fs
  .readFileSync(src("index.html"), "utf8")
  .replace(/\/\*@inline-base64 ([^*]+)\*\//g, (_, p) =>
    "data:image/png;base64," + fs.readFileSync(src(p.trim())).toString("base64"))
  .replace(/\/\*@inline ([^*]+)\*\//g, (_, p) => fs.readFileSync(src(p.trim()), "utf8"));

const out = path.join(root, "dist", "planejador-marketing.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`Gerado: dist/planejador-marketing.html (${(html.length / 1024).toFixed(1)} KB)`);
