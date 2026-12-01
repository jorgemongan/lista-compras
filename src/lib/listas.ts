import type { ItemBase } from './lista.ts';

/**
 * Una lista de compras. "Súper" es la lista fija de todos los días y no se cierra.
 * Las listas puntuales (ej. "Asado") se cierran al terminar y pasan al historial:
 * quedan solo para consultar, no se reabren ni se reutilizan.
 */
export type Lista<T extends ItemBase = ItemBase> = {
  id: string;
  nombre: string;
  fija: boolean;
  creada: number;
  cerrada?: number;
  items: T[];
};

export type Estado<T extends ItemBase = ItemBase> = {
  listas: Lista<T>[];
  activa: string;
};

export const ID_SUPER = 'super';

export function listaSuper<T extends ItemBase>(items: T[] = [], ahora = Date.now()): Lista<T> {
  return { id: ID_SUPER, nombre: 'Súper', fija: true, creada: ahora, items };
}

/** Estado inicial a partir de lo guardado por versiones anteriores (una sola lista de productos). */
export function desdeVersionAnterior<T extends ItemBase>(items: T[], ahora = Date.now()): Estado<T> {
  return { listas: [listaSuper(items, ahora)], activa: ID_SUPER };
}

/** Repara un estado leído del teléfono: siempre tiene que existir "Súper" y la activa tiene que estar abierta. */
export function normalizarEstado<T extends ItemBase>(e: Partial<Estado<T>> | null | undefined, ahora = Date.now()): Estado<T> {
  const listas = Array.isArray(e?.listas) ? e!.listas.filter((l) => l && typeof l.id === 'string') : [];
  const reparadas = listas.map((l) => ({ ...l, items: Array.isArray(l.items) ? l.items : [] }));
  if (!reparadas.some((l) => l.id === ID_SUPER)) reparadas.unshift(listaSuper<T>([], ahora));
  const activa = reparadas.find((l) => l.id === e?.activa && !l.cerrada)?.id ?? ID_SUPER;
  return { listas: reparadas, activa };
}

export const abiertas = <T extends ItemBase>(listas: Lista<T>[]) => listas.filter((l) => !l.cerrada);

/** Listas cerradas, de la más reciente a la más vieja. */
export const historial = <T extends ItemBase>(listas: Lista<T>[]) =>
  listas.filter((l) => l.cerrada).sort((a, b) => (b.cerrada ?? 0) - (a.cerrada ?? 0));

/** Limpia el nombre que escribió la persona: sin espacios de más y con mayúscula inicial. */
export function limpiarNombre(nombre: string): string {
  const t = nombre.trim().replace(/\s+/g, ' ');
  return t ? t[0].toLocaleUpperCase('es') + t.slice(1) : '';
}

export function crearLista<T extends ItemBase>(e: Estado<T>, id: string, nombre: string, ahora = Date.now()): Estado<T> {
  const n = limpiarNombre(nombre);
  if (!n) return e;
  return { listas: [...e.listas, { id, nombre: n, fija: false, creada: ahora, items: [] }], activa: id };
}

/** Cierra una lista puntual: pasa al historial y la activa vuelve a ser "Súper". */
export function cerrarLista<T extends ItemBase>(e: Estado<T>, id: string, ahora = Date.now()): Estado<T> {
  const l = e.listas.find((x) => x.id === id);
  if (!l || l.fija || l.cerrada) return e;
  return {
    listas: e.listas.map((x) => (x.id === id ? { ...x, cerrada: ahora } : x)),
    activa: e.activa === id ? ID_SUPER : e.activa,
  };
}

/** Saca una lista del historial (solo listas ya cerradas). */
export function eliminarDelHistorial<T extends ItemBase>(e: Estado<T>, id: string): Estado<T> {
  const l = e.listas.find((x) => x.id === id);
  if (!l || !l.cerrada) return e;
  return { ...e, listas: e.listas.filter((x) => x.id !== id) };
}

/** Cambia los productos de una lista abierta. Las cerradas no se tocan. */
export function cambiarItems<T extends ItemBase>(e: Estado<T>, id: string, cambio: (items: T[]) => T[]): Estado<T> {
  return {
    ...e,
    listas: e.listas.map((l) => (l.id === id && !l.cerrada ? { ...l, items: cambio(l.items) } : l)),
  };
}

export function elegir<T extends ItemBase>(e: Estado<T>, id: string): Estado<T> {
  const l = e.listas.find((x) => x.id === id);
  return l && !l.cerrada ? { ...e, activa: id } : e;
}
