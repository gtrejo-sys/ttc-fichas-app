# TTC: Anuncios de disponibilidad (v2)

## Cambios

- Los renglones de disponibilidad se muestran desde HTML, aun si JavaScript no carga.
- El catalogo lo controla la pestaña `DISPONIBILIDAD_FOTOS` del mismo Google Sheets usado por las fichas.
- Sin carga libre de imagenes para los usuarios; solo opciones activas.
- Al abrir Disponibilidad se selecciona al azar una fotografía activa y cargada correctamente. Después se puede seleccionar otra manualmente.
- El selector muestra una vista grande a la izquierda y miniaturas desplazables en una columna a la derecha. Al elegir una miniatura se actualizan la vista grande y la foto utilizada en el anuncio.
- No hay fotografía predeterminada. La foto local `assets/disponibilidad/principal-2026-12-11.png` participa como una opción más si `builtin:principal` está activo en el catálogo.
- Fichas individuales, carga masiva y API `/api/catalogos` quedan intactas.

## Google Sheets

Pestana `DISPONIBILIDAD_FOTOS`, cinco columnas:

`ID | NOMBRE | RUTA_O_URL | ACTIVA | PREDETERMINADA`

Ejemplo:

`ttc-principal | Camión TTC | builtin:principal | SI | NO`

Para agregar otra foto: subela a Google Drive (JPG/PNG/WebP <= 8 MB), dale acceso de lector a la cuenta de servicio indicada en la variable `GOOGLE_CLIENT_EMAIL` de Vercel, y pega el enlace de Drive en RUTA_O_URL. Pon ACTIVA=SI. La columna PREDETERMINADA se conserva por compatibilidad, se deja en NO y no interviene en la selección. Los usuarios podran ver y elegir solo las filas activas.

Nota: el backend permite tambien `assets/disponibilidad/nombre.jpg`, pero esa ruta exige subir la imagen a GitHub/Vercel. Los enlaces externos no-Drive se ignoran para seguridad y para evitar errores CORS en exportacion PNG.

Las fotos privadas se leen mediante la API de Drive con la cuenta de servicio (requiere Google Drive API habilitada). Si Drive rechaza esa lectura con 403 o 404, el servidor intenta descargar el mismo archivo mediante su enlace público. Esta alternativa solo funciona si el archivo ya permite lectura mediante enlace; no cambia sus permisos. Ambas vías conservan la verificación Firebase, el catálogo activo, los formatos permitidos y el límite de 8 MB. Si una foto falla, el catálogo muestra su nombre y el motivo en lugar de omitirla silenciosamente.

## Subir a GitHub

Archivos a reemplazar en la raiz: `index.html` y `disponibilidad.js`.
Nuevo archivo dentro de carpeta `api`: `api/disponibilidad.js`. En GitHub, entra a `api/` antes de usar `Add file > Upload files`. No lo subas a la raiz.

No hace falta actualizar `script.js`, `style.css` ni `api/catalogos.js`.

## Probar

1. Confirma que el ultimo despliegue en Vercel diga Ready.
2. Abre la pagina y usa Ctrl+F5.
3. En Disponibilidad debe aparecer un cuadro para ubicacion aun si el JS falla.
4. Al entrar, el catalogo intenta actualizarse desde la API (requiere Google Login).
5. Si una foto falla, se excluye del sorteo. Sin fotos válidas se desactiva Generar; si falla una actualización posterior se conservan las fotos ya cargadas. No se agrega una foto fija de respaldo.
6. Si la foto de Drive no carga, verifica que el enlace sea de un archivo (no carpeta), formato compatible y compartido con la cuenta de servicio.

## Seguridad

El nuevo endpoint `/api/disponibilidad` valida Firebase y los dominios autorizados de TTC y Kanan. Para servir una foto de Drive comprueba que el ID se encuentre en una fila activa del catalogo. No acepta URLs arbitrarias; no cambia la seguridad existente del programa de fichas.
