(function () {
  "use strict";
  const core = window.ttcCertificadosCore;
  const input = document.getElementById("certRemolque");
  const fecha = document.getElementById("certFecha");
  const status = document.getElementById("certStatus");
  const result = document.getElementById("certResultado");
  const previews = document.getElementById("certPaginas");
  const download = document.getElementById("certDescargar");
  const retry = document.getElementById("certRecargar");
  let catalog = new Map(), imagesPromise, generation = 0, session = 0, loading = false, ready = false, snapshot = null, timer;
  fecha.value = core.today();

  function resetOptions() {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Selecciona un remolque";
    input.replaceChildren(placeholder);
    input.value = "";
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
    message("Cargando remolques...");
    // Al abrir en otro día, renueva la fecha predeterminada si aún no se editó.
    if (!fecha.dataset.edited) fecha.value = core.today();
    try {
      const rows = await window.ttcCatalogos.getRemolques();
      if (currentSession !== session) return;
      catalog = new Map(rows.map(row => [String(row.economico).trim().toUpperCase(), row]));
      resetOptions();
      for (const [key, row] of [...catalog].sort((a,b) => a[0].localeCompare(b[0], "es", {numeric:true}))) {
        const option = document.createElement("option");
        option.value = String(row.economico).trim();
        option.textContent = option.value;
        input.append(option);
      }
      ready = true;
      input.disabled = false;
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
  input.addEventListener("input", schedule);
  input.addEventListener("change", schedule);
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
    resetOptions();
    fecha.value = core.today(); delete fecha.dataset.edited;
    retry.hidden = true; message("");
  });
})();
