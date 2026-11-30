import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Item } from '../lib/almacen';
import type { Tema } from '../tema';

type Props = {
  item: Item;
  tema: Tema;
  modo: 'reciente' | 'super';
  resaltado?: boolean;
  onTildar?: () => void;
  onQuitar: () => void;
  onEditar?: (nombre: string, cantidad: string) => void;
};

export function Fila({ item, tema, modo, resaltado, onTildar, onQuitar, onEditar }: Props) {
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(item.nombre);
  const [cantidad, setCantidad] = useState(item.cantidad);
  const s = estilos(tema);

  const confirmar = () => {
    setEditando(false);
    if (nombre.trim()) onEditar?.(nombre.trim(), cantidad.trim());
  };

  return (
    <View style={[s.fila, resaltado && { backgroundColor: tema.nuevo }]}>
      {modo === 'super' && (
        <Pressable
          onPress={onTildar}
          hitSlop={10}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.comprado }}
          accessibilityLabel={`Marcar ${item.nombre}`}
          style={[s.tilde, item.comprado && s.tildeOn]}
        >
          {item.comprado && <Text style={s.tildeMarca}>✓</Text>}
        </Pressable>
      )}

      {editando ? (
        <View style={s.texto}>
          <TextInput
            style={s.input}
            value={nombre}
            onChangeText={setNombre}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={confirmar}
            accessibilityLabel="Nombre"
          />
          <TextInput
            style={[s.input, { marginTop: 4 }]}
            value={cantidad}
            onChangeText={setCantidad}
            placeholder="Cantidad"
            placeholderTextColor={tema.apagado}
            returnKeyType="done"
            onSubmitEditing={confirmar}
            onBlur={confirmar}
            accessibilityLabel="Cantidad"
          />
        </View>
      ) : (
        <Pressable
          style={s.texto}
          onPress={modo === 'super' ? onTildar : () => setEditando(true)}
          accessibilityHint={modo === 'super' ? 'Marca como comprado' : 'Editar'}
        >
          <Text style={[s.nombre, item.comprado && s.nombreHecho]}>{item.nombre}</Text>
          {!!item.cantidad && <Text style={s.cantidad}>{item.cantidad}</Text>}
        </Pressable>
      )}

      <Pressable onPress={onQuitar} hitSlop={6} style={s.quitar} accessibilityLabel={`Quitar ${item.nombre}`}>
        <Text style={s.quitarX}>×</Text>
      </Pressable>
    </View>
  );
}

const estilos = (t: Tema) =>
  StyleSheet.create({
    fila: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 58,
      paddingLeft: 14,
      paddingRight: 4,
      paddingVertical: 6,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.linea,
    },
    tilde: {
      width: 30,
      height: 30,
      borderRadius: 8,
      borderWidth: 2,
      borderColor: t.tinta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tildeOn: { backgroundColor: t.acento, borderColor: t.acento },
    tildeMarca: { color: t.sobreAcento, fontSize: 18, fontWeight: '800' },
    texto: { flex: 1 },
    nombre: { fontSize: 17, fontWeight: '500', color: t.tinta },
    nombreHecho: { textDecorationLine: 'line-through', color: t.apagado },
    cantidad: { fontSize: 14, color: t.apagado },
    input: {
      fontSize: 16,
      color: t.tinta,
      borderWidth: 1,
      borderColor: t.linea,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 6,
      backgroundColor: t.fondo,
    },
    quitar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    quitarX: { fontSize: 24, color: t.apagado },
  });
