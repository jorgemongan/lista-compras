import { useEffect, useRef, useState } from 'react';
import type { ExpoSpeechRecognitionModule as Modulo } from 'expo-speech-recognition';

// El reconocimiento de voz es un módulo nativo: está en el APK, pero no en Expo Go.
// Por eso se carga con require y, si falta, el botón de micrófono no se muestra.
let Voz: typeof Modulo | null = null;
try {
  Voz = require('expo-speech-recognition').ExpoSpeechRecognitionModule;
} catch {
  Voz = null;
}

export const hayDictado = !!Voz;

// Si no se dice nada durante este tiempo después de un producto, se da por terminado.
const SILENCIO_MS = 3500;

type Estado = 'quieto' | 'escuchando';

/**
 * Dictado con pausas: cada frase que el reconocedor da por cerrada se toma como un producto
 * aparte ("leche" ... "dos kilos de papas" ... "detergente"), y al terminar se entrega todo junto.
 */
export function useDictado(alTerminar: (texto: string) => void) {
  const [estado, setEstado] = useState<Estado>('quieto');
  const [parcial, setParcial] = useState('');
  const [error, setError] = useState('');
  const frases = useRef<string[]>([]);
  const parcialRef = useRef('');
  const silencio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const terminar = useRef(alTerminar);
  terminar.current = alTerminar;

  const texto = () => [...frases.current, parcial].filter(Boolean).join(', ');

  useEffect(() => {
    if (!Voz) return;
    const subs = [
      Voz.addListener('start', () => {
        setEstado('escuchando');
        setError('');
      }),
      Voz.addListener('result', (ev) => {
        const t = (ev.results[0]?.transcript ?? '').trim();
        if (ev.isFinal) {
          if (t) frases.current.push(t);
          parcialRef.current = '';
          setParcial('');
          if (silencio.current) clearTimeout(silencio.current);
          silencio.current = setTimeout(() => Voz?.stop(), SILENCIO_MS);
        } else {
          parcialRef.current = t;
          setParcial(t);
        }
      }),
      Voz.addListener('error', (ev) => {
        if (ev.error === 'no-speech' || ev.error === 'aborted') return;
        setError(
          ev.error === 'not-allowed'
            ? 'La app no tiene permiso para usar el micrófono.'
            : ev.error === 'network'
              ? 'Sin conexión para reconocer la voz.'
              : 'No se pudo reconocer la voz. Probá de nuevo.',
        );
      }),
      Voz.addListener('end', () => {
        if (silencio.current) clearTimeout(silencio.current);
        setEstado('quieto');
        const final = [...frases.current, parcialRef.current].filter(Boolean).join(', ');
        frases.current = [];
        parcialRef.current = '';
        setParcial('');
        if (final) terminar.current(final);
      }),
    ];
    return () => subs.forEach((s) => s.remove());
  }, []);

  async function empezar() {
    if (!Voz) return;
    const permiso = await Voz.requestPermissionsAsync();
    if (!permiso.granted) {
      setError('Para dictar, dale permiso de micrófono a la app en Ajustes.');
      return;
    }
    frases.current = [];
    parcialRef.current = '';
    setParcial('');
    Voz.start({
      lang: 'es-AR',
      interimResults: true,
      continuous: true,
      maxAlternatives: 1,
      contextualStrings: ['yerba', 'lavandina', 'dulce de leche', 'prepizza', 'medialunas', 'fernet'],
    });
  }

  function parar() {
    Voz?.stop();
  }

  return { estado, texto: texto(), error, empezar, parar };
}
