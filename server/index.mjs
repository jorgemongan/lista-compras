// Backend mínimo para la app Lista de compras.
// Recibe el texto que anotó o dictó el usuario y le pide a Claude que lo separe en productos.
// La clave de la API de Anthropic queda acá, nunca dentro de la app.
//
// Uso:  ANTHROPIC_API_KEY=sk-ant-... APP_TOKEN=una-clave-larga node server/index.mjs
// Sin dependencias: necesita Node 20 o superior.

import { createServer } from 'node:http';

const PORT = Number(process.env.PORT || 8787);
const API_KEY = process.env.ANTHROPIC_API_KEY;
const APP_TOKEN = process.env.APP_TOKEN || '';
const MODEL = process.env.CLAUDE_MODEL || 'claude-haiku-5-5';

const CATEGORIAS = [
  'Verdulería', 'Carnicería', 'Lácteos y fiambres', 'Almacén', 'Panadería',
  'Bebidas', 'Limpieza', 'Perfumería', 'Farmacia', 'Otros',
];

const SISTEMA = `Sos el asistente de una lista de compras en Argentina. Del texto del usuario extraé los productos a comprar.
Respondé SOLO con un array JSON, sin texto extra: [{"nombre":"nombre corto con mayúscula inicial","cantidad":"cantidad o vacío","categoria":"rubro"}]
Rubros válidos: ${CATEGORIAS.join(', ')}.
Ignorá frases como "hay que comprar" o "me acordé". Separá productos distintos. Si no hay productos, respondé [].`;

if (!API_KEY) {
  console.error('Falta ANTHROPIC_API_KEY');
  process.exit(1);
}

// Límite simple por IP: 30 pedidos por minuto.
const usos = new Map();
function limitar(ip) {
  const ahora = Date.now();
  const lista = (usos.get(ip) || []).filter((t) => ahora - t < 60_000);
  lista.push(ahora);
  usos.set(ip, lista);
  return lista.length > 30;
}

function responder(res, codigo, cuerpo) {
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(cuerpo));
}

async function leerCuerpo(req, max = 4000) {
  let datos = '';
  for await (const parte of req) {
    datos += parte;
    if (datos.length > max) throw new Error('muy largo');
  }
  return JSON.parse(datos || '{}');
}

function extraerArray(texto) {
  const ini = texto.indexOf('[');
  const fin = texto.lastIndexOf(']');
  if (ini < 0 || fin < ini) return [];
  const arr = JSON.parse(texto.slice(ini, fin + 1));
  return Array.isArray(arr) ? arr : [];
}

async function preguntarAClaude(texto) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 800,
      system: SISTEMA,
      messages: [{ role: 'user', content: texto }],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${await r.text()}`);
  const data = await r.json();
  const salida = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  return extraerArray(salida)
    .filter((x) => x && x.nombre)
    .map((x) => ({
      nombre: String(x.nombre).slice(0, 80),
      cantidad: String(x.cantidad || '').slice(0, 30),
      categoria: CATEGORIAS.includes(x.categoria) ? x.categoria : 'Otros',
    }));
}

createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/salud') return responder(res, 200, { ok: true });
  if (req.method !== 'POST' || req.url !== '/interpretar') return responder(res, 404, { error: 'no existe' });
  if (APP_TOKEN && req.headers['x-app-token'] !== APP_TOKEN) return responder(res, 401, { error: 'no autorizado' });
  if (limitar(req.socket.remoteAddress || '?')) return responder(res, 429, { error: 'demasiados pedidos' });

  try {
    const { texto } = await leerCuerpo(req);
    if (typeof texto !== 'string' || !texto.trim()) return responder(res, 400, { error: 'falta texto' });
    const productos = await preguntarAClaude(texto.slice(0, 1000));
    responder(res, 200, { productos });
  } catch (e) {
    console.error(e);
    // La app, ante un error, usa su separador local.
    responder(res, 502, { error: 'no se pudo interpretar' });
  }
}).listen(PORT, () => console.log(`Backend escuchando en http://0.0.0.0:${PORT}`));
