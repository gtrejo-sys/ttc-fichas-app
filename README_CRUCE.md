# Ficha de cruce

La sección **Ficha de cruce** usa tres tablas complementarias en el mismo Google Sheets configurado en `GOOGLE_SHEET_ID`: `AMERICANOS_OPERADORES`, `AMERICANOS_TRACTORES` y `AMERICANOS_REMOLQUES`. La API `/api/catalogos?catalog=americanos` exige la misma sesión Firebase y dominio de empresa que el resto de las herramientas. El catálogo normal no incluye estos datos personales adicionales. No hay datos reales de operadores en archivos estáticos o pruebas del repositorio.

Operador, tractor y remolque tienen buscador; CAAT ofrece 1FIA/3LW8 y SCAC TTUC/TEUR, y ambos aceptan otro código escrito. La tabla se actualiza automáticamente y conserva las 20 filas del formato Datos clientes!C2:D21, con sus tres grupos y dos columnas. Se copia como HTML con una alternativa de texto, o se descarga como PNG. No genera PDF. Una selección incompleta o inválida retira el resultado anterior. Cerrar sesión limpia tablas, menús, datos y URLs de imágenes, y descarta respuestas pendientes.

## Base de datos

El PNG, la vista previa y la tabla copiada comparten el diseño profesional aprobado: encabezados azul marino, etiquetas sobre gris azulado claro, valores negros sobre blanco y bordes finos. La tipografía Inter se incluye localmente con su licencia OFL en `assets/fonts/`. `cruce-core.imageRows()` prepara etiquetas y mayúsculas de presentación sin alterar identificadores o catálogo. Los recursos de esta sección llevan una versión en la URL para renovar las copias almacenadas en el navegador.

Extracción inicial desde el archivo fuente indicado por el usuario: `https://docs.google.com/spreadsheets/d/1yhtD4QdSKE_SJ_HBKc4nMJKaNXLNGWXFD2A785_4jAg/edit`.

- Operadores: Opera!D4:I39, deduplicados por nombre completo normalizado. ANAM procede **solo de Sheet20!A2:B35**. No se utiliza la copia ANAM de Opera. Se conservaron nombres, fechas e identificaciones como texto, sin reinterpretar fechas ambiguas o perder ceros iniciales. No había correos verificados para convertir nombres en chips de persona.
- Tractores: Inv unid!B4:H105, excluyendo asignaciones a chofer que no forman parte de esta ficha. Duplicados con iguales datos del vehículo se consolidaron.
- En 74 filas de tractores sin placas US, el bloque antiguo contiene nombres de personas y licencias bajo las columnas Estado/Marca. Esos campos se dejaron vacíos y se conservaron en una nota de OBSERVACIONES para revisión; los selectores señalan que no hay placas americanas. Los otros 27 tractores sí tienen placas US en el origen.
- Remolques: Inv rem!B3:G175. PLACAS corresponde a la columna C del origen, igual que la búsqueda del formato original. Placas MX, marca y VIN se preservan como referencia. Tipo y medida se heredaron de Datos clientes!D17 y D21; se pueden actualizar por caja en la tabla central.
- ORIGEN conserva las filas de procedencia; OBSERVACIONES indica pendientes. Identificaciones y placas son texto. Los valores equivalentes que difieren solo en mayúsculas o separadores se deduplicaron preservando la primera representación del origen.
- El origen contiene 33 operadores únicos, 101 tractores y 167 remolques con económico. Se conservó además una fila de remolque sin económico para revisión, excluida del selector.
- Cinco operadores no tienen ANAM en Sheet20 y uno tiene dos valores distintos allí. El campo de ese conflicto quedó vacío, con una observación y una nota de celda que conserva ambos candidatos y sus filas. No se eligió un valor automáticamente. Los datos faltantes aparecen como **Sin dato** y los avisos se muestran junto a la vista previa; corrígelos en la base central.

La aplicación lee las tablas centrales; editar el archivo fuente original después de la extracción no sincroniza automáticamente sus cambios. Para actualizar los datos, editar las pestañas AMERICANOS del Sheets central. El catálogo se recarga al abrir una sesión nueva o recargar la aplicación.

## Verificación

`node --test tests/*.test.cjs` comprueba autenticación, lectura separada, códigos libres, conservación de identificadores, tabla/PNG, copia HTML escapada, búsquedas y descarte de resultados tras cambios o cierre de sesión. Verificar visualmente el PNG y el diseño móvil cuando se altere el formato.
