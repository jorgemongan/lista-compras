import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ItemBase } from './lista';

export type Item = ItemBase;

const CLAVE = 'lista-compras/items/v1';

export async function cargar(): Promise<Item[]> {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    const data = raw ? JSON.parse(raw) : [];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function guardar(items: Item[]): Promise<void> {
  try {
    await AsyncStorage.setItem(CLAVE, JSON.stringify(items));
  } catch {
    // Sin espacio o error del sistema: la lista sigue en memoria.
  }
}

export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
