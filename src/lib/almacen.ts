import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ItemBase } from './lista';
import { desdeVersionAnterior, normalizarEstado, type Estado as EstadoBase, type Lista as ListaBase } from './listas';

export type Item = ItemBase;
export type Lista = ListaBase<Item>;
export type Estado = EstadoBase<Item>;

const CLAVE = 'lista-compras/listas/v2';
// Hasta la v0.3 había una sola lista guardada con esta clave.
const CLAVE_V1 = 'lista-compras/items/v1';

export async function cargar(): Promise<Estado> {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    if (raw) return normalizarEstado<Item>(JSON.parse(raw));
    // Primera vez con varias listas: lo que estaba anotado pasa a la lista "Súper".
    const viejo = await AsyncStorage.getItem(CLAVE_V1);
    const items = viejo ? JSON.parse(viejo) : [];
    return desdeVersionAnterior<Item>(Array.isArray(items) ? items : []);
  } catch {
    return normalizarEstado<Item>(null);
  }
}

export async function guardar(estado: Estado): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(estado));
  } catch {
    // Sin espacio o error del sistema: las listas siguen en memoria.
  }
}

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
