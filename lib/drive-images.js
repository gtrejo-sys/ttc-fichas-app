const { google } = require("googleapis");
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const IMAGE_MIME = /^image\/(jpeg|png|webp)$/;

function checkImage(mimeType, size) {
  if (!IMAGE_MIME.test(mimeType || "") || size > MAX_IMAGE_BYTES) {
    throw Object.assign(new Error("Formato no permitido o foto mayor a 8 MB"), {
      statusCode: 415,
    });
  }
}
async function readPublicDriveImage(fileId) {
  // Solo se llama después de validar sesión y pertenencia al catálogo activo.
  // Drive comprueba que el archivo tenga permiso público; no se envían credenciales.
  const response = await fetch(
    `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download`,
    { signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok)
    throw Object.assign(
      new Error(
        "No se pudo leer la foto. Compártela con la cuenta de servicio o habilita lectura mediante enlace en Drive.",
      ),
      { statusCode: 502 },
    );
  const mimeType = (response.headers.get("content-type") || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  const size = Number(response.headers.get("content-length") || 0);
  if (!IMAGE_MIME.test(mimeType)) {
    await response.body?.cancel();
    throw Object.assign(
      new Error(
        "Drive no entregó una imagen. Revisa los permisos del archivo y el acceso de la cuenta de servicio.",
      ),
      { statusCode: 502 },
    );
  }
  if (size > MAX_IMAGE_BYTES) {
    await response.body?.cancel();
    checkImage(mimeType, size);
  }
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > MAX_IMAGE_BYTES)
      throw Object.assign(new Error("Imagen demasiado grande"), {
        statusCode: 413,
      });
    chunks.push(chunk);
  }
  return { mimeType, bytes: Buffer.concat(chunks) };
}
async function readDriveImage(auth, fileId) {
  try {
    const drive = google.drive({ version: "v3", auth });
    const meta = (await drive.files.get({ fileId, fields: "id,mimeType,size" }))
      .data;
    checkImage(meta.mimeType, Number(meta.size || 0));
    const response = await drive.files.get(
      { fileId, alt: "media" },
      { responseType: "arraybuffer" },
    );
    const bytes = Buffer.from(response.data);
    if (bytes.length > MAX_IMAGE_BYTES)
      throw Object.assign(new Error("Imagen demasiado grande"), {
        statusCode: 413,
      });
    return { mimeType: meta.mimeType, bytes };
  } catch (error) {
    if (error.statusCode) throw error;
    const code = Number(error.response?.status || error.code);
    if (code !== 403 && code !== 404) throw error;
    // La API de Drive puede no estar habilitada o no tener acceso al archivo.
    // Las fotos que ya son públicas pueden leerse sin modificar sus permisos.
    return readPublicDriveImage(fileId);
  }
}

function parseDriveId(value) {
  const text = String(value || "").trim();
  if (/^[a-zA-Z0-9_-]{20,}$/.test(text)) return text;
  try {
    const url = new URL(text);
    if (
      !["drive.google.com", "drive.usercontent.google.com"].includes(
        url.hostname,
      )
    )
      return null;
    const id =
      url.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/)?.[1] ||
      url.searchParams.get("id");
    return /^[a-zA-Z0-9_-]{10,}$/.test(id || "") ? id : null;
  } catch {
    return null;
  }
}
module.exports = { readDriveImage, parseDriveId };
