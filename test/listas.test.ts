import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ID_SUPER,
  abiertas,
  cambiarItems,
  cerrarLista,
  crearLista,
  desdeVersionAnterior,
  elegir,
  eliminarDelHistorial,
  historial,
  normalizarEstado,
} from '../src/lib/listas.ts';
import { textoParaCompartir, type ItemBase } from '../src/lib/lista.ts';

const item = (id: string, nombre: string, comprado = false): ItemBase => ({
  id,
  nombre,
  cantidad: '',
  categoria: 'Carnicería' as ItemBase['categoria'],
  comprado,
  creado: 0,
});

test('lo anotado en versiones anteriores pasa a la lista Súper', () => {
  const e = desdeVersionAnterior([item('a', 'Leche')], 1);
  assert.equal(e.activa, ID_SUPER);
  assert.equal(e.listas.length, 1);
  assert.equal(e.listas[0].nombre, 'Súper');
  assert.equal(e.listas[0].fija, true);
  assert.deepEqual(e.listas[0].items.map((i) => i.nombre), ['Leche']);
});

test('crear una lista puntual la deja elegida', () => {
  const e = crearLista(desdeVersionAnterior([], 1), 'asado', '  asado   del sábado ', 2);
  assert.equal(e.activa, 'asado');
  assert.equal(e.listas[1].nombre, 'Asado del sábado');
  assert.equal(e.listas[1].fija, false);
  assert.equal(crearLista(e, 'x', '   '), e, 'sin nombre no crea nada');
});

test('los productos van a la lista indicada', () => {
  let e = crearLista(desdeVersionAnterior([item('a', 'Leche')], 1), 'asado', 'Asado', 2);
  e = cambiarItems(e, 'asado', (l) => [...l, item('b', 'Vacío')]);
  assert.deepEqual(e.listas.find((l) => l.id === ID_SUPER)!.items.map((i) => i.nombre), ['Leche']);
  assert.deepEqual(e.listas.find((l) => l.id === 'asado')!.items.map((i) => i.nombre), ['Vacío']);
});

test('terminar una lista la pasa al historial y no se puede modificar ni elegir', () => {
  let e = crearLista(desdeVersionAnterior([], 1), 'asado', 'Asado', 2);
  e = cambiarItems(e, 'asado', () => [item('b', 'Vacío', true), item('c', 'Carbón')]);
  e = cerrarLista(e, 'asado', 3);
  assert.equal(e.activa, ID_SUPER);
  assert.deepEqual(abiertas(e.listas).map((l) => l.id), [ID_SUPER]);
  assert.deepEqual(historial(e.listas).map((l) => [l.id, l.cerrada]), [['asado', 3]]);
  // Se guarda lo comprado y lo que faltó.
  assert.deepEqual(historial(e.listas)[0].items.map((i) => [i.nombre, i.comprado]), [['Vacío', true], ['Carbón', false]]);
  assert.equal(cambiarItems(e, 'asado', () => []).listas[1].items.length, 2);
  assert.equal(elegir(e, 'asado').activa, ID_SUPER);
});

test('la lista Súper no se termina', () => {
  const e = desdeVersionAnterior([item('a', 'Leche')], 1);
  assert.equal(cerrarLista(e, ID_SUPER), e);
});

test('el historial se ordena de la más reciente a la más vieja y se puede limpiar', () => {
  let e = desdeVersionAnterior([], 1);
  e = cerrarLista(crearLista(e, 'a', 'Asado', 2), 'a', 10);
  e = cerrarLista(crearLista(e, 'b', 'Cumple', 3), 'b', 20);
  assert.deepEqual(historial(e.listas).map((l) => l.nombre), ['Cumple', 'Asado']);
  e = eliminarDelHistorial(e, 'a');
  assert.deepEqual(historial(e.listas).map((l) => l.nombre), ['Cumple']);
  assert.equal(eliminarDelHistorial(e, ID_SUPER), e, 'una lista abierta no se elimina desde el historial');
});

test('un estado guardado roto se repara', () => {
  const e = normalizarEstado(null, 1);
  assert.deepEqual(e.listas.map((l) => l.id), [ID_SUPER]);
  const sinSuper = normalizarEstado({ listas: [{ id: 'x', nombre: 'X', fija: false, creada: 1, cerrada: 2, items: [] }], activa: 'x' }, 1);
  assert.equal(sinSuper.activa, ID_SUPER, 'una lista cerrada no puede quedar elegida');
  assert.equal(sinSuper.listas[0].id, ID_SUPER);
});

test('el texto para WhatsApp lleva el nombre de la lista', () => {
  const t = textoParaCompartir([item('b', 'Vacío')], 'Lista de compras: Asado');
  assert.ok(t.startsWith('🛒 Lista de compras: Asado'));
});
