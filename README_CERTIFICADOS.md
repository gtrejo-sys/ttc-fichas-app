# Certificados de limpieza

La sección **Certificados de limpieza** utiliza el catálogo autenticado de REMOLQUES, el mismo de las fichas. Tiene únicamente dos campos: número económico del remolque y fecha del servicio (hoy, según la fecha local del dispositivo, editable).

Remolque es un menú con búsqueda: escribir parte del número filtra las opciones y la flecha muestra el catálogo completo. Se puede seleccionar por toque o con flechas del teclado y Enter; Escape cierra el menú. Utiliza una lista propia para mantener la búsqueda disponible en móviles sin depender de `datalist`.

Al elegir un remolque válido se genera automáticamente una vista previa. La descarga produce un PDF Carta de dos páginas con los formatos de fumigación y limpieza del archivo `FUM 7402.pdf` proporcionado por el usuario. Se conservan los textos, proveedor, responsables, productos y elementos gráficos. Solo se sustituyen fecha, número económico, placas, marca y modelo donde corresponden. No modifica Google Sheets ni almacena certificados en el servidor.

`assets/certificados/plantilla-1.jpg` y `plantilla-2.jpg` contienen las páginas originales a 216 dpi con los datos variables borrados; no contienen el remolque o fecha de ejemplo. `certificados-core.js` valida los campos y fechas y define las posiciones de los datos. `certificados.js` dibuja las mismas páginas que se incorporan al PDF mediante la copia local de jsPDF. El botón de descarga se coloca junto a la vista previa en escritorio y debajo en móviles.

Los registros sin placas, marca o modelo muestran el dato faltante; deben corregirse en REMOLQUES antes de generar el documento. Cambiar remolque/fecha invalida la vista anterior de inmediato. Cerrar sesión limpia catálogo, selección y vista previa, y descarta cargas pendientes.

Verificación: `npm test`. Para revisar un cambio al formato, descargar un PDF desde la aplicación y comprobar visualmente ambas páginas, especialmente fechas y celdas.
