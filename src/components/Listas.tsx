import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Lista } from '../lib/almacen';
import type { Tema } from '../tema';

const pendientesDe = (l: Lista) => l.items.filter((i) => !i.comprado).length;

export function fecha(ms: number): string {
  const d = new Date(ms);
  return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}

/** Fila de botones para elegir la lista activa, con "+ Nueva" al final. */
export function SelectorListas({
  listas,
  activa,
  tema,
  onElegir,
  onNueva,
}: {
  listas: Lista[];
  activa: string;
  tema: Tema;
  onElegir: (id: string) => void;
  onNueva: () => void;
}) {
  const s = estilos(tema);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={s.chips}
      keyboardShouldPersistTaps="handled"
    >
      {listas.map((l) => {
        const on = l.id === activa;
        const n = pendientesDe(l);
        return (
          <Pressable
            key={l.id}
            onPress={() => onElegir(l.id)}
            style={[s.chip, on && s.chipOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`Lista ${l.nombre}, ${n} por comprar`}
          >
            <Text style={[s.chipTxt, on && s.chipTxtOn]} numberOfLines={1}>
              {l.nombre}
            </Text>
            {n > 0 && (
              <View style={[s.badge, on && s.badgeOn]}>
                <Text style={[s.badgeTxt, on && s.badgeTxtOn]}>{n}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
      <Pressable onPress={onNueva} style={[s.chip, s.chipNueva]} accessibilityRole="button" accessibilityLabel="Nueva lista">
        <Text style={[s.chipTxt, { color: tema.acento }]}>+ Nueva</Text>
      </Pressable>
    </ScrollView>
  );
}

/** Ventana para ponerle nombre a una lista nueva. */
export function NuevaLista({
  visible,
  tema,
  onCrear,
  onCancelar,
}: {
  visible: boolean;
  tema: Tema;
  onCrear: (nombre: string) => void;
  onCancelar: () => void;
}) {
  const [nombre, setNombre] = useState('');
  const s = estilos(tema);
  const cerrar = () => {
    setNombre('');
    onCancelar();
  };
  const crear = () => {
    if (!nombre.trim()) return;
    onCrear(nombre);
    setNombre('');
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={cerrar}>
      <Pressable style={s.velo} onPress={cerrar}>
        <Pressable style={s.ventana} onPress={() => {}}>
          <Text style={s.ventanaTitulo}>Nueva lista</Text>
          <Text style={s.ayuda}>Para algo puntual: un asado, un cumpleaños, la ferretería. Cuando termines, pasa al historial.</Text>
          <TextInput
            style={s.input}
            value={nombre}
            onChangeText={setNombre}
            placeholder="Ej.: Asado del sábado"
            placeholderTextColor={tema.apagado}
            autoFocus
            maxLength={40}
            returnKeyType="done"
            onSubmitEditing={crear}
            accessibilityLabel="Nombre de la lista"
          />
          <View style={s.filaBotones}>
            <Pressable style={s.boton} onPress={cerrar}>
              <Text style={s.botonTxt}>Cancelar</Text>
            </Pressable>
            <Pressable style={[s.boton, s.botonPri, !nombre.trim() && { opacity: 0.5 }]} onPress={crear} disabled={!nombre.trim()}>
              <Text style={[s.botonTxt, { color: tema.sobreAcento }]}>Crear</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Listas terminadas: solo para consultar. */
export function Historial({ listas, tema, onEliminar }: { listas: Lista[]; tema: Tema; onEliminar: (l: Lista) => void }) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const s = estilos(tema);

  if (!listas.length) {
    return (
      <View style={[s.tarjeta, { marginTop: 8 }]}>
        <Text style={s.vacio}>Todavía no terminaste ninguna lista. Cuando termines una lista puntual, como la de un asado, va a aparecer acá.</Text>
      </View>
    );
  }

  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      {listas.map((l) => {
        const comprados = l.items.filter((i) => i.comprado);
        const faltaron = l.items.filter((i) => !i.comprado);
        const ver = abierta === l.id;
        return (
          <View key={l.id} style={s.tarjeta}>
            <Pressable onPress={() => setAbierta(ver ? null : l.id)} accessibilityRole="button" accessibilityState={{ expanded: ver }}>
              <View style={s.cabeza}>
                <Text style={s.histNombre}>{l.nombre}</Text>
                <Text style={s.flecha}>{ver ? '▴' : '▾'}</Text>
              </View>
              <Text style={s.ayuda}>
                Terminada el {fecha(l.cerrada ?? l.creada)} · {comprados.length} de {l.items.length} comprado
                {l.items.length === 1 ? '' : 's'}
              </Text>
            </Pressable>
            {ver && (
              <View style={{ marginTop: 8, gap: 4 }}>
                {comprados.map((i) => (
                  <Text key={i.id} style={s.histItem}>
                    ✓ {i.nombre}
                    {i.cantidad ? ` (${i.cantidad})` : ''}
                  </Text>
                ))}
                {faltaron.length > 0 && <Text style={[s.ayuda, { marginTop: 6 }]}>No se compró:</Text>}
                {faltaron.map((i) => (
                  <Text key={i.id} style={[s.histItem, { color: tema.apagado }]}>
                    – {i.nombre}
                    {i.cantidad ? ` (${i.cantidad})` : ''}
                  </Text>
                ))}
                {!l.items.length && <Text style={s.ayuda}>La lista quedó vacía.</Text>}
                <Pressable
                  onPress={() =>
                    Alert.alert('Eliminar del historial', `¿Eliminar "${l.nombre}" del historial? No se puede deshacer.`, [
                      { text: 'Cancelar', style: 'cancel' },
                      { text: 'Eliminar', style: 'destructive', onPress: () => onEliminar(l) },
                    ])
                  }
                  style={{ marginTop: 10, alignSelf: 'flex-start' }}
                  hitSlop={8}
                >
                  <Text style={{ color: tema.acento, fontWeight: '700' }}>Eliminar del historial</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

const estilos = (t: Tema) =>
  StyleSheet.create({
    chips: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 40,
      maxWidth: 220,
      paddingHorizontal: 14,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: t.linea,
      backgroundColor: t.papel,
    },
    chipOn: { backgroundColor: t.acento, borderColor: t.acento },
    chipNueva: { borderStyle: 'dashed', borderColor: t.acento },
    chipTxt: { fontSize: 15, fontWeight: '700', color: t.tinta, flexShrink: 1 },
    chipTxtOn: { color: t.sobreAcento },
    badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: t.fondo, alignItems: 'center', justifyContent: 'center' },
    badgeOn: { backgroundColor: t.sobreAcento },
    badgeTxt: { fontSize: 12, fontWeight: '800', color: t.apagado },
    badgeTxtOn: { color: t.acento },
    velo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: 24 },
    ventana: { backgroundColor: t.papel, borderRadius: 18, padding: 18, gap: 12 },
    ventanaTitulo: { fontSize: 20, fontWeight: '800', color: t.tinta },
    ayuda: { fontSize: 13, color: t.apagado },
    input: {
      fontSize: 17,
      color: t.tinta,
      borderWidth: 1,
      borderColor: t.linea,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      backgroundColor: t.fondo,
    },
    filaBotones: { flexDirection: 'row', gap: 10 },
    boton: {
      flex: 1,
      minHeight: 48,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.linea,
      backgroundColor: t.papel,
      alignItems: 'center',
      justifyContent: 'center',
    },
    botonPri: { backgroundColor: t.acento, borderColor: t.acento },
    botonTxt: { fontSize: 16, fontWeight: '700', color: t.tinta },
    tarjeta: { backgroundColor: t.papel, borderRadius: 16, borderWidth: 1, borderColor: t.linea, padding: 14 },
    vacio: { color: t.apagado, textAlign: 'center', padding: 14 },
    cabeza: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    histNombre: { fontSize: 18, fontWeight: '700', color: t.tinta, flexShrink: 1 },
    flecha: { fontSize: 18, color: t.apagado },
    histItem: { fontSize: 15, color: t.tinta },
  });
