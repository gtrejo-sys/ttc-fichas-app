/* Catalogo privado TTC para anuncios. No modifica /api/catalogos ni las fichas. */
const admin = require("firebase-admin");
const { google } = require("googleapis");
const SHEET = "DISPONIBILIDAD_FOTOS";
const DEFAULT_ALLOWED_DOMAINS = ["transportesttc.com.mx", "kananlogistic.com.mx"];

function env(name) {
  if (!process.env[name]) throw Object.assign(new Error(`Falta ${name}`), {statusCode:500});
  return process.env[name];
}
function key(v) { return String(v || "").replace(/\\n/g, "\n"); }
function serviceAccount() {
  const email=process.env.GOOGLE_CLIENT_EMAIL || process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey=key(process.env.GOOGLE_PRIVATE_KEY || process.env.FIREBASE_PRIVATE_KEY);
  if (!email || !privateKey) throw Object.assign(new Error("Faltan credenciales de Google"), {statusCode:500});
  return {email, privateKey};
}
async function verify(req) {
  const firebaseEmail=process.env.FIREBASE_CLIENT_EMAIL || process.env.GOOGLE_CLIENT_EMAIL;
  const firebasePrivateKey=key(process.env.FIREBASE_PRIVATE_KEY || process.env.GOOGLE_PRIVATE_KEY);
  if (!firebaseEmail || !firebasePrivateKey) throw Object.assign(new Error("Faltan credenciales de Firebase"), {statusCode:500});
  if (!admin.apps.length) admin.initializeApp({credential:admin.credential.cert({
    projectId:env("FIREBASE_PROJECT_ID"),clientEmail:firebaseEmail,privateKey:firebasePrivateKey
  })});
  const match=String(req.headers.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (!match) throw Object.assign(new Error("Sesion requerida"), {statusCode:401});
  const decoded=await admin.auth().verifyIdToken(match[1]);
  const userEmail=String(decoded.email || "").toLowerCase();
  const domains=String(process.env.ALLOWED_EMAIL_DOMAINS || process.env.ALLOWED_EMAIL_DOMAIN || DEFAULT_ALLOWED_DOMAINS.join(","))
    .split(",").map(d=>d.trim().replace(/^@/,"").toLowerCase()).filter(Boolean);
  if (!userEmail || decoded.email_verified === false || !domains.some(d=>userEmail.endsWith("@"+d))) {
    throw Object.assign(new Error("Correo no autorizado"),{statusCode:403});
  }
  return serviceAccount();
}
function parseDriveId(value) {
  const s=String(value || "").trim();
  const m=s.match(/(?:\/file\/d\/|\/d\/)([a-zA-Z0-9_-]{10,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(s)) return s;
  return null;
}
function parsePhotoRows(values) {
  const output=[];
  const seen=new Set();
  for (const row of values.slice(1,501)) {
    const [rawId,rawName,rawPath,rawActive,rawDefault]=row;
    const id=String(rawId || "").trim().toLowerCase();
    if (!/^[a-z0-9_-]{1,80}$/.test(id) || seen.has(id) || !/^(si|s[ií]|true|1)$/i.test(String(rawActive || "").trim())) continue;
    const title=String(rawName || "Foto TTC").trim().slice(0,90);
    const source=String(rawPath || "").trim();
    const photo={id,title,isDefault:/^(si|s[ií]|true|1)$/i.test(String(rawDefault || "").trim())};
    if (source === "builtin:principal" || (id === "ttc-principal" && source === "assets/disponibilidad/camion-ttc.webp")) {
      photo.type="builtin";
    } else if (/^assets\/disponibilidad\/[a-zA-Z0-9_.-]+$/.test(source)) {
      photo.type="local"; photo.path=source;
    } else {
      const fileId=parseDriveId(source);
      if (!fileId) continue;
      photo.type="drive"; photo.fileId=fileId;
    }
    seen.add(id);output.push(photo);
  }
  return output.slice(0,30);
}
module.exports = async function handler(req,res) {
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("Vary","Authorization");
  if (req.method!=="GET") {res.setHeader("Allow","GET");return res.status(405).json({error:"Metodo no permitido"});}
  try {
    const {email,privateKey}=await verify(req);
    const auth=new google.auth.JWT({email,key:privateKey,scopes:[
      "https://www.googleapis.com/auth/spreadsheets.readonly",
      "https://www.googleapis.com/auth/drive.readonly"
    ]});
    const sheets=google.sheets({version:"v4",auth});
    const data=await sheets.spreadsheets.values.get({spreadsheetId:env("GOOGLE_SHEET_ID"),range:`${SHEET}!A1:E501`});
    const photos=parsePhotoRows(data.data.values || []);
    const imageId=String(req.query.imageId || "");
    if (!imageId) return res.status(200).json({photos});
    if (!/^[a-zA-Z0-9_-]{10,}$/.test(imageId) || !photos.some(p=>p.type==="drive" && p.fileId===imageId)) {
      return res.status(404).json({error:"Fotografia no autorizada"});
    }
    const drive=google.drive({version:"v3",auth});
    const meta=(await drive.files.get({fileId:imageId,fields:"id,mimeType,size"})).data;
    if (!/^image\/(jpeg|png|webp)$/.test(meta.mimeType || "") || Number(meta.size || 0)>8*1024*1024) {
      return res.status(415).json({error:"Formato no permitido o foto mayor a 8 MB"});
    }
    const response=await drive.files.get({fileId:imageId,alt:"media"},{responseType:"arraybuffer"});
    const bytes=Buffer.from(response.data);
    if (bytes.length>8*1024*1024) return res.status(413).json({error:"Imagen demasiado grande"});
    res.setHeader("Content-Type",meta.mimeType);res.setHeader("X-Content-Type-Options","nosniff");
    return res.status(200).send(bytes);
  } catch(error) {
    const code=error.statusCode || 500;
    if (code>=500) console.error("disponibilidad api:",error);
    return res.status(code).json({error:code>=500 ? "Error cargando catalogo de fotografias" : error.message});
  }
};
