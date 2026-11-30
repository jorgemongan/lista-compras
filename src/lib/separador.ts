import { adivinarCategoria, type Categoria } from './categorias.ts';

export type Producto = { nombre: string; cantidad: string; categoria: Categoria };

const NUMEROS: Record<string, string> = {
  un: '1', una: '1', uno: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', media: '½', medio: '½',
};

const MULETILLAS =
  /(^|\s)(hay que comprar|tengo que comprar|hay que traer|comprar|falta|faltan|necesito|acordarme de|anota|anotá|agregá|agrega|sumá|suma|me acordé que falta|me acorde que falta)(?=\s|$)/gi;

const CANTIDAD = new RegExp(
  '^(\\d+(?:[.,]\\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|media|medio)\\s+' +
    '((?:kg|kilos?|g|gr|gramos|l|lt|litros?|paquetes?|latas?|docenas?|botellas?|cajas?|sachets?|frascos?|potes?|bolsas?|rollos?|unidades?)(?=\\s|$))?' +
    '\\s*(?:de\\s+)?(.+)$',
  'i',
);

/** Separa un texto libre ("leche, 2 kilos de papas y detergente") en productos, sin conexión. */
export function separarLocal(texto: string): Producto[] {
  const t = ` ${texto.replace(/\n/g, ',')} `.replace(MULETILLAS, '$1,');
  const partes = t
    .split(/,|;|\.\s|\s+y\s+|\s+e\s+(?=[a-záéíóú])/i)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter((s) => s.length > 1);

  return partes.map((p) => {
    const m = p.match(CANTIDAD);
    let cantidad = '';
    let nombre = p;
    if (m && m[3]) {
      cantidad = `${NUMEROS[m[1].toLowerCase()] ?? m[1]}${m[2] ? ' ' + m[2] : ''}`.trim();
      nombre = m[3];
    }
    nombre = nombre.replace(/^(el|la|los|las|unos|unas)\s+/i, '').trim();
    nombre = nombre.charAt(0).toUpperCase() + nombre.slice(1);
    return { nombre, cantidad, categoria: adivinarCategoria(nombre) };
  });
}
