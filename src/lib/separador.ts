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

const NUMERO = /^(\d+(?:[.,]\d+)?|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|media|medio)$/;
const UNIDAD = /^(kg|kilos?|g|gr|gramos|l|lt|litros?|paquetes?|latas?|docenas?|botellas?|cajas?|sachets?|frascos?|potes?|bolsas?|rollos?|unidades?|atados?|planchas?|maples?)$/;
const ARTICULO = /^(el|la|los|las|unos|unas)$/;
const NEXO = /^(de|del|con|sin|para|en|a|al)$/;
// Palabras que completan al producto anterior en vez de empezar uno nuevo
// ("leche descremada", "papel higiénico", "coca cola").
const MODIFICADOR = new RegExp(
  '^(' +
    [
      'rallad[oa]s?', 'lactal', 'higienicos?', 'dental', 'cola', 'minerale?s?', 'liquid[oa]s?', 'descremad[oa]s?',
      'enteras?', 'integrale?s?', 'light', 'diet', 'zero', 'cero', 'molid[oa]s?', 'picad[oa]s?', 'fresc[oa]s?',
      'cremos[oa]s?', 'blanc[oa]s?', 'negr[oa]s?', 'tintos?', 'rubias?', 'roj[oa]s?', 'verdes?', 'grandes?',
      'chic[oa]s?', 'median[oa]s?', 'comun(es)?', 'fin[oa]s?', 'grues[oa]s?', 'naturale?s?', 'congelad[oa]s?',
      'frit[oa]s?', 'saborizad[oa]s?', 'ahumad[oa]s?', 'cocid[oa]s?', 'crud[oa]s?', 'sec[oa]s?', 'chocolatad[oa]s?',
      'bebibles?', 'untables?', 'suelt[oa]s?', 'organic[oa]s?', 'veganos?', 'reducid[oa]s?', 'extra', 'max', 'plus',
      'descartables?', 'humedas?', 'ultra', 'lavable',
    ].join('|') +
    ')$',
);

const sinTildes = (w: string) => w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/**
 * Corta una frase dictada de corrido en productos: "chocolate gaseosas cigarrillos" → 3.
 * Cada palabra empieza un producto nuevo, salvo que complete al anterior
 * (nexos, artículos, cantidades, unidades o modificadores).
 */
function cortarPalabras(frase: string): string[] {
  const palabras = frase.split(/\s+/).filter(Boolean);
  const grupos: string[][] = [];
  let previa = '';
  for (const p of palabras) {
    const w = sinTildes(p);
    const sigue =
      grupos.length > 0 &&
      (NEXO.test(previa) ||
        ARTICULO.test(previa) ||
        NUMERO.test(previa) ||
        UNIDAD.test(previa) ||
        NEXO.test(w) ||
        MODIFICADOR.test(w));
    if (sigue) grupos[grupos.length - 1].push(p);
    else grupos.push([p]);
    previa = w;
  }
  return grupos.map((g) => g.join(' '));
}

/** Separa un texto libre ("leche, 2 kilos de papas y detergente") en productos, sin conexión. */
export function separarLocal(texto: string): Producto[] {
  const t = ` ${texto.replace(/\n/g, ',')} `.replace(MULETILLAS, '$1,');
  const partes = t
    .split(/,|;|\.\s|\s+y\s+|\s+e\s+(?=[a-záéíóú])/i)
    .map((s) => s.trim().replace(/\.$/, ''))
    .filter((s) => s.length > 1)
    .flatMap(cortarPalabras)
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
