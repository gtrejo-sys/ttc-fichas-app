/* TTC | Anuncios de disponibilidad - Catalogo controlado desde Google Sheets. */
(() => {
  "use strict";
  // La foto incorporada participa solo cuando está activa en el catálogo.
  const BUILTIN_PHOTO = { src: "/assets/disponibilidad/principal-2026-12-11.png" };
  const DEFAULT_LOGO = "data:image/png;base64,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";
  const ui = {
    catalog: document.getElementById("disponibilidadCatalogo"),
    preview: document.getElementById("disponibilidadFotoPreview"),
    previewEmpty: document.getElementById("disponibilidadFotoVacia"),
    previewCaption: document.getElementById("disponibilidadFotoNombre"),
    rows: document.getElementById("disponibilidadRenglones"),
    generate: document.getElementById("generarDisponibilidadBtn"),
    result: document.getElementById("disponibilidadResultado"),
    canvas: document.getElementById("disponibilidadCanvas"),
    download: document.getElementById("descargarDisponibilidadBtn"),
    status: document.getElementById("disponibilidadStatus"),
    catalogStatus: document.getElementById("disponibilidadCatalogStatus"),
  };
  const missing = Object.entries(ui).filter(([,el]) => !el).map(([k]) => k);
  if (missing.length) {
    console.error("TTC disponibilidad: faltan elementos HTML", missing);
    const notice = document.getElementById("disponibilidadInitNotice");
    if (notice) notice.textContent = "No se pudo iniciar el formulario. Faltan elementos de la interfaz.";
    return;
  }
  let photos = [];
  let selectedPhoto = null;
  let generated = false;
  let catalogLoading = false;
  let loadedPhotoUrls = [];
  let authVersion = 0;
  window.addEventListener("ttc:signout", () => {
    authVersion++;
    loadedPhotoUrls.forEach(url => URL.revokeObjectURL(url)); loadedPhotoUrls = [];
    photos = []; selectedPhoto = null;
    generated = false; ui.result.hidden = true; ui.generate.disabled = true;
    ui.canvas.width = 1122; ui.canvas.height = 1402;
    ui.rows.replaceChildren(); addInput(); renderPhotoCatalog();
    ui.catalogStatus.textContent = "Inicia sesión para cargar el catálogo.";
    ui.status.textContent = "";
  });

  function status(message, kind = "") { ui.status.textContent = message; ui.status.className = kind; }
  function invalidatePreview() { generated = false; ui.result.hidden = true; }
  function randomPhoto(items) {
    return items.length ? items[Math.floor(Math.random() * items.length)] : null;
  }

  function renderPhotoCatalog(focusSelection = false) {
    ui.preview.hidden = !selectedPhoto;
    ui.previewEmpty.hidden = !!selectedPhoto;
    ui.previewCaption.textContent = selectedPhoto?.title || "";
    if (selectedPhoto) {
      ui.preview.src = selectedPhoto.src;
      ui.preview.alt = selectedPhoto.title;
    } else {
      ui.preview.removeAttribute("src");
      ui.preview.alt = "";
    }
    ui.catalog.replaceChildren();
    let activeButton = null;
    photos.forEach(item => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "disponibilidad-photo-choice" + (selectedPhoto?.id === item.id ? " active" : "");
      button.setAttribute("aria-pressed", String(selectedPhoto?.id === item.id));
      button.setAttribute("aria-label", item.title);
      button.title = item.title;
      if (selectedPhoto?.id === item.id) activeButton = button;
      const photo = document.createElement("img");
      photo.src = item.src;
      photo.alt = "";
      const caption = document.createElement("span");
      caption.textContent = item.title;
      button.append(photo, caption);
      button.addEventListener("click", () => {
        selectedPhoto = item;
        renderPhotoCatalog(true);
        invalidatePreview();
        status("Fotografia seleccionada. Escribe las ubicaciones y genera el anuncio.");
      });
      ui.catalog.append(button);
    });
    if (activeButton) {
      activeButton.scrollIntoView({block: "nearest", inline: "nearest"});
      if (focusSelection) activeButton.focus({preventScroll: true});
    }
  }

  function addInput(initialText = "") {
    const row = document.createElement("div"); row.className = "disponibilidad-row";
    const input = document.createElement("input");
    input.type = "text"; input.maxLength = 90;
    input.placeholder = "Escribe una ubicacion";
    input.setAttribute("aria-label", "Ubicacion disponible");
    input.value = initialText;
    const remove = document.createElement("button");
    remove.type = "button"; remove.className = "disponibilidad-remove";
    remove.textContent = "×";
    remove.title = "Quitar renglon"; remove.setAttribute("aria-label", "Quitar renglon");
    row.append(input, remove); ui.rows.append(row);
    input.addEventListener("input", () => {
      invalidatePreview();
      if (ui.rows.lastElementChild === row && input.value.trim()) addInput();
    });
    remove.addEventListener("click", () => {
      row.remove();
      if (!ui.rows.children.length || ui.rows.lastElementChild.querySelector("input").value.trim()) addInput();
      invalidatePreview();
    });
    return row;
  }
  function getLocations() {
    return [...ui.rows.querySelectorAll("input")]
      .map(input => input.value.trim().replace(/\s+/g," ").toLocaleUpperCase("es-MX"))
      .filter(Boolean);
  }

  async function loadCatalog() {
    if (catalogLoading) return;
    const user = window.ttcAuth?.auth?.currentUser;
    if (!user) { ui.catalogStatus.textContent = "Inicia sesión para cargar las fotografías."; return; }
    const version = authVersion;
    const previousUrls = loadedPhotoUrls;
    const nextUrls = [];
    let committed = false;
    catalogLoading = true;
    ui.generate.disabled = true;
    invalidatePreview();
    ui.catalogStatus.textContent = "Actualizando catalogo autorizado...";
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/disponibilidad", {
        headers: {Authorization: `Bearer ${token}`}, cache: "no-store"
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const payload = await response.json();
      if (version !== authVersion) return;
      const candidates = (Array.isArray(payload.photos) ? payload.photos : []).slice(0, 30);
      const next = [];
      const failedPhotos = [];
      for (const candidate of candidates) {
        let src = "";
        if (candidate.type === "builtin") {
          src = BUILTIN_PHOTO.src;
        } else if (candidate.type === "local" && /^assets\/disponibilidad\/[a-zA-Z0-9_.-]+$/.test(candidate.path || "")) {
          src = "/" + candidate.path;
        } else if (candidate.type === "drive" && /^[a-zA-Z0-9_-]{10,}$/.test(candidate.fileId || "")) {
          try {
            const imageResponse = await fetch("/api/disponibilidad?imageId="+encodeURIComponent(candidate.fileId), {
              headers: {Authorization: `Bearer ${token}`}, cache: "no-store"
            });
            if (!imageResponse.ok) {
              const details = await imageResponse.json().catch(() => ({}));
              throw new Error(details.error || "HTTP "+imageResponse.status);
            }
            const blob = await imageResponse.blob();
            if (version !== authVersion) return;
            const imageUrl = URL.createObjectURL(blob);
            try { await loadImage(imageUrl); }
            catch (error) { URL.revokeObjectURL(imageUrl); throw error; }
            src = imageUrl;
            nextUrls.push(src);
          } catch (error) {
            console.warn("No se pudo leer la imagen autorizada", candidate.id, error);
            failedPhotos.push(`${candidate.title || candidate.id}: ${error.message}`);
            continue;
          }
        }
        if (candidate.id === "ttc-principal" && candidate.path === "assets/disponibilidad/camion-ttc.webp") src = BUILTIN_PHOTO.src;
        if (src) {
          try { await loadImage(src); }
          catch (error) { failedPhotos.push(`${candidate.title || candidate.id}: ${error.message}`); continue; }
          next.push({id: String(candidate.id), title: String(candidate.title || "Foto TTC"), src});
        }
      }
      if (version !== authVersion) return;
      photos = next;
      loadedPhotoUrls = nextUrls;
      committed = true;
      previousUrls.forEach(url => URL.revokeObjectURL(url));
      selectedPhoto = randomPhoto(photos);
      renderPhotoCatalog();
      invalidatePreview();
      ui.generate.disabled = !selectedPhoto;
      ui.catalogStatus.textContent = photos.length
        ? `${photos.length} fotografía(s) autorizada(s). Selección inicial al azar; puedes elegir otra.`
        : "No hay fotografias activas y validas en Google Sheets. Solicita al administrador que active alguna.";
      if (failedPhotos.length) {
        ui.catalogStatus.textContent += ` No se pudieron cargar ${failedPhotos.length} foto(s). ${failedPhotos.join("; ")}`;
      }
    } catch(error) {
      if (version !== authVersion) return;
      console.warn("No se pudo actualizar el catalogo de disponibilidad", error);
      selectedPhoto = randomPhoto(photos);
      renderPhotoCatalog();
      ui.catalogStatus.textContent = photos.length
        ? "No se pudo actualizar el catálogo. Puedes usar las fotografías ya cargadas o volver a abrir esta sección para reintentar."
        : "No se pudo consultar Google Sheets. Vuelve a abrir esta sección para reintentar.";
    } finally {
      if (!committed) nextUrls.forEach(url => URL.revokeObjectURL(url));
      catalogLoading = false;
      ui.generate.disabled = !selectedPhoto;
    }
  }

  function roundedRect(ctx, x, y, w, h, r) {
    const radius = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  function drawStripe(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.55, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w * 0.45, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    ctx.fill();
  }

  function fitText(ctx, text, maxWidth, baseSize, minSize = 24, weight = 900) {
    let size = baseSize;
    while (size > minSize) {
      ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 1;
    }
    ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
    return size;
  }

  function drawCover(ctx, image, x, y, w, h) {
    const sourceAspect = image.width / image.height;
    const frameAspect = w / h;
    let sx = 0, sy = 0, sw = image.width, sh = image.height;
    if (sourceAspect > frameAspect) {
      sw = image.height * frameAspect;
      sx = (image.width - sw) / 2;
    } else {
      sh = image.width / frameAspect;
      sy = (image.height - sh) / 2;
    }
    ctx.drawImage(image, sx, sy, sw, sh, x, y, w, h);
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`No se pudo cargar la imagen: ${src}`));
      image.src = src;
    });
  }

  // Copo del archivo original LOGOTTC.PNG: se conserva su forma y proporción.
  function drawCompleteSnowflake(ctx, logo, centerX, centerY, width) {
    const sx = 140, sy = 11, sw = 50, sh = 49;
    const height = width * sh / sw;
    ctx.drawImage(logo, sx, sy, sw, sh,
      centerX - width / 2, centerY - height / 2, width, height);
  }

  async function drawPoster(locations, version) {
    const [photo, logo] = await Promise.all([
      loadImage(selectedPhoto.src),
      loadImage(DEFAULT_LOGO),
    ]);
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    if (version !== authVersion) throw new Error("Sesión finalizada.");

    const W = 1122;
    const H = 1402 + (locations.length - 2) * 112;
    const ctx = ui.canvas.getContext("2d");
    ui.canvas.width = W;
    ui.canvas.height = H;

    // Fondo azul marino y reflejos suaves.
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#0e1b36");
    bg.addColorStop(0.48, "#07132f");
    bg.addColorStop(1, "#03102b");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(110, 0, 80, 180, 0, 820);
    glow.addColorStop(0, "rgba(21,37,70,.3)");
    glow.addColorStop(1, "rgba(21,37,70,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, 850);

    // Encabezado: marco, logo y titular.
    roundedRect(ctx, 35, 37, 1051, 244, 27);
    ctx.fillStyle = "rgba(1,8,20,.52)";
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#495a79";
    ctx.stroke();

    // Logo original completo: solo se recortan los márgenes transparentes.
    // Una sola escala conserva la alineación oficial del copo sobre la T.
    ctx.drawImage(logo, 30, 11, 247, 172,
      97.5, 97, 195, 172 * 195 / 247);
    ctx.beginPath();
    ctx.moveTo(355, 70);
    ctx.lineTo(355, 247);
    ctx.strokeStyle = "#6d7790";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    fitText(ctx, "UNIDADES", 530, 72, 55);
    ctx.fillText("UNIDADES", 411, 126);
    fitText(ctx, "DISPONIBLES", 615, 73, 51);
    ctx.fillText("DISPONIBLES", 411, 193);
    ctx.fillStyle = "#e10600";
    ctx.fillRect(410, 213, 7, 34);
    ctx.fillStyle = "#d5d7dc";
    fitText(ctx, "CAJAS REFRIGERADAS DE 53 PIES", 613, 32, 24, 800);
    ctx.fillText("CAJAS REFRIGERADAS DE 53 PIES", 438, 243);

    // Remates tricolores del encabezado.
    drawStripe(ctx, 926, -17, 100, 120, "#23416f");
    drawStripe(ctx, 969, -19, 106, 118, "#e4212b");
    drawStripe(ctx, 1015, -21, 91, 106, "#f1f2f1");

    // Fotografía central con esquinas redondeadas.
    ctx.save();
    roundedRect(ctx, 35, 302, 1051, 604, 25);
    ctx.clip();
    drawCover(ctx, photo, 35, 302, 1051, 604);
    ctx.restore();
    roundedRect(ctx, 35, 302, 1051, 604, 25);
    ctx.strokeStyle = "rgba(219,230,245,.7)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Bloque de ubicaciones: crece en altura sin deformar los renglones.
    const panelY = 926;
    const panelBottom = 1235 + (locations.length - 2) * 112;
    roundedRect(ctx, 35, panelY, 1051, panelBottom - panelY, 26);
    ctx.fillStyle = "rgba(0,7,24,.42)";
    ctx.fill();
    ctx.strokeStyle = "#51607b";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#b5b8c4";
    fitText(ctx, "DISPONIBILIDAD EN", 800, 33, 28, 800);
    ctx.fillText("DISPONIBILIDAD EN", 79, 977);

    locations.forEach((location, index) => {
      const y = 1001 + index * 112;
      roundedRect(ctx, 66, y, 967, 94, 20);
      ctx.fillStyle = "rgba(0,8,22,.35)";
      ctx.fill();
      ctx.strokeStyle = "#495873";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "#e10600";
      ctx.fillRect(102, y + 18, 9, 58);
      ctx.fillStyle = "#ffffff";
      fitText(ctx, location, 855, 57, 18, 900);
      ctx.fillText(location, 143, y + 66);
    });

    // Pie y detalles de marca.
    const delta = (locations.length - 2) * 112;
    // Usar el copo COMPLETO del logo evita el corte del PNG anterior.
    drawCompleteSnowflake(ctx, logo, 208, 1303 + delta, 68);
    ctx.beginPath();
    ctx.moveTo(278, 1269 + delta);
    ctx.lineTo(278, 1338 + delta);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#7a8298";
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    fitText(ctx, "Siempre frío, siempre a tiempo", 745, 41, 28, 800);
    ctx.fillText("Siempre frío, siempre a tiempo", 307, 1325 + delta);

    drawStripe(ctx, 985, H - 88, 128, 115, "#23416f");
    drawStripe(ctx, 1022, H - 104, 116, 103, "#df1b2a");
    drawStripe(ctx, 1064, H - 117, 105, 111, "#f2f1ee");
  }


  ui.generate.addEventListener("click", async () => {
    const version = authVersion;
    const locations = getLocations();
    if (!selectedPhoto) { status("No hay una fotografia autorizada para generar el anuncio.", "error"); return; }
    if (!locations.length) {
      status("Escribe por lo menos una ubicacion para generar el anuncio.","error");
      ui.rows.querySelector("input")?.focus(); return;
    }
    ui.generate.disabled = true;
    status("Generando anuncio...");
    try {
      await drawPoster(locations, version);
      generated = true; ui.result.hidden = false;
      status(`${locations.length} ubicacion(es). Anuncio listo para descargar.`,"ok");
      ui.result.scrollIntoView({behavior:"smooth",block:"start"});
    } catch(error) {
      console.error("Disponibilidad: error al generar",error);
      generated = false; ui.result.hidden = true;
      status("No se pudo generar el anuncio. Revisa la fotografia seleccionada.","error");
    } finally { ui.generate.disabled = false; }
  });
  ui.download.addEventListener("click", () => {
    if (!generated) return;
    ui.canvas.toBlob(blob => {
      if (!blob) { status("No se pudo exportar el PNG.","error");return; }
      const url=URL.createObjectURL(blob); const link=document.createElement("a");
      link.href=url; link.download=`TTC-disponibilidad-${new Date().toISOString().slice(0,10)}.png`;
      document.body.append(link);link.click();link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    },"image/png");
  });
  const notice=document.getElementById("disponibilidadInitNotice");
  if (notice) notice.hidden=true;
  ui.rows.replaceChildren();
  addInput();
  renderPhotoCatalog();
  ui.generate.disabled = true;
  ui.catalogStatus.textContent = "Abre esta sección para cargar el catálogo y seleccionar una fotografía al azar.";
  document.getElementById("btnVistaDisponibilidad")?.addEventListener("click", loadCatalog);
  if (document.getElementById("vistaDisponibilidad")?.classList.contains("active")) loadCatalog();
})();
