(function () {
  "use strict";
  const core = window.ttcCertificadosCore;
  const input = document.getElementById("certRemolque");
  const selector = document.getElementById("certRemolqueSelector");
  const options = document.getElementById("certRemolqueOpciones");
  const toggle = document.getElementById("certRemolqueAbrir");
  const fecha = document.getElementById("certFecha");
  const status = document.getElementById("certStatus");
  const result = document.getElementById("certResultado");
  const previews = document.getElementById("certPaginas");
  const download = document.getElementById("certDescargar");
  const retry = document.getElementById("certRecargar");
  let catalog = new Map(), imagesPromise, generation = 0, session = 0, loading = false, ready = false, snapshot = null, timer;
  fecha.value = core.today();
  let sortedRows = [], visibleOptions = [], activeOption = -1;

  function closeOptions() {
    options.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    activeOption = -1;
  }
  function showOptions(query = input.value) {
    if (!ready) return;
    const filter = query.trim().toUpperCase();
    options.replaceChildren();
    visibleOptions = [];
    activeOption = -1;
    input.removeAttribute("aria-activedescendant");
    for (const row of sortedRows.filter(row => String(row.economico).toUpperCase().includes(filter))) {
      const option = document.createElement("button");
      option.type = "button";
      option.tabIndex = -1;
      option.id = `cert-remolque-opcion-${visibleOptions.length}`;
      option.textContent = String(row.economico).trim();
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", String(option.textContent.toUpperCase() === input.value.trim().toUpperCase()));
      option.addEventListener("pointerdown", event => event.preventDefault());
      option.addEventListener("click", () => {
        input.value = option.textContent;
        input.focus();
        closeOptions();
        schedule();
      });
      visibleOptions.push(option);
      options.append(option);
    }
    if (!visibleOptions.length) {
      const empty = document.createElement("p");
      empty.textContent = "No hay remolques con ese número.";
      empty.setAttribute("role", "status");
      options.append(empty);
    }
    options.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  function invalidate() {
    generation++;
    clearTimeout(timer);
    snapshot = null;
    result.hidden = true;
    previews.replaceChildren();
    download.disabled = true;
  }
  function message(text) { status.textContent = text; }
  async function open() {
    if (loading) return;
    if (!fecha.dataset.edited && fecha.value !== core.today()) { fecha.value = core.today(); invalidate(); }
    if (ready) { if (!snapshot) schedule(); return; }
    const currentSession = session;
    loading = true;
    retry.hidden = true;
    input.disabled = true;
    toggle.disabled = true;
    closeOptions();
    message("Cargando remolques...");
    // Al abrir en otro día, renueva la fecha predeterminada si aún no se editó.
    if (!fecha.dataset.edited) fecha.value = core.today();
    try {
      const rows = await window.ttcCatalogos.getRemolques();
      if (currentSession !== session) return;
      catalog = new Map(rows.map(row => [String(row.economico).trim().toUpperCase(), row]));
      sortedRows = [...catalog.values()].sort((a,b) => String(a.economico).localeCompare(String(b.economico), "es", {numeric:true}));
      ready = true;
      input.disabled = false;
      toggle.disabled = false;
      message("Selecciona un remolque para ver los certificados.");
      schedule();
    } catch (error) {
      if (currentSession !== session) return;
      message(error.message || "No se pudo cargar el catálogo.");
      retry.hidden = false;
    } finally { if (currentSession === session) loading = false; }
  }
  function templates() {
    if (!imagesPromise) imagesPromise = Promise.all([1,2].map(page => new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("No se pudo cargar el formato. Vuelve a seleccionar el remolque para reintentar."));
      img.src = `assets/certificados/plantilla-${page}.jpg`;
    }))).catch(error => { imagesPromise = null; throw error; });
    return imagesPromise;
  }
  function schedule() {
    invalidate();
    if (!ready || !input.value.trim()) { if (ready) message("Selecciona un remolque para ver los certificados."); return; }
    timer = setTimeout(generate, 250);
  }
  async function generate() {
    const token = generation;
    const date = fecha.value;
    try {
      const row = core.unit(catalog.get(input.value.trim().toUpperCase()));
      const instructions = core.pages(row, date);
      message("Preparando vista previa...");
      const [images] = await Promise.all([templates(), document.fonts?.load('10px "TTC Card"')]);
      if (token !== generation) return;
      const canvases = images.map((img, page) => {
        const canvas = document.createElement("canvas");
        canvas.width = 1836; canvas.height = 2376;
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", `Certificado de ${page ? "limpieza" : "fumigación"}, remolque ${row.economico}, ${core.dates(date).long}`);
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.scale(3, 3);
        ctx.fillStyle = "#000";
        for (const field of instructions[page]) {
          let size = field.size;
          ctx.font = `${size}px "TTC Card", Arial, sans-serif`;
          if (field.max) {
            size *= Math.min(1, field.max / ctx.measureText(field.text).width);
            if (size < 6) throw new Error("Los datos del remolque son demasiado largos. Revisa el catálogo.");
            ctx.font = `${size}px "TTC Card", Arial, sans-serif`;
          }
          ctx.textAlign = field.align || "left";
          ctx.fillText(field.text, field.x, field.y);
        }
        return canvas;
      });
      previews.replaceChildren(...canvases);
      snapshot = {row, date, canvases};
      result.hidden = false;
      download.disabled = false;
      message(`Certificados listos para el remolque ${row.economico}.`);
    } catch (error) { if (token === generation) message(error.message || "No se pudo generar el certificado."); }
  }
  download.addEventListener("click", () => {
    if (!snapshot) return;
    try {
      if (!window.jspdf?.jsPDF) throw new Error("No se pudo cargar el generador PDF. Recarga la página.");
      const pdf = new window.jspdf.jsPDF({unit:"pt", format:"letter", compress:true});
      snapshot.canvases.forEach((canvas, index) => {
        if (index) pdf.addPage("letter", "portrait");
        pdf.addImage(canvas.toDataURL("image/jpeg", 0.96), "JPEG", 0, 0, 612, 792);
      });
      pdf.setProperties({title:`Certificados de limpieza - ${snapshot.row.economico}`, author:"TTC"});
      const eco = snapshot.row.economico.replace(/[^a-zA-Z0-9_-]/g, "_");
      pdf.save(`Certificados-limpieza-${eco}-${snapshot.date}.pdf`);
      message("PDF descargado: fumigación y limpieza, 2 páginas.");
    } catch (error) { message(error.message || "No se pudo descargar el PDF."); }
  });
  input.addEventListener("input", () => { showOptions(); schedule(); });
  input.addEventListener("change", schedule);
  input.addEventListener("focus", () => showOptions());
  input.addEventListener("keydown", event => {
    if (event.key === "Escape" || event.key === "Tab") { closeOptions(); return; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.hidden) showOptions();
      if (!visibleOptions.length) return;
      activeOption = activeOption < 0 ? (event.key === "ArrowDown" ? 0 : visibleOptions.length - 1) : (activeOption + (event.key === "ArrowDown" ? 1 : -1) + visibleOptions.length) % visibleOptions.length;
      visibleOptions.forEach((option, index) => { option.dataset.active = String(index === activeOption); });
      input.setAttribute("aria-activedescendant", visibleOptions[activeOption].id);
      visibleOptions[activeOption].scrollIntoView({block:"nearest"});
    } else if (event.key === "Enter" && !options.hidden && visibleOptions.length) {
      event.preventDefault();
      visibleOptions[activeOption < 0 ? 0 : activeOption].click();
    }
  });
  toggle.addEventListener("pointerdown", event => event.preventDefault());
  toggle.addEventListener("click", () => {
    if (!ready) return;
    if (!options.hidden) { closeOptions(); return; }
    input.focus();
    showOptions("");
  });
  selector.addEventListener("focusout", event => { if (!selector.contains(event.relatedTarget)) closeOptions(); });
  fecha.addEventListener("input", () => { fecha.dataset.edited = "true"; schedule(); });
  fecha.addEventListener("change", () => { fecha.dataset.edited = "true"; schedule(); });
  document.getElementById("certificadosForm").addEventListener("submit", event => { event.preventDefault(); schedule(); });
  document.getElementById("btnVistaCertificados").addEventListener("click", open);
  retry.addEventListener("click", open);
  window.addEventListener("ttc:signout", () => {
    session++;
    invalidate();
    ready = false; loading = false; catalog.clear();
    input.value = ""; input.disabled = true;
    toggle.disabled = true;
    sortedRows = []; visibleOptions = [];
    options.replaceChildren(); closeOptions();
    fecha.value = core.today(); delete fecha.dataset.edited;
    retry.hidden = true; message("");
  });
})();
