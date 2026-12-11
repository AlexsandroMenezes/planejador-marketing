// Remonta o planejador em um único HTML autocontido (dist/planejador-marketing.html).
// O app se salva reconstruindo o próprio documento, por isso a versão publicada
// precisa ter CSS, JS, logo e dados embutidos. Uso: npm run build
//
// O src/index.html referencia os arquivos normalmente, para abrir direto no navegador:
//   <link rel="stylesheet" id="css" href="...">            -> <style id="css">
//   <img ... src="assets/...">                              -> imagem em base64
//   <script type="application/json" id="state" data-src>   -> dados embutidos
//   <script data-dev>...</script>                           -> removido
//   <script id="main" src="...">                            -> <script id="main">
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = (p) => path.join(root, "src", p);
const read = (p) => {
  const file = src(p);
  if (!fs.existsSync(file)) throw new Error(`Arquivo não encontrado: src/${p}`);
  return fs.readFileSync(file);
};
const MIME = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".webp": "image/webp" };

const rules = [
  ["CSS", /<link rel="stylesheet" id="css" href="([^"]+)">/g,
    (_, p) => `<style id="css">\n${read(p)}</style>`],
  ["imagens", /src="(assets\/[^"]+)"/g,
    (_, p) => `src="data:${MIME[path.extname(p).toLowerCase()] ?? "application/octet-stream"};base64,${read(p).toString("base64")}"`],
  ["dados", /<script type="application\/json" id="state" data-src="([^"]+)"><\/script>/g,
    (_, p) => `<script type="application/json" id="state">${read(p)}</script>`],
  ["bloco de pré-visualização", /<script data-dev>[\s\S]*?<\/script>\n/g, () => ""],
  ["script principal", /<script id="main" src="([^"]+)"><\/script>/g,
    (_, p) => `<script id="main">\n${read(p)}</script>`],
];

let html = read("index.html").toString("utf8");
for (const [name, re, fn] of rules) {
  if (!re.test(html)) throw new Error(`Referência de ${name} não encontrada em src/index.html`);
  re.lastIndex = 0;
  html = html.replace(re, fn);
}

const out = path.join(root, "dist", "planejador-marketing.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`Gerado: dist/planejador-marketing.html (${(html.length / 1024).toFixed(1)} KB)`);
