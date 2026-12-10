/* Composición original de las fichas, capturada a tamaño fijo. */
(() => {
  "use strict";
  const records = new Map();
  const assets = new Map();
  const generations = new WeakMap();
  let sequence = 0;
  let epoch = 0;
  const WIDTH = 1024;
  const HEIGHT = 448;
  const PLACEHOLDER = "/assets/brand/sin-foto.svg";

  function driveId(value) {
    try {
      const url = new URL(value, location.href);
      if (
        !["drive.google.com", "drive.usercontent.google.com"].includes(
          url.hostname,
        )
      )
        return null;
      return (
        url.pathname.match(/\/d\/([a-zA-Z0-9_-]{10,})/)?.[1] ||
        url.searchParams.get("id")
      );
    } catch {
      return null;
    }
  }
  function dataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () =>
        reject(new Error("No se pudo leer la fotografía."));
      reader.readAsDataURL(blob);
    });
  }
  async function imageAsset(source, user) {
    if (!source) return "";
    const key = `${user.uid || user.email}:${source}`;
    if (!assets.has(key))
      assets.set(
        key,
        (async () => {
          const id = driveId(source);
          let url = new URL(source, location.href);
          const headers = {};
          if (id) {
            url = new URL("/api/catalogos", location.href);
            url.searchParams.set("imageId", id);
            headers.Authorization = `Bearer ${await user.getIdToken()}`;
          } else if (
            url.origin !== location.origin &&
            url.protocol !== "https:"
          ) {
            throw new Error("Ruta de imagen no compatible.");
          }
          const response = await fetch(url, {
            headers,
            cache: "no-store",
            signal: AbortSignal.timeout(20000),
          });
          if (!response.ok) throw new Error("No se pudo cargar la fotografía.");
          const blob = await response.blob();
          if (
            !/^image\/(png|jpeg|webp|svg\+xml)(;|$)/i.test(blob.type) ||
            blob.size > 8 * 1024 * 1024
          )
            throw new Error("Imagen incompatible o mayor a 8 MB.");
          const src = await dataUrl(blob);
          const image = new Image();
          image.src = src;
          await image.decode();
          return src;
        })().catch((error) => {
          assets.delete(key);
          throw error;
        }),
      );
    return assets.get(key);
  }
  function release(target) {
    for (const element of target.querySelectorAll("[data-ficha-id]")) {
      const record = records.get(element.dataset.fichaId);
      if (record) URL.revokeObjectURL(record.url);
      records.delete(element.dataset.fichaId);
    }
    target.replaceChildren();
  }
  function fitContent(card) {
    const name = card.querySelector(".nombre");
    const hero = card.querySelector(".hero-info");
    for (let size = 34; size >= 16; size--) {
      name.style.fontSize = `${size}px`;
      if (hero.scrollHeight <= hero.clientHeight + 1) break;
    }
    for (const block of card.querySelectorAll(".block")) {
      for (let size = 16; size >= 11; size--) {
        block
          .querySelectorAll(".linea")
          .forEach((line) => (line.style.fontSize = `${size}px`));
        if (block.scrollHeight <= block.clientHeight + 1) break;
      }
    }
    if (
      hero.scrollHeight > hero.clientHeight + 1 ||
      [...card.querySelectorAll(".block")].some(
        (block) => block.scrollHeight > block.clientHeight + 1,
      )
    )
      throw new Error(
        "El texto es demasiado largo para la ficha. Revisa los datos antes de generar.",
      );
  }
  function fileName(card) {
    return (
      `TTC-${card.tractorEco}-${card.operador}`
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .slice(0, 110) + ".png"
    );
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function button(label, action) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.addEventListener("click", action);
    return element;
  }
  function zoom(record, title) {
    const dialog = document.createElement("dialog");
    dialog.className = "ficha-zoom";
    dialog.setAttribute("aria-label", `Ficha de ${title}`);
    const close = button("Cerrar vista ampliada", () => dialog.close());
    const wrap = document.createElement("div");
    wrap.className = "zoom-image-wrap";
    const image = new Image();
    image.src = record.url;
    image.alt = `Ficha de ${title}`;
    wrap.append(image);
    dialog.append(close, wrap);
    dialog.addEventListener("close", () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }
  async function renderOne(card, shell, markup, generation) {
    const user = window.ttcAuth?.auth?.currentUser;
    if (!user) throw new Error("Inicia sesión para generar fichas.");
    const warning = [];
    const copy = { ...card };
    await Promise.all(
      ["operatorPhoto", "truckImage", "companyLogo"].map(async (key) => {
        if (!copy[key]) return;
        try {
          copy[key] = await imageAsset(copy[key], user);
        } catch {
          if (key === "companyLogo")
            throw new Error(
              "No se pudo cargar el logo TTC. Vuelve a intentar.",
            );
          warning.push(
            key === "operatorPhoto"
              ? "No se pudo cargar la foto del operador."
              : "No se pudo cargar la imagen de unidad por marca.",
          );
          copy[key] =
            key === "operatorPhoto" ? await imageAsset(PLACEHOLDER, user) : "";
        }
      }),
    );
    if (
      !shell.isConnected ||
      generation !== epoch ||
      window.ttcAuth?.auth?.currentUser !== user
    )
      return;
    const stage = document.createElement("div");
    stage.className = "ficha-stage";
    stage.setAttribute("aria-hidden", "true");
    stage.innerHTML = markup(copy);
    document.body.append(stage);
    let blob;
    try {
      await document.fonts.load('400 16px "TTC Card"');
      await document.fonts.load('800 34px "TTC Card"');
      await Promise.all(
        [...stage.querySelectorAll("img")].map((image) => image.decode()),
      );
      const composition = stage.querySelector(".card");
      fitContent(composition);
      blob = await htmlToImage.toBlob(composition, {
        width: WIDTH,
        height: HEIGHT,
        pixelRatio: 2,
        cacheBust: false,
        skipAutoScale: true,
      });
      if (!blob || blob.size < 1000)
        throw new Error("No se pudo crear la imagen de la ficha.");
    } finally {
      stage.remove();
    }
    if (
      !shell.isConnected ||
      generation !== epoch ||
      window.ttcAuth?.auth?.currentUser !== user
    )
      return;
    const id = String(++sequence);
    const record = {
      blob,
      name: fileName(card),
      url: URL.createObjectURL(blob),
      shell,
    };
    record.file = new File([blob], record.name, { type: "image/png" });
    records.set(id, record);
    shell.dataset.fichaId = id;
    shell.replaceChildren();
    const image = new Image();
    image.className = "ficha-preview";
    image.src = record.url;
    image.alt = `Ficha de ${card.operador}. Licencia: ${card.licencia}. Contacto: ${card.contacto}. Tractor: ${card.tractorEco}, ${card.tractorMarca}, placas ${card.tractorPlacas}, modelo ${card.tractorModelo}. Remolque: ${card.remolqueEco}, ${card.remolqueMarca}, placas ${card.remolquePlacas}, modelo ${card.remolqueModelo}.`;
    const actions = document.createElement("div");
    actions.className = "ficha-actions";
    const note = document.createElement("p");
    note.className = "ficha-note";
    note.setAttribute("role", "status");
    note.textContent = warning.join(" ");
    note.hidden = !note.textContent;
    const notify = (text) => {
      note.hidden = false;
      note.textContent = text;
    };
    actions.append(
      button("Descargar PNG", () => download(record.blob, record.name)),
      button("Compartir", async () => {
        try {
          if (navigator.canShare?.({ files: [record.file] })) {
            await navigator.share({
              files: [record.file],
              title: `Ficha ${card.operador}`,
            });
          } else if (navigator.clipboard?.write && window.ClipboardItem) {
            await navigator.clipboard.write([
              new ClipboardItem({ "image/png": record.blob }),
            ]);
            notify(
              "Imagen copiada. Pégala en WhatsApp o en la aplicación que prefieras.",
            );
          } else {
            download(record.blob, record.name);
            notify(
              "Imagen descargada. Adjúntala desde WhatsApp o la aplicación que prefieras.",
            );
          }
        } catch (error) {
          if (error.name === "AbortError") return;
          download(record.blob, record.name);
          notify(
            "Este navegador no permitió compartir. Descargamos el PNG para que puedas adjuntarlo.",
          );
        }
      }),
      button("Ampliar", () => zoom(record, card.operador)),
    );
    shell.append(image, actions, note);
  }
  async function render(cards, target, markup, grouped) {
    const generation = epoch;
    const ticket = {};
    for (const [id, record] of records) {
      if (!record.shell.isConnected) {
        URL.revokeObjectURL(record.url);
        records.delete(id);
      }
    }
    generations.set(target, ticket);
    release(target);
    const groups = new Map();
    cards.forEach((card) => {
      const key = grouped ? card.cliente || "Sin cliente" : "";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(card);
    });
    const jobs = [];
    for (const key of [...groups.keys()].sort((a, b) =>
      a.localeCompare(b, "es"),
    )) {
      const section = document.createElement("section");
      if (grouped) {
        section.className = "cliente-group";
        const header = document.createElement("div");
        header.className = "cliente-header";
        header.textContent = key;
        section.append(header);
      }
      const list = document.createElement("div");
      list.className = "results";
      section.append(list);
      target.append(section);
      for (const card of groups.get(key)) {
        const shell = document.createElement("article");
        shell.className = "ficha-output";
        const status = document.createElement("p");
        status.className = "ficha-render-status";
        status.textContent = `Preparando ficha de ${card.operador}…`;
        shell.append(status);
        list.append(shell);
        jobs.push(async () => {
          if (generation !== epoch || generations.get(target) !== ticket)
            return;
          try {
            await renderOne(card, shell, markup, generation);
          } catch (error) {
            if (shell.isConnected && generation === epoch) {
              status.classList.add("ficha-error");
              status.textContent = error.message;
            }
          }
        });
      }
    }
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(3, jobs.length) }, async () => {
        while (next < jobs.length) {
          const job = jobs[next++];
          await job();
        }
      }),
    );
    if (
      generations.get(target) === ticket &&
      generation === epoch &&
      target.querySelector(".ficha-error")
    )
      throw new Error(
        "Algunas fichas no se pudieron generar. Revisa los mensajes junto a cada ficha.",
      );
  }
  window.ttcFichas = {
    render: (cards, target, markup) => render(cards, target, markup, false),
    renderGrouped: (cards, target, markup) =>
      render(cards, target, markup, true),
    release,
    clear() {
      epoch++;
      for (const record of records.values()) URL.revokeObjectURL(record.url);
      records.clear();
      assets.clear();
      document
        .querySelectorAll(".ficha-zoom")
        .forEach((dialog) => dialog.remove());
    },
    async downloadAll(target) {
      const generation = epoch;
      const files = {};
      let count = 0;
      for (const shell of target.querySelectorAll("[data-ficha-id]")) {
        const record = records.get(shell.dataset.fichaId);
        if (record)
          files[`${String(++count).padStart(3, "0")}-${record.name}`] =
            new Uint8Array(await record.blob.arrayBuffer());
      }
      if (!count) throw new Error("No hay fichas listas para descargar.");
      const zip = await new Promise((resolve, reject) =>
        fflate.zip(files, { level: 0 }, (error, data) =>
          error ? reject(error) : resolve(data),
        ),
      );
      if (generation !== epoch) return;
      download(
        new Blob([zip], { type: "application/zip" }),
        `TTC-fichas-${new Date().toISOString().slice(0, 10)}.zip`,
      );
    },
  };
})();
