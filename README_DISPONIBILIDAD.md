# Nuevo módulo: anuncios de disponibilidad TTC

Esta versión agrega una tercera opción de menú a la aplicación existente:

- Ficha individual (sin alterar la funcionalidad previa).
- Carga masiva (sin alterar la funcionalidad previa).
- **Disponibilidad**: seleccionar foto, escribir ubicaciones, generar y descargar PNG.

## Uso

1. Entra con Google igual que siempre.
2. Pulsa **Disponibilidad**.
3. Selecciona una foto del catálogo o, opcionalmente, carga una imagen desde tu dispositivo. La foto predeterminada es la de la referencia que compartiste.
4. Escribe la primera ubicación. Al escribir en el último renglón aparecerá otro en blanco.
5. Pulsa **Generar anuncio** y luego **Descargar PNG**.

Los renglones vacíos no se incluyen. La longitud del anuncio se adapta al número de ubicaciones sin reducir las tarjetas a tamaños ilegibles.

## Archivos agregados

- `disponibilidad.js`: formulario, catálogo y renderizado PNG en Canvas 2D sin bibliotecas nuevas.
- `assets/disponibilidad/camion-ttc.webp`: foto recortada de la imagen de ejemplo facilitada por el usuario.
- `assets/disponibilidad/logo-ttc-referencia.png`: logo TTC recortado de la imagen de referencia (respaldo local para asegurar que el PNG se pueda descargar sin errores de CORS).
- `assets/disponibilidad/copo-referencia.png`: icono copo de la imagen de referencia.

## Cómo añadir fotos fijas al catálogo

1. Copia un archivo JPG, PNG o WebP dentro de `assets/disponibilidad/`.
2. En `disponibilidad.js`, agrega una entrada en `PHOTO_CATALOG`:

```js
{ id: "mi-foto", title: "Camión TTC 2", src: "assets/disponibilidad/mi-foto.jpg" },
```

Las fotos cargadas desde el navegador no se guardan en GitHub ni en la base de datos.

## Instalación en GitHub/Vercel

Sube/actualiza los archivos de esta carpeta **manteniendo exactamente sus rutas**. Asegúrate de incluir `disponibilidad.js` y la carpeta `assets/disponibilidad/`.

El proyecto de Vercel conectado a GitHub hará el deploy si tiene activa la integración existente. No hacen falta nuevas variables de entorno, permisos de Firebase ni bibliotecas npm.

Para un primer deploy prudente: crea una rama en GitHub, prueba una vista previa de Vercel y luego incorpora los cambios a `main`.

## Consideraciones

- Se conservan `api/catalogos.js`, `README_SEGURIDAD.md`, `vercel.json` y las restricciones originales a `transportesttc.com.mx` y `kananlogistic.com.mx`.
- El nuevo módulo no guarda textos ni imágenes en servidores; la composición PNG sucede en el navegador.
- El logo remoto usado en fichas está definido en `script.js` mediante `EMPRESA_LOGO_URL`. Para garantizar una exportación PNG sin bloqueo por permisos de Google Drive, este módulo utiliza la versión local recortada de la imagen TTC proporcionada como referencia. Si se cuenta con el archivo original del logo, puede reemplazarse `assets/disponibilidad/logo-ttc-referencia.png` manteniendo el mismo nombre.
- Comprueba visualmente el logo (archivo local de referencia) antes de desplegarlo al público: fue recortado de la captura del anuncio, no descargado de la URL de Drive.
