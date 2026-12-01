import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';

import { Fila } from './src/components/Fila';
import { Historial, NuevaLista, SelectorListas } from './src/components/Listas';
import { cargar, guardar, nuevoId, type Estado, type Item, type Lista } from './src/lib/almacen';
import { adivinarCategoria } from './src/lib/categorias';
import { hayDictado, useDictado } from './src/lib/dictado';
import { interpretar } from './src/lib/interpretar';
import { agregarProductos, agruparPorRubro, textoParaCompartir } from './src/lib/lista';
import {
  ID_SUPER,
  abiertas,
  cambiarItems,
  cerrarLista,
  crearLista,
  elegir,
  eliminarDelHistorial,
  historial,
} from './src/lib/listas';
import { claro, oscuro, type Tema } from './src/tema';

type Vista = 'anotar' | 'super' | 'historial';
type Aviso = { texto: string; deshacer?: () => void } | null;

export default function App() {
  return (
    <SafeAreaProvider>
      <Pantalla />
    </SafeAreaProvider>
  );
}

function Pantalla() {
  const esquema = useColorScheme();
  const tema = esquema === 'dark' ? oscuro : claro;
  const s = useMemo(() => estilos(tema), [tema]);

  const [estadoListas, setEstadoListas] = useState<Estado>({ listas: [], activa: ID_SUPER });
  const [cargado, setCargado] = useState(false);
  const [creando, setCreando] = useState(false);
  const [vista, setVista] = useState<Vista>('anotar');
  const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [estado, setEstado] = useState('');
  const [recientes, setRecientes] = useState<Set<string>>(new Set());
  const [aviso, setAviso] = useState<Aviso>(null);
  const timerAviso = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cargar al abrir y guardar en cada cambio.
  useEffect(() => {
    cargar().then((e) => {
      setEstadoListas(e);
      setCargado(true);
    });
  }, []);
  useEffect(() => {
    if (cargado) guardar(estadoListas);
  }, [estadoListas, cargado]);

  const listasAbiertas = abiertas(estadoListas.listas);
  const listasCerradas = historial(estadoListas.listas);
  const activa: Lista | undefined = listasAbiertas.find((l) => l.id === estadoListas.activa);
  const idActiva = activa?.id ?? ID_SUPER;
  const items: Item[] = activa?.items ?? [];
  const nombreActiva = activa?.nombre ?? 'Súper';

  // Último estado, para que lo dictado (que termina más tarde) no trabaje con una copia vieja.
  const ref = useRef(estadoListas);
  ref.current = estadoListas;

  /** Cambia los productos de una lista. Se indica cuál, para que Deshacer actúe sobre la lista correcta. */
  function enLista(id: string, cambio: (l: Item[]) => Item[]) {
    setEstadoListas((e) => cambiarItems(e, id, cambio));
  }
  const setItems = (cambio: (l: Item[]) => Item[]) => enLista(idActiva, cambio);

  const ultimos = [...items].sort((a, b) => b.creado - a.creado).slice(0, 8);
  const grupos = agruparPorRubro(items);

  function avisar(texto: string, deshacer?: () => void) {
    if (timerAviso.current) clearTimeout(timerAviso.current);
    setAviso({ texto, deshacer });
    timerAviso.current = setTimeout(() => setAviso(null), 5000);
  }

  const dictado = useDictado((t) => anotar(t));
  const escuchando = dictado.estado === 'escuchando';

  async function anotar(dicho?: string) {
    const t = (dicho ?? texto).trim();
    if (!t || ocupado) return;
    // Lo anotado va a la lista que estaba elegida al empezar, aunque se cambie mientras se ordena.
    const destino = idActiva;
    setOcupado(true);
    setEstado('Ordenando…');
    const { productos } = await interpretar(t);
    const actuales = ref.current.listas.find((l) => l.id === destino && !l.cerrada)?.items ?? [];
    const r = agregarProductos(actuales, productos, (p, creado) => ({
      id: nuevoId(),
      nombre: p.nombre,
      cantidad: p.cantidad,
      categoria: p.categoria,
      comprado: false,
      creado,
    }));
    enLista(destino, () => r.items);
    setRecientes(new Set(r.tocados));
    setTexto('');
    setOcupado(false);
    setEstado(
      productos.length
        ? `Anotado: ${productos.map((p) => p.nombre).join(', ')}.`
        : 'No encontré productos en lo que escribiste.',
    );
    if (productos.length) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }

  function tildar(id: string) {
    Haptics.selectionAsync().catch(() => {});
    setItems((l) => l.map((i) => (i.id === id ? { ...i, comprado: !i.comprado } : i)));
  }

  function quitar(item: Item) {
    const id = idActiva;
    enLista(id, (l) => l.filter((i) => i.id !== item.id));
    avisar(`Quitaste ${item.nombre}`, () => enLista(id, (l) => [...l, item]));
  }

  function editar(id: string, nombre: string, cantidad: string) {
    setItems((l) =>
      l.map((i) => (i.id === id ? { ...i, nombre, cantidad, categoria: adivinarCategoria(nombre) === 'Otros' ? i.categoria : adivinarCategoria(nombre) } : i)),
    );
  }

  function borrarComprados() {
    const idos = items.filter((i) => i.comprado);
    if (!idos.length) return;
    const id = idActiva;
    enLista(id, (l) => l.filter((i) => !i.comprado));
    avisar(`Borraste ${idos.length} comprado${idos.length > 1 ? 's' : ''}`, () => enLista(id, (l) => [...l, ...idos]));
  }

  const tituloCompartir = activa?.fija ? 'Lista de compras' : `Lista de compras: ${nombreActiva}`;

  async function compartir() {
    try {
      await Share.share({ message: textoParaCompartir(items, tituloCompartir) });
    } catch {
      avisar('No se pudo abrir el menú para compartir');
    }
  }

  async function copiar() {
    await Clipboard.setStringAsync(textoParaCompartir(items, tituloCompartir));
    avisar('Lista copiada, lista para pegar en WhatsApp');
  }

  function cambiarLista(id: string) {
    if (id === idActiva) return;
    Haptics.selectionAsync().catch(() => {});
    setEstadoListas((e) => elegir(e, id));
    setRecientes(new Set());
    setEstado('');
  }

  function nuevaLista(nombre: string) {
    setCreando(false);
    setEstadoListas((e) => crearLista(e, nuevoId(), nombre));
    setRecientes(new Set());
    setEstado('');
    setVista('anotar');
  }

  function terminarLista() {
    if (!activa || activa.fija) return;
    const { id, nombre } = activa;
    const faltan = activa.items.filter((i) => !i.comprado).length;
    Alert.alert(
      `Terminar "${nombre}"`,
      (faltan ? `Quedan ${faltan} sin tildar; se guardan como "no se compró". ` : '') +
        'La lista pasa al historial y ya no se puede modificar.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Terminar',
          onPress: () => {
            setEstadoListas((e) => cerrarLista(e, id));
            setRecientes(new Set());
            setVista('anotar');
            // Deshacer solo sirve para un toque sin querer: la lista vuelve tal cual estaba.
            avisar(`"${nombre}" pasó al historial`, () =>
              setEstadoListas((e) => ({
                listas: e.listas.map((l) => (l.id === id ? { ...l, cerrada: undefined } : l)),
                activa: id,
              })),
            );
          },
        },
      ],
    );
  }

  function eliminarHistorial(l: Lista) {
    setEstadoListas((e) => eliminarDelHistorial(e, l.id));
  }

  return (
    <SafeAreaView style={s.raiz} edges={['top', 'left', 'right']}>
      <StatusBar style={esquema === 'dark' ? 'light' : 'dark'} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.encabezado}>
          <Text style={s.titulo}>{vista === 'historial' ? 'Historial' : 'Lista de compras'}</Text>
          {vista === 'historial' ? (
            <Pressable onPress={() => setVista('anotar')} hitSlop={10} accessibilityRole="button">
              <Text style={s.enlace}>Volver</Text>
            </Pressable>
          ) : (
            <Pressable onPress={() => setVista('historial')} hitSlop={10} accessibilityRole="button">
              <Text style={s.enlace}>Historial{listasCerradas.length ? ` (${listasCerradas.length})` : ''}</Text>
            </Pressable>
          )}
        </View>

        {vista !== 'historial' && (
          <SelectorListas
            listas={listasAbiertas}
            activa={idActiva}
            tema={tema}
            onElegir={cambiarLista}
            onNueva={() => setCreando(true)}
          />
        )}

        {vista !== 'historial' && (
        <View style={s.pestanias} accessibilityRole="tablist">
          {(['anotar', 'super'] as const).map((v) => (
            <Pressable
              key={v}
              onPress={() => setVista(v)}
              style={[s.pestania, vista === v && s.pestaniaOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: vista === v }}
            >
              <Text style={[s.pestaniaTxt, vista === v && s.pestaniaTxtOn]}>
                {v === 'anotar' ? 'Anotar' : 'En el súper'}
              </Text>
            </Pressable>
          ))}
        </View>
        )}

        <ScrollView contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
          {vista === 'historial' ? (
            <Historial listas={listasCerradas} tema={tema} onEliminar={eliminarHistorial} />
          ) : vista === 'anotar' ? (
            <>
              <View style={s.tarjeta}>
                <Text style={s.ayuda}>
                  {activa?.fija ? '¿Qué hay que comprar?' : `¿Qué hay que comprar para ${nombreActiva}?`}
                </Text>
                <TextInput
                  style={s.entrada}
                  value={escuchando ? dictado.texto : texto}
                  onChangeText={setTexto}
                  editable={!escuchando}
                  placeholder="Ej.: leche, 2 kilos de papas y detergente"
                  placeholderTextColor={tema.apagado}
                  multiline
                  submitBehavior="blurAndSubmit"
                  returnKeyType="done"
                  onSubmitEditing={() => anotar()}
                  accessibilityLabel="Qué hay que comprar"
                />
                <View style={s.filaBotones}>
                  {hayDictado && (
                    <Pressable
                      style={[s.mic, escuchando && s.micOn]}
                      onPress={escuchando ? dictado.parar : dictado.empezar}
                      disabled={ocupado}
                      accessibilityRole="button"
                      accessibilityLabel={escuchando ? 'Terminar de dictar' : 'Dictar'}
                    >
                      <Microfono color={escuchando ? tema.sobreAcento : tema.fondo} />
                    </Pressable>
                  )}
                  <Pressable
                    style={[s.boton, s.botonPri, (ocupado || escuchando || !texto.trim()) && s.botonOff]}
                    onPress={() => anotar()}
                    disabled={ocupado || escuchando || !texto.trim()}
                  >
                    {ocupado ? (
                      <ActivityIndicator color={tema.sobreAcento} />
                    ) : (
                      <Text style={[s.botonTxt, { color: tema.sobreAcento }]}>Anotar</Text>
                    )}
                  </Pressable>
                </View>
                <Text style={[s.ayuda, !!dictado.error && { color: tema.acento }]}>
                  {dictado.error ||
                    (escuchando
                      ? 'Escuchando… decí los productos haciendo una pausa entre cada uno. Tocá el micrófono para terminar.'
                      : hayDictado
                        ? 'Tocá el micrófono y decí lo que hay que comprar.'
                        : 'Para dictar, tocá el micrófono del teclado.')}
                </Text>
              </View>
              {!!estado && <Text style={s.estado} accessibilityLiveRegion="polite">{estado}</Text>}

              <Text style={s.rubro}>Lo último que anotaste</Text>
              <View style={s.lista}>
                {ultimos.length ? (
                  ultimos.map((i) => (
                    <Fila
                      key={i.id}
                      item={i}
                      tema={tema}
                      modo="reciente"
                      resaltado={recientes.has(i.id)}
                      onQuitar={() => quitar(i)}
                      onEditar={(n, c) => editar(i.id, n, c)}
                    />
                  ))
                ) : (
                  <Text style={s.vacio}>Todavía no anotaste nada. Escribí o dictá lo que falta.</Text>
                )}
              </View>
            </>
          ) : (
            <>
              {grupos.length ? (
                grupos.map((g) => (
                  <View key={g.categoria}>
                    <Text style={s.rubro}>{g.categoria}</Text>
                    <View style={s.lista}>
                      {g.data.map((i) => (
                        <Fila key={i.id} item={i} tema={tema} modo="super" onTildar={() => tildar(i.id)} onQuitar={() => quitar(i)} />
                      ))}
                    </View>
                  </View>
                ))
              ) : (
                <View style={[s.lista, { marginTop: 8 }]}>
                  <Text style={s.vacio}>La lista está vacía.</Text>
                </View>
              )}
              <View style={s.barra}>
                <Pressable style={s.boton} onPress={compartir}>
                  <Text style={s.botonTxt}>Compartir</Text>
                </Pressable>
                <Pressable style={s.boton} onPress={copiar}>
                  <Text style={s.botonTxt}>Copiar</Text>
                </Pressable>
              </View>
              <Pressable
                style={[s.boton, s.botonPri, { marginTop: 10 }, !items.some((i) => i.comprado) && s.botonOff]}
                onPress={borrarComprados}
                disabled={!items.some((i) => i.comprado)}
              >
                <Text style={[s.botonTxt, { color: tema.sobreAcento }]}>Borrar lo comprado</Text>
              </Pressable>
              {activa && !activa.fija && (
                <Pressable style={[s.boton, { marginTop: 10 }]} onPress={terminarLista} accessibilityHint="La lista pasa al historial">
                  <Text style={s.botonTxt}>Terminar lista "{nombreActiva}"</Text>
                </Pressable>
              )}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <NuevaLista visible={creando} tema={tema} onCrear={nuevaLista} onCancelar={() => setCreando(false)} />

      {aviso && (
        <SafeAreaView edges={['bottom']} style={s.avisoCaja} pointerEvents="box-none">
          <View style={s.aviso}>
            <Text style={s.avisoTxt}>{aviso.texto}</Text>
            {aviso.deshacer && (
              <Pressable
                onPress={() => {
                  aviso.deshacer?.();
                  setAviso(null);
                }}
                hitSlop={8}
              >
                <Text style={s.avisoBtn}>Deshacer</Text>
              </Pressable>
            )}
          </View>
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}

const estilos = (t: Tema) =>
  StyleSheet.create({
    raiz: { flex: 1, backgroundColor: t.fondo },
    encabezado: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 12,
    },
    titulo: { fontSize: 30, fontWeight: '800', color: t.tinta, letterSpacing: -0.3 },
    enlace: { fontSize: 15, fontWeight: '700', color: t.acento },
    pestanias: {
      flexDirection: 'row',
      marginHorizontal: 16,
      padding: 4,
      borderRadius: 14,
      backgroundColor: t.papel,
      borderWidth: 1,
      borderColor: t.linea,
    },
    pestania: { flex: 1, minHeight: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    pestaniaOn: { backgroundColor: t.tinta },
    pestaniaTxt: { fontSize: 16, fontWeight: '700', color: t.apagado },
    pestaniaTxtOn: { color: t.fondo },
    contenido: { padding: 16, paddingBottom: 120 },
    tarjeta: { backgroundColor: t.papel, borderRadius: 16, borderWidth: 1, borderColor: t.linea, padding: 14, gap: 10 },
    ayuda: { fontSize: 13, color: t.apagado },
    entrada: { fontSize: 17, color: t.tinta, minHeight: 80, textAlignVertical: 'top' },
    boton: {
      flex: 1,
      minHeight: 50,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.linea,
      backgroundColor: t.papel,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 18,
    },
    botonPri: { backgroundColor: t.acento, borderColor: t.acento },
    botonOff: { opacity: 0.5 },
    botonTxt: { fontSize: 16, fontWeight: '700', color: t.tinta },
    filaBotones: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    mic: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: t.tinta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    micOn: { backgroundColor: t.acento, transform: [{ scale: 1.08 }] },
    estado: { fontSize: 13, color: t.apagado, marginTop: 10, marginHorizontal: 4 },
    rubro: { fontSize: 13, fontWeight: '700', color: t.apagado, marginTop: 22, marginBottom: 8, marginHorizontal: 4 },
    lista: {
      backgroundColor: t.papel,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.linea,
      overflow: 'hidden',
    },
    vacio: { color: t.apagado, textAlign: 'center', padding: 28 },
    barra: { flexDirection: 'row', gap: 10, marginTop: 18 },
    avisoCaja: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
    aviso: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: t.tinta,
      borderRadius: 12,
      paddingVertical: 12,
      paddingHorizontal: 16,
      marginBottom: 16,
      marginHorizontal: 16,
      maxWidth: 560,
    },
    avisoTxt: { color: t.fondo, fontSize: 15, flexShrink: 1 },
    avisoBtn: { color: t.acento, fontSize: 15, fontWeight: '700' },
  });

function Microfono({ color }: { color: string }) {
  // Dibujado con vistas para no sumar una librería de íconos.
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: 12, height: 20, borderRadius: 6, backgroundColor: color }} />
      <View
        style={{
          width: 20,
          height: 10,
          marginTop: -4,
          borderBottomLeftRadius: 10,
          borderBottomRightRadius: 10,
          borderWidth: 2.5,
          borderTopWidth: 0,
          borderColor: color,
        }}
      />
      <View style={{ width: 2.5, height: 5, backgroundColor: color }} />
    </View>
  );
}
