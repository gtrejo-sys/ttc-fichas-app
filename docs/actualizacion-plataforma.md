# Actualización del 10 de diciembre de 2026

La plataforma usa un menú grafito con navegación lateral, logo oficial TTC en el acceso y dentro de la aplicación, pantalla de inicio y botón Cerrar sesión. El diseño original de las fichas y de los anuncios de disponibilidad se conserva.

## Fichas

- `renderCardMarkup` conserva los campos y la composición HTML original.
- `fichas.js` prepara esa composición a 1024 × 448, incorpora las fotografías y la tipografía, y genera el PNG a 2048 × 896. La altura compacta elimina el espacio vacío inferior y el logo usa un recuadro mayor con `object-fit: contain` para conservar sus proporciones. La vista previa y el archivo descargado usan el mismo Blob, sin volver a distribuir texto según la pantalla.
- Descargar PNG, Compartir y Ampliar están fuera de la imagen. Compartir usa el diálogo nativo cuando admite archivos; en otros navegadores copia el PNG al portapapeles o lo descarga y explica cómo adjuntarlo.
- La carga masiva permite descargar las fichas generadas en ZIP, con nombres únicos.
- El remolque sigue siendo opcional.
- Se omiten filas con Estatus Cancelada o Cancelado, sin distinguir mayúsculas o espacios. Se conservan las reglas de operador y unidad obligatorios. El resumen separa canceladas y filas incompletas; no cambia el Excel ni Google Sheets.
- Las fotos faltantes se señalan; nunca se reemplaza la foto de un operador por la de otra persona.

## Imágenes y sesión

`/api/catalogos?imageId=...` exige Firebase, correo verificado según la política existente y dominio autorizado. Solo entrega archivos Drive declarados en columnas FOTO o IMAGEN de LICENCIAS o MARCAS; no acepta URLs arbitrarias ni IDs que aparezcan en otras columnas. Usa el mismo lector de Drive que disponibilidad: cuenta de servicio primero y descarga pública solo para archivos que ya permiten lectura mediante enlace.

Al cerrar sesión se limpian los catálogos, fichas, formularios e imágenes privadas cargadas. Las tareas de dibujo pendientes comprueban la sesión antes de publicar el resultado.

## Verificación

`npm test` ejecuta pruebas sin credenciales reales: autorización, listado de fotos, restricciones de columnas y hosts, fotos activas, lectura privada, alternativa pública, formatos y límite de tamaño.

La prueba local del navegador usa una sesión y catálogos simulados, además del código real de importación, composición, PNG y ZIP. Cubre ficha individual sin remolque, nombres largos, imágenes faltantes, estatus de planeación/en ruta/terminado/programado/cancelada, compartir nativo y portapapeles, navegación móvil y limpieza al cerrar sesión. Las opciones de compartir dependen del soporte y los permisos del navegador y sistema operativo.

## Restauración

El respaldo anterior a esta actualización conserva el commit `96506e67593c222326d3338e87b9599110eaa23b`, el historial Git y los archivos locales. No incluye las variables de entorno administradas en Vercel. Para revertir una publicación, preparar y probar un commit que revierta la actualización; evitar forzar o borrar el historial de main.
