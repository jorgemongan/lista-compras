// Rubros del súper, en el orden en que se recorren las góndolas.
export const CATEGORIAS = [
  'Verdulería',
  'Carnicería',
  'Lácteos y fiambres',
  'Almacén',
  'Panadería',
  'Bebidas',
  'Limpieza',
  'Perfumería',
  'Farmacia',
  'Otros',
] as const;

export type Categoria = (typeof CATEGORIAS)[number];

const PALABRAS: Record<Exclude<Categoria, 'Otros'>, string> = {
  Verdulería:
    'papa tomate cebolla lechuga zanahoria fruta manzana banana naranja limón palta ajo zapallo verdura morrón acelga espinaca batata pera uva frutilla pepino choclo',
  Carnicería: 'carne pollo milanesa picada asado bife cerdo chorizo pescado merluza nalga vacío',
  'Lácteos y fiambres':
    'leche yogur yogurt queso manteca crema jamón salame fiambre huevo huevos ricota dulce de leche',
  Almacén:
    'arroz fideo fideos harina azúcar sal aceite yerba café té galletita galletitas atún lata salsa puré mayonesa ketchup mostaza legumbre lenteja garbanzo cacao mermelada vinagre caldo polenta avena cereal',
  Panadería: 'pan facturas medialuna medialunas tostada prepizza tapas',
  Bebidas: 'agua gaseosa coca vino cerveza jugo soda fernet',
  Limpieza:
    'detergente lavandina jabón en polvo suavizante esponja rollo cocina servilleta trapo bolsa bolsas residuo limpiador lustramuebles',
  Perfumería:
    'shampoo champú acondicionador jabón pasta dental cepillo papel higiénico desodorante toallitas algodón crema de enjuague',
  Farmacia: 'ibuprofeno paracetamol remedio curitas alcohol aspirina vitamina',
};

export const normalizar = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const INDICE: { cat: Categoria; clave: string }[] = Object.entries(PALABRAS).flatMap(([cat, txt]) =>
  txt
    .split(' ')
    .map((w) => normalizar(w))
    .filter((w) => w.length > 2)
    .map((clave) => ({ cat: cat as Categoria, clave })),
);

/** Adivina el rubro buscando la palabra clave más larga contenida en el nombre. */
export function adivinarCategoria(nombre: string): Categoria {
  const n = ` ${normalizar(nombre)} `;
  let mejor: Categoria = 'Otros';
  let largo = 0;
  for (const { cat, clave } of INDICE) {
    if (clave.length > largo && n.includes(clave)) {
      mejor = cat;
      largo = clave.length;
    }
  }
  return mejor;
}

export const esCategoria = (c: unknown): c is Categoria =>
  typeof c === 'string' && (CATEGORIAS as readonly string[]).includes(c);
