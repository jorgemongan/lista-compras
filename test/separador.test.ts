import { test } from 'node:test';
import assert from 'node:assert/strict';
import { separarLocal } from '../src/lib/separador.ts';
import { agregarProductos, agruparPorRubro, textoParaCompartir, type ItemBase } from '../src/lib/lista.ts';

test('separa productos con cantidades y rubros', () => {
  const r = separarLocal('hay que comprar leche, 2 kilos de papas y detergente');
  assert.deepEqual(r, [
    { nombre: 'Leche', cantidad: '', categoria: 'Lácteos y fiambres' },
    { nombre: 'Papas', cantidad: '2 kilos', categoria: 'Verdulería' },
    { nombre: 'Detergente', cantidad: '', categoria: 'Limpieza' },
  ]);
});

test('números en palabras y artículos', () => {
  const r = separarLocal('una docena de huevos, los fideos y tres latas de atún');
  assert.deepEqual(r.map((p) => [p.nombre, p.cantidad, p.categoria]), [
    ['Huevos', '1 docena', 'Lácteos y fiambres'],
    ['Fideos', '', 'Almacén'],
    ['Atún', '3 latas', 'Almacén'],
  ]);
});

test('dictado sin comas', () => {
  const r = separarLocal('pan y yerba y papel higiénico');
  assert.deepEqual(r.map((p) => p.categoria), ['Panadería', 'Almacén', 'Perfumería']);
});

test('no duplica pendientes y actualiza cantidad', () => {
  let n = 0;
  const crear = (p: any, creado: number): ItemBase => ({ id: `i${n++}`, ...p, comprado: false, creado });
  const a = agregarProductos([], separarLocal('leche y pan'), crear, 1);
  const b = agregarProductos(a.items, separarLocal('2 litros de leche'), crear, 2);
  assert.equal(b.items.length, 2);
  assert.equal(b.items.find((i) => i.nombre === 'Leche')!.cantidad, '2 litros');
  assert.equal(agruparPorRubro(b.items)[0].categoria, 'Lácteos y fiambres');
  assert.match(textoParaCompartir(b.items), /\*Panadería\*\n- Pan/);
});

const nombres = (t: string) => separarLocal(t).map((p) => (p.cantidad ? `${p.nombre} (${p.cantidad})` : p.nombre));

test('separa palabras dictadas de corrido', () => {
  assert.deepEqual(nombres('chocolate gaseosas cigarrillos'), ['Chocolate', 'Gaseosas', 'Cigarrillos']);
  assert.deepEqual(nombres('leche descremada pan lactal papel higiénico'), ['Leche descremada', 'Pan lactal', 'Papel higiénico']);
  assert.deepEqual(nombres('dulce de leche queso rallado coca cola'), ['Dulce de leche', 'Queso rallado', 'Coca cola']);
  assert.deepEqual(nombres('leche dos kilos de papas tomate'), ['Leche', 'Papas (2 kilos)', 'Tomate']);
  assert.deepEqual(nombres('agua con gas jabón en polvo la yerba'), ['Agua con gas', 'Jabón en polvo', 'Yerba']);
  assert.deepEqual(nombres('tres latas de atún arroz'), ['Atún (3 latas)', 'Arroz']);
});
