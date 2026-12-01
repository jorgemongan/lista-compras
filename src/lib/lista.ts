import { CATEGORIAS, normalizar, type Categoria } from './categorias.ts';
import type { Producto } from './separador.ts';

export type ItemBase = {
  id: string;
  nombre: string;
  cantidad: string;
  categoria: Categoria;
  comprado: boolean;
  creado: number;
};

/**
 * Suma productos nuevos a la lista. Si un producto ya está pendiente, no lo duplica:
 * solo actualiza la cantidad si vino una distinta. Devuelve la lista nueva y los ids tocados.
 */
export function agregarProductos<T extends ItemBase>(
  items: T[],
  productos: Producto[],
  crear: (p: Producto, creado: number) => T,
  ahora = Date.now(),
): { items: T[]; tocados: string[] } {
  const lista = items.map((i) => ({ ...i }));
  const tocados: string[] = [];
  productos.forEach((p, k) => {
    const dup = lista.find((i) => !i.comprado && normalizar(i.nombre) === normalizar(p.nombre));
    if (dup) {
      if (p.cantidad && p.cantidad !== dup.cantidad) dup.cantidad = p.cantidad;
      tocados.push(dup.id);
      return;
    }
    const it = crear(p, ahora + k);
    lista.push(it);
    tocados.push(it.id);
  });
  return { items: lista, tocados };
}

/** Agrupa por rubro: pendientes primero, luego alfabético. */
export function agruparPorRubro<T extends ItemBase>(items: T[]) {
  return CATEGORIAS.map((categoria) => ({
    categoria,
    data: items
      .filter((i) => i.categoria === categoria)
      .sort((a, b) => Number(a.comprado) - Number(b.comprado) || a.nombre.localeCompare(b.nombre, 'es')),
  })).filter((g) => g.data.length > 0);
}

/** Texto con formato de WhatsApp (negritas con asteriscos) de lo que falta comprar. */
export function textoParaCompartir(items: ItemBase[], titulo = 'Lista de compras'): string {
  const bloques = CATEGORIAS.map((c) => {
    const l = items.filter((i) => i.categoria === c && !i.comprado);
    if (!l.length) return '';
    return `*${c}*\n` + l.map((i) => `- ${i.nombre}${i.cantidad ? ` (${i.cantidad})` : ''}`).join('\n');
  }).filter(Boolean);
  return bloques.length ? `🛒 ${titulo}\n\n${bloques.join('\n\n')}` : 'La lista está vacía.';
}
