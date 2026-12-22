const CATALOG_API_URL = "/api/catalogos";
const ALLOWED_EMAIL_DOMAINS = [
  "transportesttc.com.mx",
  "kananlogistic.com.mx",
];
const loginScreenEl = document.getElementById("loginScreen");
const mainAppEl = document.getElementById("mainApp");
const googleLoginBtn = document.getElementById("googleLoginBtn");
const loginStatusEl = document.getElementById("loginStatus");

const CATALOG_SHEET_NAMES = {
  tractores: "TRACTORES",
  remolques: "REMOLQUES",
  licencias: "LICENCIAS",
  marcas: "MARCAS",
};

const EMPRESA_LOGO_URL = "/assets/brand/logo-ttc.png";

const state = {
  tractores: new Map(),
  remolques: new Map(),
  operadores: new Map(),
  marcas: new Map(),
  catalogsLoaded: false,
};

const statusEl = document.getElementById("status");
const summaryEl = document.getElementById("summary");
const resultsEl = document.getElementById("results");
const individualResultEl = document.getElementById("individualResult");

const excelFileEl = document.getElementById("excelFile");
const processBtn = document.getElementById("processBtn");
const generarIndividualBtn = document.getElementById("generarIndividualBtn");

const operadorInput = document.getElementById("operadorInput");
const tractorInput = document.getElementById("tractorInput");
const remolqueInput = document.getElementById("remolqueInput");

const operadoresList = document.getElementById("operadoresList");
const tractoresList = document.getElementById("tractoresList");
const remolquesList = document.getElementById("remolquesList");

const buscadoresIndividuales = [
  window.ttcBuscadores.create({input: operadorInput, list: operadoresList, label: "Operadores"}),
  window.ttcBuscadores.create({input: tractorInput, list: tractoresList, label: "Tractores"}),
  window.ttcBuscadores.create({input: remolqueInput, list: remolquesList, label: "Remolques"}),
];

const btnVistaIndividual = document.getElementById("btnVistaIndividual");
const btnVistaMasiva = document.getElementById("btnVistaMasiva");
const btnVistaDisponibilidad = document.getElementById("btnVistaDisponibilidad");
const btnVistaCertificados = document.getElementById("btnVistaCertificados");
const btnVistaCruce = document.getElementById("btnVistaCruce");
const vistaIndividual = document.getElementById("vistaIndividual");
const vistaMasiva = document.getElementById("vistaMasiva");
const vistaDisponibilidad = document.getElementById("vistaDisponibilidad");

let operadorSeleccionadoValido = false;
let catalogsLoading = false;
let catalogsPromise = null;
let sessionEpoch = 0;

document.getElementById("btnVistaInicio").addEventListener("click", () => cambiarVista("inicio"));
document.querySelector(".app-brand").addEventListener("click", event => { event.preventDefault(); cambiarVista("inicio"); });
document.querySelectorAll("[data-view]").forEach(button => button.addEventListener("click", () => {
  ({individual:btnVistaIndividual,masiva:btnVistaMasiva,disponibilidad:btnVistaDisponibilidad,certificados:btnVistaCertificados,cruce:btnVistaCruce})[button.dataset.view].click();
}));
document.getElementById("mobileMenuBtn").addEventListener("click", event => {
  const open = document.getElementById("sidebar").classList.toggle("is-open");
  event.currentTarget.setAttribute("aria-expanded", String(open));
});
document.getElementById("downloadAllBtn").addEventListener("click", async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try { await window.ttcFichas.downloadAll(resultsEl); }
  catch (error) { setStatus(error.message, "error"); }
  finally { button.disabled = false; }
});

bloquearFormularioIndividual(true);

btnVistaIndividual.addEventListener("click", async () => {
  cambiarVista("individual");
  bloquearFormularioIndividual(true);

  try {
    await cargarCatalogosSiEsNecesario();
    bloquearFormularioIndividual(false);
  } catch (error) {
    console.error(error);
    resetVistaIndividualPorError();
    setStatus(`Error cargando catálogos: ${error.message}`, "error");
  }
});

btnVistaMasiva.addEventListener("click", async () => {
  cambiarVista("masiva");

  try {
    await cargarCatalogosSiEsNecesario();
  } catch (error) {
    console.error(error);
    cambiarVista(null);
    setStatus(`Error cargando catálogos: ${error.message}`, "error");
  }
});

btnVistaDisponibilidad.addEventListener("click", () => cambiarVista("disponibilidad"));
btnVistaCertificados.addEventListener("click", () => cambiarVista("certificados"));
btnVistaCruce.addEventListener("click", () => cambiarVista("cruce"));

// Reutiliza el catálogo autenticado; nunca publica los datos en archivos estáticos.
window.ttcCatalogos = {
  async getRemolques() {
    const epoch = sessionEpoch;
    if (!isAllowedCompanyUser(window.ttcAuth?.auth?.currentUser)) throw new Error("Inicia sesión con tu cuenta de la empresa.");
    await cargarCatalogosSiEsNecesario();
    if (epoch !== sessionEpoch || !isAllowedCompanyUser(window.ttcAuth?.auth?.currentUser)) throw new Error("La sesión cambió. Vuelve a abrir Certificados.");
    return Array.from(state.remolques.values(), row => ({economico: row.economico, placas: row.placas, marca: row.marca, modelo: row.modelo}));
  }
};

processBtn.addEventListener("click", processExcelFile);
generarIndividualBtn.addEventListener("click", generarFichaIndividual);

operadorInput.addEventListener("change", () => {
  const valor = operadorInput.value.trim();

  const existe =
    state.operadores.has(normalizeKey(valor)) ||
    state.operadores.has(normalizeKey(stripPrefix(valor)));

  operadorSeleccionadoValido = existe;
});
operadorInput.addEventListener("input", () => { operadorSeleccionadoValido = false; });

window.addEventListener("load", iniciarAutenticacion);

async function iniciarAutenticacion() {
  try {
    if (!window.ttcAuth) {
      throw new Error("Firebase Auth no esta disponible en window.ttcAuth");
    }

    if (!loginScreenEl || !mainAppEl || !googleLoginBtn || !loginStatusEl) {
      throw new Error("Faltan elementos de login en el HTML");
    }

    const { auth, provider, signInWithPopup, onAuthStateChanged, signOut } = window.ttcAuth;
    document.getElementById("logoutBtn").addEventListener("click", async event => {
      const button = event.currentTarget;
      button.disabled = true;
      try { await signOut(auth); }
      catch (error) { setStatus("No se pudo cerrar sesión. Inténtalo de nuevo.", "error"); }
      finally { button.disabled = false; }
    });

    googleLoginBtn.addEventListener("click", async () => {
  try {
    googleLoginBtn.disabled = true;
    loginStatusEl.textContent = "Abriendo Google...";
    await signInWithPopup(auth, provider);
  } catch (error) {
    console.error("Firebase login error:", error);
    loginStatusEl.textContent =
      `No se pudo iniciar sesión: ${error.code || "sin-codigo"} | ${error.message || "sin-mensaje"}`;
  } finally {
    googleLoginBtn.disabled = false;
  }
});

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        if (!isAllowedCompanyUser(user)) {
          loginScreenEl.style.display = "flex";
          mainAppEl.style.display = "none";
          loginStatusEl.textContent =
            `Acceso permitido solo para correos: ${formatAllowedDomains()}.`;
          await signOut(auth);
          return;
        }

        loginScreenEl.style.display = "none";
        mainAppEl.style.display = "grid";
        document.getElementById("userEmail").textContent = user.email;
        cambiarVista("inicio");
        setStatus(`Sesión iniciada: ${user.email}`, "ok");
      } else {
        loginScreenEl.style.display = "flex";
        mainAppEl.style.display = "none";
        loginStatusEl.textContent = "";
        limpiarSesion();
      }
    });
  } catch (error) {
    console.error(error);
    if (loginStatusEl) {
      loginStatusEl.textContent = "Error inicializando autenticación.";
    }
  }
}

function isAllowedCompanyUser(user) {
  const email = String(user?.email || "").trim().toLowerCase();
  return ALLOWED_EMAIL_DOMAINS.some(domain => email.endsWith(`@${domain}`));
}

function formatAllowedDomains() {
  return ALLOWED_EMAIL_DOMAINS.map(domain => `@${domain}`).join(", ");
}

function cambiarVista(vista) {
  const esIndividual = vista === "individual";
  const esMasiva = vista === "masiva";
  const esDisponibilidad = vista === "disponibilidad";
  const esCertificados = vista === "certificados";
  const esCruce = vista === "cruce";
  const esInicio = !vista || vista === "inicio";
  document.getElementById("vistaInicio").classList.toggle("active", esInicio);
  document.getElementById("btnVistaInicio").classList.toggle("active", esInicio);
  document.getElementById("viewTitle").textContent = esIndividual ? "Ficha individual" : esMasiva ? "Carga masiva" : esDisponibilidad ? "Anuncio de disponibilidad" : esCertificados ? "Certificado de limpieza" : esCruce ? "Ficha de cruce" : "Inicio";
  document.getElementById("sidebar").classList.remove("is-open");
  document.getElementById("mobileMenuBtn").setAttribute("aria-expanded", "false");

  vistaIndividual.classList.toggle("active", esIndividual);
  vistaMasiva.classList.toggle("active", esMasiva);
  vistaDisponibilidad.classList.toggle("active", esDisponibilidad);
  document.getElementById("vistaCertificados").classList.toggle("active", esCertificados);
  document.getElementById("vistaCruce").classList.toggle("active", esCruce);

  btnVistaIndividual.classList.toggle("active", esIndividual);
  btnVistaMasiva.classList.toggle("active", esMasiva);
  btnVistaDisponibilidad.classList.toggle("active", esDisponibilidad);
  btnVistaCertificados.classList.toggle("active", esCertificados);
  btnVistaCruce.classList.toggle("active", esCruce);
  document.querySelectorAll(".main-menu .menu-btn").forEach(button => {
    if (button.classList.contains("active")) {
      button.setAttribute("aria-current", "page");
      const group = button.closest(".menu-group");
      if (group) group.open = true;
    } else button.removeAttribute("aria-current");
  });
  document.querySelectorAll(".menu-group").forEach(group => {
    group.classList.toggle("has-active", Boolean(group.querySelector(".menu-btn.active")));
  });
}

function limpiarSesion() {
  sessionEpoch++;
  state.tractores.clear(); state.remolques.clear(); state.operadores.clear(); state.marcas.clear();
  state.catalogsLoaded = false;
  catalogsPromise = null; catalogsLoading = false;
  window.ttcFichas.clear();
  resultsEl.replaceChildren(); individualResultEl.replaceChildren(); summaryEl.replaceChildren();
  operadoresList.replaceChildren(); tractoresList.replaceChildren(); remolquesList.replaceChildren();
  operadorInput.value = ""; tractorInput.value = ""; remolqueInput.value = ""; excelFileEl.value = "";
  operadorSeleccionadoValido = false;
  document.getElementById("userEmail").textContent = "";
  document.getElementById("downloadAllBtn").hidden = true;
  bloquearFormularioIndividual(true);
  cambiarVista("inicio");
  window.dispatchEvent(new Event("ttc:signout"));
}

function bloquearFormularioIndividual(bloquear) {
  buscadoresIndividuales.forEach(buscador => buscador.setDisabled(bloquear));
  generarIndividualBtn.disabled = bloquear;
}

function resetVistaIndividualPorError() {
  cambiarVista(null);
  bloquearFormularioIndividual(true);

  operadorInput.value = "";
  tractorInput.value = "";
  remolqueInput.value = "";
  operadorInput.readOnly = false;
  operadorSeleccionadoValido = false;

  individualResultEl.innerHTML = "";
  btnVistaIndividual.blur();
  btnVistaMasiva.blur();
}

function setStatus(message, type = "") {
  statusEl.textContent = message;
  statusEl.className = `workspace-status ${type}`;
}

function normalizeHeader(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function normalizeKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

function titleCase(text) {
  return String(text || "")
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function stripPrefix(raw) {
  return String(raw || "").replace(/^\d+\s*-\s*/, "").trim();
}

function formatOperatorFromSystem(raw) {
  if (!raw) return "";

  const clean = stripPrefix(raw);
  const parts = clean.split(/\s+/).filter(Boolean);

  if (parts.length >= 4) {
    const apellidos = parts.slice(0, 2);
    const nombres = parts.slice(2);
    return titleCase([...nombres, ...apellidos].join(" "));
  }

  return titleCase(clean);
}

function getFirst(row, keys) {
  for (const key of keys) {
    const normalized = normalizeHeader(key);
    if (row[normalized] !== undefined && row[normalized] !== null && row[normalized] !== "") {
      return row[normalized];
    }
  }
  return "";
}

function sheetToRowsWithHeaderRow(workbook, sheetName, headerRowIndexZeroBased) {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`No se encontró la hoja "${sheetName}"`);
  }

  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: "",
    raw: false
  });

  const headers = (matrix[headerRowIndexZeroBased] || []).map(normalizeHeader);
  const dataRows = matrix.slice(headerRowIndexZeroBased + 1);

  return dataRows.map(row => {
    const out = {};
    headers.forEach((header, index) => {
      if (header) {
        out[header] = row[index] ?? "";
      }
    });
    return out;
  });
}

function rowsFromApiSheet(matrix, headerRowIndexZeroBased) {
  const headers = (matrix?.[headerRowIndexZeroBased] || []).map(normalizeHeader);
  const dataRows = (matrix || []).slice(headerRowIndexZeroBased + 1);

  return dataRows.map(row => {
    const out = {};
    headers.forEach((header, index) => {
      if (header) {
        out[header] = row[index] ?? "";
      }
    });
    return out;
  });
}

function convertGoogleDriveImageUrl(url) {
  const text = String(url || "").trim();

  if (!text) return "";

  if (text.includes("drive.google.com/thumbnail")) {
    return text;
  }

  const fileMatch = text.match(/\/file\/d\/([^/]+)/i);
  if (fileMatch) {
    const fileId = fileMatch[1];
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
  }

  const idMatch = text.match(/[?&]id=([^&]+)/i);
  if (idMatch) {
    const fileId = idMatch[1];
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
  }

  return text;
}

async function cargarCatalogosSiEsNecesario() {
  if (state.catalogsLoaded) return;
  if (catalogsLoading) return ensureCatalogsLoaded();

  catalogsLoading = true;

  try {
    setStatus("Cargando catálogos...", "muted-status");
    await ensureCatalogsLoaded();
    setStatus("Listo.", "ok");
  } finally {
    catalogsLoading = false;
  }
}

async function ensureCatalogsLoaded() {
  if (state.catalogsLoaded) return;
  if (catalogsPromise) return catalogsPromise;
  const pending = readCatalogs();
  catalogsPromise = pending;
  try { return await pending; }
  finally { if (catalogsPromise === pending) catalogsPromise = null; }
}

async function readCatalogs() {
  const epoch = sessionEpoch;

  const user = window.ttcAuth?.auth?.currentUser;
  if (!user) {
    throw new Error("Sesion expirada. Inicia sesion de nuevo.");
  }

  const token = await user.getIdToken();
  const response = await fetch(CATALOG_API_URL, {
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const payload = await response.json().catch(() => null);
  if (epoch !== sessionEpoch || window.ttcAuth?.auth?.currentUser !== user) throw new Error("Sesión finalizada.");
  if (!response.ok) {
    throw new Error(payload?.error || "No se pudieron cargar los catalogos");
  }

  const sheets = payload?.sheets || {};

  const tractoresRows = rowsFromApiSheet(sheets[CATALOG_SHEET_NAMES.tractores], 0);
  const remolquesRows = rowsFromApiSheet(sheets[CATALOG_SHEET_NAMES.remolques], 0);
  const licenciasRows = rowsFromApiSheet(sheets[CATALOG_SHEET_NAMES.licencias], 0);
  const marcasRows = rowsFromApiSheet(sheets[CATALOG_SHEET_NAMES.marcas], 0);

  state.tractores.clear();
  state.remolques.clear();
  state.operadores.clear();
  state.marcas.clear();

  for (const row of tractoresRows) {
    const eco = String(
      getFirst(row, ["N° ECO", "NO ECO", "N ECO", "ECO", "ECONOMICO", "N° ECO PLACAS"])
    ).trim();

    if (!eco) continue;

    state.tractores.set(eco, {
      economico: eco,
      placas: getFirst(row, ["PLACAS", "PLACA"]),
      marca: getFirst(row, ["MARCA"]),
      modelo: getFirst(row, ["MODELO", "AÑO", "ANO"]),
      serie: getFirst(row, ["SERIE"]),
    });
  }

  for (const row of remolquesRows) {
    const eco = String(
      getFirst(row, ["N° ECO", "NO ECO", "N ECO", "ECO", "ECONOMICO"])
    ).trim();

    if (!eco) continue;

    state.remolques.set(eco, {
      economico: eco,
      placas: getFirst(row, ["PLACAS", "PLACA"]),
      placasAmericanas: getFirst(row, ["PLACAS AMERICANAS", "PLACAS USA"]),
      marca: getFirst(row, ["MARCA"]),
      modelo: getFirst(row, ["MODELO", "AÑO", "ANO"]),
      serie: getFirst(row, ["SERIE", "POLIZAS"]),
    });
  }

  for (const row of licenciasRows) {
    const nombreSistema = String(
      getFirst(row, ["NOMBRE ZAM", "OPERADOR", "NOMBRE"])
    ).trim();

    if (!nombreSistema) continue;

    const operadorData = {
      nombreSistema,
      nombreBonito: String(
        getFirst(row, ["OPERADOR", "NOMBRE"])
      ).trim() || formatOperatorFromSystem(nombreSistema),
      licencia: String(
        getFirst(row, ["NO. LICENCIA", "NO LICENCIA", "LICENCIA"])
      ).trim(),
      celular: String(
        getFirst(row, ["CELULAR", "CONTACTO", "TELEFONO"])
      ).trim(),
      imagen: convertGoogleDriveImageUrl(
        String(getFirst(row, ["IMAGEN", "FOTO"])).trim()
      ),
    };

    state.operadores.set(normalizeKey(nombreSistema), operadorData);
    state.operadores.set(normalizeKey(stripPrefix(nombreSistema)), operadorData);
  }

  for (const row of marcasRows) {
    const marca = normalizeKey(getFirst(row, ["MARCA"]));
    if (!marca) continue;

    state.marcas.set(marca, {
      marca,
      imagen: getFirst(row, ["IMAGEN", "FOTO"]),
    });
  }

  state.catalogsLoaded = true;
  llenarListasIndividuales();
  setStatus("Catálogos cargados correctamente.", "ok");
}

function llenarListasIndividuales() {
  operadoresList.innerHTML = "";
  tractoresList.innerHTML = "";
  remolquesList.innerHTML = "";

  const operadoresUnicos = new Map();

  for (const [, op] of state.operadores) {
    const key = normalizeKey(op.nombreSistema);
    if (!operadoresUnicos.has(key)) {
      operadoresUnicos.set(key, op);
    }
  }

  for (const [, op] of operadoresUnicos) {
    const option = document.createElement("option");
    option.value = op.nombreSistema;
    option.label = `${op.nombreBonito} | ${op.nombreSistema}`;
    operadoresList.appendChild(option);
  }

  for (const [eco, tractor] of state.tractores) {
    const option = document.createElement("option");
    option.value = eco;
    option.label = `${eco} | ${tractor.marca} | ${tractor.placas}`;
    tractoresList.appendChild(option);
  }

  for (const [eco, remolque] of state.remolques) {
    const option = document.createElement("option");
    option.value = eco;
    option.label = `${eco} | ${remolque.marca} | ${remolque.placas}`;
    remolquesList.appendChild(option);
  }
}

async function processExcelFile() {
  const epoch = sessionEpoch;
  try {
    processBtn.disabled = true;
    await ensureCatalogsLoaded();

    const file = excelFileEl.files[0];
    if (!file) {
      alert("Selecciona un archivo Excel.");
      return;
    }

    setStatus("Leyendo Excel de carga masiva...", "muted-status");
    window.ttcFichas.release(resultsEl);
    summaryEl.innerHTML = "";
    document.getElementById("downloadAllBtn").hidden = true;

    const buffer = await file.arrayBuffer();
    if (epoch !== sessionEpoch) return;
    const workbook = XLSX.read(buffer, { type: "array" });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];

    const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

    const rows = rawRows.map(row => {
      const out = {};
      Object.keys(row).forEach(key => {
        out[normalizeHeader(key)] = row[key];
      });
      out.__RAW_VALUES = Object.values(row);
      return out;
    });

    let canceladas = 0;
    let incompletas = 0;
    const usableRows = rows.filter(row => {
      const estatus = normalizeHeader(row["ESTATUS"] || "");
      if (estatus === "CANCELADA" || estatus === "CANCELADO") { canceladas++; return false; }
      const operador = String(row["OPERADOR"] || "").trim();
      const unidad = String(row["UNIDAD"] || row["TRACTOR"] || "").trim();
      if (!operador || !unidad) { incompletas++; return false; }
      return true;
    });

    const cards = usableRows.map(buildCardData);
    await renderGroupedCardsByClient(cards, resultsEl);
    if (epoch !== sessionEpoch) return;
    document.getElementById("downloadAllBtn").hidden = cards.length === 0;


    setStatus(`Se procesaron ${cards.length} filas.`, "ok");
    summaryEl.innerHTML =
      `Fichas generadas: <strong>${cards.length}</strong> · ` +
      `Canceladas omitidas: <strong>${canceladas}</strong> · ` +
      `Sin operador o unidad: <strong>${incompletas}</strong> · ` +
      `Clientes detectados: <strong>${new Set(cards.map(c => c.cliente)).size}</strong>`;
  } catch (error) {
    console.error(error);
    if (epoch === sessionEpoch) setStatus(`Error procesando el Excel: ${error.message}`, "error");
  } finally {
    processBtn.disabled = false;
  }
}

async function generarFichaIndividual() {
  const epoch = sessionEpoch;
  try {
    generarIndividualBtn.disabled = true;
    await ensureCatalogsLoaded();

    const rawOperator = String(operadorInput.value || "").trim();
    const tractorEco = String(tractorInput.value || "").trim();
    const remolqueEco = String(remolqueInput.value || "").trim();

    if (!rawOperator || !tractorEco) {
      alert("Selecciona al menos operador y tractor.");
      return;
    }

    if (!state.operadores.has(normalizeKey(rawOperator)) && !state.operadores.has(normalizeKey(stripPrefix(rawOperator)))) {
      alert("Selecciona un operador válido de la lista.");
      return;
    }

    const row = {
      OPERADOR: rawOperator,
      UNIDAD: tractorEco,
      "REMOLQUE 1": remolqueEco,
      CLIENTE: "Ficha individual",
      __RAW_VALUES: [],
    };

    const card = buildCardData(row);
    await renderCards([card], individualResultEl);
    if (epoch !== sessionEpoch) return;

    setStatus("Ficha individual generada.", "ok");
  } catch (error) {
    console.error(error);
    if (epoch === sessionEpoch) setStatus(`Error generando ficha individual: ${error.message}`, "error");
  } finally {
    generarIndividualBtn.disabled = false;
  }
}

function getClienteFromRow(row) {
  const clientePorNombre = String(
    getFirst(row, ["CLIENTE", "CLIENTE 1", "RAZON SOCIAL", "RAZÓN SOCIAL"])
  ).trim();

  if (clientePorNombre) return clientePorNombre;

  const rawValues = Array.isArray(row.__RAW_VALUES) ? row.__RAW_VALUES : [];
  const columnaC = String(rawValues[2] || "").trim();

  return columnaC || "Sin cliente";
}

function buildCardData(row) {
  const rawOperator = String(row["OPERADOR"] || "").trim();
  const tractorEco = String(row["UNIDAD"] || row["TRACTOR"] || "").trim();
  const remolqueEco = String(row["REMOLQUE 1"] || row["REMOLQUE"] || "").trim();
  const cliente = getClienteFromRow(row);

  const operador =
    state.operadores.get(normalizeKey(rawOperator)) ||
    state.operadores.get(normalizeKey(stripPrefix(rawOperator))) ||
    null;

  const tractorMatch = state.tractores.get(tractorEco) || null;
  const remolqueMatch = remolqueEco ? state.remolques.get(remolqueEco) || null : null;

  const nombreBonito =
    operador?.nombreBonito ||
    formatOperatorFromSystem(rawOperator) ||
    "Sin operador";

  const operatorPhoto =
    isDirectImageUrl(operador?.imagen)
      ? operador.imagen
      : "/assets/brand/sin-foto.svg";

  const truckBrand = normalizeKey(tractorMatch?.marca || "");
  const marcaMatch = state.marcas.get(truckBrand) || null;

  const truckImage = marcaMatch?.imagen
    ? convertGoogleDriveImageUrl(marcaMatch.imagen)
    : "";

  return {
    cliente,
    operador: nombreBonito,
    licencia: operador?.licencia || "Sin dato",
    contacto: operador?.celular || "Sin dato",

    tractorEco,
    tractorMarca: tractorMatch?.marca || "Sin dato",
    tractorPlacas: tractorMatch?.placas || "Sin dato",
    tractorModelo: tractorMatch?.modelo || "Sin dato",

    remolqueEco: remolqueEco || "Sin remolque",
    remolqueMarca: remolqueMatch?.marca || "Sin dato",
    remolquePlacas: remolqueMatch?.placas || "Sin dato",
    remolqueModelo: remolqueMatch?.modelo || "Sin dato",

    operatorPhoto,
    truckImage,
    companyLogo: EMPRESA_LOGO_URL,
  };
}

function isDirectImageUrl(value) {
  return /^https?:\/\//i.test(String(value || "").trim());
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function renderGroupedCardsByClient(cards, targetEl) {
  return window.ttcFichas.renderGrouped(cards, targetEl, renderCardMarkup);
}

async function renderCards(cards, targetEl) {
  return window.ttcFichas.render(cards, targetEl, renderCardMarkup);
}

function renderCardMarkup(card) {
  return `
    <div class="card-shell">
      <div class="card-scale-wrap">
        <div class="card">
          <div class="card-grid">
            <div class="card-left">
              <div class="foto-frame">
                <img class="foto" src="${escapeHtml(card.operatorPhoto)}" alt="Operador">
              </div>

              <div class="logo-box">
                <img class="logo-empresa" src="${escapeHtml(card.companyLogo)}" alt="Logo empresa">
              </div>
            </div>

            <div class="card-right">
              <div class="hero">
                <div class="hero-info">
                  <h2 class="nombre">${escapeHtml(card.operador)}</h2>
                  <div class="hero-lines">
                    <p class="hero-line"><span class="label">Licencia:</span> ${escapeHtml(card.licencia)}</p>
                    <p class="hero-line"><span class="label">Contacto:</span> ${escapeHtml(card.contacto)}</p>
                  </div>
                </div>

                <div class="hero-truck">
                  ${card.truckImage ? `<img class="camion" src="${escapeHtml(card.truckImage)}" alt="Camión">` : ""}
                </div>
              </div>

              <div class="info-grid">
                <div class="block">
                  <div class="block-title">Tractor</div>
                  <p class="linea"><span class="muted">Económico:</span> ${escapeHtml(card.tractorEco)}</p>
                  <p class="linea"><span class="muted">Marca:</span> ${escapeHtml(card.tractorMarca)}</p>
                  <p class="linea"><span class="muted">Placas:</span> ${escapeHtml(card.tractorPlacas)}</p>
                  <p class="linea"><span class="muted">Modelo:</span> ${escapeHtml(card.tractorModelo)}</p>
                </div>

                <div class="block">
                  <div class="block-title">Remolque</div>
                  <p class="linea"><span class="muted">Económico:</span> ${escapeHtml(card.remolqueEco)}</p>
                  <p class="linea"><span class="muted">Marca:</span> ${escapeHtml(card.remolqueMarca)}</p>
                  <p class="linea"><span class="muted">Placas:</span> ${escapeHtml(card.remolquePlacas)}</p>
                  <p class="linea"><span class="muted">Modelo:</span> ${escapeHtml(card.remolqueModelo)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
