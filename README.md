# Lista de compras (app nativa) — v0.4.0

App para Android y iPhone hecha con Expo (SDK 58, React Native). Tiene las dos pantallas de la alfa web:

- **Anotar**: escribís o dictás (micrófono del teclado) "leche, 2 kilos de papas y detergente" y la app lo separa en productos con cantidad y rubro. Lo recién anotado queda resaltado; tocando un producto lo editás.
- **En el súper**: lista agrupada por rubro, con tildes grandes, "Borrar lo comprado" (con Deshacer), "Compartir" (WhatsApp u otra app) y "Copiar".

- **Varias listas**: arriba se elige la lista ("Súper" y las que crees con "+ Nueva", por ejemplo "Asado"). Lo que anotás o dictás va a la lista elegida.
- **Terminar lista e Historial**: una lista puntual se termina desde "En el súper" y pasa al Historial con la fecha, lo comprado y lo que faltó. Queda solo para consultar: no se reabre ni se reutiliza. "Súper" es fija y no se termina.

Las listas se guardan en el teléfono (lo anotado con versiones anteriores pasa a "Súper"). Si se configura el backend, Claude interpreta el texto; si no, o si no hay conexión, se usa el separador local.

## Probarla en tu celular (Expo Go)

1. Instalá Node.js 20 o superior en la compu.
2. En el teléfono instalá **Expo Go** (Play Store / App Store).
3. En la carpeta del proyecto:
   ```
   npm install
   npx expo start
   ```
4. Escaneá el QR: en Android desde Expo Go, en iPhone con la cámara. Compu y celular tienen que estar en la misma red Wi-Fi (si no, usá `npx expo start --tunnel`).

## Generar un APK para instalar en Android

### Opción A: en la nube de Expo (la más simple)

1. Creá una cuenta gratis en expo.dev.
2. En la carpeta del proyecto:
   ```
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest build -p android --profile preview
   ```
   La primera vez pregunta si crea el proyecto en Expo y si genera la clave de firma: respondé que sí a todo.
3. Tarda unos 10 a 20 minutos. Al terminar muestra un link y un QR: abrilo desde el celular, bajá el APK e instalalo (Android pide permitir "instalar apps de origen desconocido").

El plan gratis de Expo alcanza para compilar varias veces por mes.

### Opción B: con GitHub Actions

Si subís el proyecto a un repositorio de GitHub, el archivo `.github/workflows/apk.yml` compila el APK solo en cada subida. El APK queda publicado en la sección Releases del repositorio (desde el celular: abrir el último Release y tocar el .apk). Este APK está firmado con una clave de prueba: sirve para instalar y probar, no para la Play Store.

## Backend con Claude (opcional)

```
ANTHROPIC_API_KEY=sk-ant-...  APP_TOKEN=una-clave-larga  npm run backend
```

En Windows (PowerShell):
```
$env:ANTHROPIC_API_KEY="sk-ant-..."; $env:APP_TOKEN="una-clave-larga"; npm run backend
```

Después copiá `.env.example` como `.env`, poné la IP de la compu y el mismo `APP_TOKEN`, y reiniciá `npx expo start`. El backend no usa dependencias, usa el modelo `claude-haiku-5-5` (se cambia con `CLAUDE_MODEL`) y limita a 30 pedidos por minuto por IP.

Para producción se puede subir el mismo archivo a cualquier servicio de Node (Render, Railway, Fly.io) o pasarlo a una función de Supabase.

## Comandos

- `npm test`: pruebas del separador, de la lista y de las varias listas.
- `npm run typecheck`: chequeo de tipos.

## Estructura

```
App.tsx                    pantalla principal (pestañas, captura, lista, avisos)
src/components/Fila.tsx    fila de producto (tildar, editar, quitar)
src/components/Listas.tsx  selector de listas, nueva lista e historial
src/lib/listas.ts          varias listas: crear, terminar, historial
src/lib/separador.ts       separador local de texto en productos
src/lib/categorias.ts      rubros y palabras clave
src/lib/interpretar.ts     llama al backend; si falla, usa el separador local
src/lib/lista.ts           agregar sin duplicar, agrupar por rubro, texto para WhatsApp
src/lib/almacen.ts         guardado en el teléfono (AsyncStorage)
server/index.mjs           backend que consulta a Claude
```

## Pendiente para las próximas versiones

- Botón de micrófono propio (requiere un "development build", porque Expo Go no incluye el reconocimiento de voz).
- Lista compartida con la familia (Supabase), recordatorio al llegar al súper.
- Identificadores `ar.qdata.listacompras` en `app.json`: cambiarlos antes de publicar si se prefiere otro.
