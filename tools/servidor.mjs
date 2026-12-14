// Servidor local da Agenda Marketing, sem dependências. Uso: npm start
//
// Serve a página de src/ e guarda tarefas e comunicados em dados/banco.json:
//   GET /api/dados   devolve o banco inteiro
//   PUT /api/dados   grava o banco inteiro. O corpo traz a "versao" lida por último;
//                    se outra pessoa salvou antes, responde 409 com os dados atuais,
//                    para que nenhuma alteração seja sobrescrita sem querer.
//
// Variáveis de ambiente: PORT (padrão 3000), HOST (padrão 127.0.0.1, só este
// computador; use HOST=0.0.0.0 para abrir para a rede interna) e BANCO (outro
// arquivo de banco, útil para testes).
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(root, "src");
const BANCO = process.env.BANCO ? path.resolve(process.env.BANCO) : path.join(root, "dados", "banco.json");
const INICIAL = path.join(SRC, "data", "estado-inicial.json");
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const LIMITE = 2 * 1024 * 1024; // 2 MB por gravação

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml", ".webp": "image/webp", ".ico": "image/x-icon",
};

function lerBanco() {
  if (!fs.existsSync(BANCO)) {
    // Primeira execução: o banco começa com os dados iniciais.
    const ini = JSON.parse(fs.readFileSync(INICIAL, "utf8"));
    gravarBanco({ versao: 1, atualizado: new Date().toISOString(), items: ini.items || [], coms: ini.coms || [], destaque: ini.destaque || null });
    console.log(`Banco criado em ${path.relative(root, BANCO)} a partir de src/data/estado-inicial.json`);
  }
  return JSON.parse(fs.readFileSync(BANCO, "utf8"));
}

function gravarBanco(dados) {
  fs.mkdirSync(path.dirname(BANCO), { recursive: true });
  // Grava num arquivo temporário e troca de uma vez: o banco nunca fica pela metade.
  const tmp = BANCO + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2) + "\n");
  fs.renameSync(tmp, BANCO);
}

const responder = (res, status, corpo) => {
  res.writeHead(status, { "Content-Type": MIME[".json"], "Cache-Control": "no-store" });
  res.end(JSON.stringify(corpo));
};

function lerCorpo(req) {
  return new Promise((ok, falha) => {
    let tam = 0; const partes = [];
    req.on("data", p => {
      tam += p.length;
      if (tam > LIMITE) { falha(Object.assign(new Error("Dados maiores que o limite de 2 MB."), { status: 413 })); req.destroy(); }
      else partes.push(p);
    });
    req.on("end", () => ok(Buffer.concat(partes).toString("utf8")));
    req.on("error", falha);
  });
}

async function api(req, res) {
  if (req.method === "GET") return responder(res, 200, lerBanco());
  if (req.method !== "PUT") return responder(res, 405, { erro: "Método não permitido." });
  let novo;
  try { novo = JSON.parse(await lerCorpo(req)); }
  catch (e) { return responder(res, e.status || 400, { erro: e.status ? e.message : "JSON inválido." }); }
  if (!novo || !Array.isArray(novo.items) || !Array.isArray(novo.coms))
    return responder(res, 400, { erro: "Formato inválido: são esperadas as listas items e coms." });
  const atual = lerBanco();
  if (novo.versao !== atual.versao) return responder(res, 409, atual);
  const salvo = { versao: atual.versao + 1, atualizado: new Date().toISOString(), items: novo.items, coms: novo.coms, destaque: novo.destaque ?? null };
  gravarBanco(salvo);
  responder(res, 200, { versao: salvo.versao, atualizado: salvo.atualizado });
}

function estatico(req, res) {
  let rel;
  try { rel = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { rel = "/"; }
  if (rel.endsWith("/")) rel += "index.html";
  const arq = path.join(SRC, rel);
  if (!arq.startsWith(SRC + path.sep) || !fs.existsSync(arq) || !fs.statSync(arq).isFile()) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Não encontrado");
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(arq).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-cache" });
  fs.createReadStream(arq).pipe(res);
}

http.createServer(async (req, res) => {
  try {
    if (new URL(req.url, "http://x").pathname === "/api/dados") await api(req, res);
    else estatico(req, res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) responder(res, 500, { erro: "Erro ao acessar o banco de dados." });
  }
}).listen(PORT, HOST, () => {
  lerBanco();
  console.log(`Agenda Marketing: http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
  console.log(`Dados gravados em ${path.relative(root, BANCO)}. Para parar, use Ctrl+C.`);
});
