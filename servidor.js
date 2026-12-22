// Servidor só para desenvolver no computador: entrega os arquivos desta pasta.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const RAIZ = import.meta.dirname, PORTA = process.env.PORT || 5180;
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
http.createServer(async (req, res) => {
  const rota = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const arquivo = path.join(RAIZ, rota === '/' ? 'index.html' : rota);
  if (!arquivo.startsWith(RAIZ + path.sep)) { res.writeHead(403).end(); return; }
  try { const corpo = await readFile(arquivo); res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(corpo); }
  catch { res.writeHead(404).end('não encontrado'); }
}).listen(PORTA, '127.0.0.1', () => console.log(`http://localhost:${PORTA}`));
