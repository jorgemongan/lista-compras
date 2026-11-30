import { adivinarCategoria, esCategoria } from './categorias';
import { separarLocal, type Producto } from './separador';

// Dirección del backend que consulta a Claude. Se define en el archivo .env:
//   EXPO_PUBLIC_API_URL=http://192.168.0.10:8787
// Si no está definida o el servidor no responde, se usa el separador local.
const API_URL = process.env.EXPO_PUBLIC_API_URL;
const APP_TOKEN = process.env.EXPO_PUBLIC_APP_TOKEN;

export type Resultado = { productos: Producto[]; origen: 'claude' | 'local' };

export async function interpretar(texto: string): Promise<Resultado> {
  if (!API_URL) return { productos: separarLocal(texto), origen: 'local' };

  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), 8000);
  try {
    const r = await fetch(`${API_URL.replace(/\/$/, '')}/interpretar`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(APP_TOKEN ? { 'X-App-Token': APP_TOKEN } : {}),
      },
      body: JSON.stringify({ texto }),
      signal: control.signal,
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const data: unknown = await r.json();
    const lista = (data as { productos?: unknown })?.productos;
    if (!Array.isArray(lista)) throw new Error('respuesta inválida');
    const productos: Producto[] = lista
      .filter((x): x is Record<string, unknown> => !!x && typeof x === 'object' && !!(x as any).nombre)
      .map((x) => {
        const nombre = String(x.nombre).slice(0, 80);
        return {
          nombre,
          cantidad: String(x.cantidad ?? '').slice(0, 30),
          categoria: esCategoria(x.categoria) ? x.categoria : adivinarCategoria(nombre),
        };
      });
    return { productos, origen: 'claude' };
  } catch {
    return { productos: separarLocal(texto), origen: 'local' };
  } finally {
    clearTimeout(corte);
  }
}
