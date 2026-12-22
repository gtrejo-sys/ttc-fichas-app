(function (root) {
  "use strict";
  const pickers = new Set();
  const normalize = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toUpperCase();

  function create({input, list, label, allowCustom = false}) {
    const wrapper = document.createElement("div");
    wrapper.className = "ttc-search-picker";
    const control = document.createElement("div");
    control.className = "ttc-search-control";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.textContent = "▾";
    toggle.id = `${input.id}Toggle`;
    toggle.setAttribute("aria-label", `Mostrar ${label.toLowerCase()}`);
    const options = document.createElement("div");
    options.className = "ttc-search-options";
    options.id = `${input.id}Options`;
    options.hidden = true;
    options.setAttribute("role", "listbox");
    options.setAttribute("aria-label", `${label} disponibles`);
    toggle.setAttribute("aria-controls", options.id);
    input.parentElement.insertBefore(wrapper, input);
    wrapper.append(control, options);
    control.append(input, toggle);
    input.removeAttribute("list");
    input.setAttribute("role", "combobox");
    input.setAttribute("autocomplete", "off");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", options.id);
    input.setAttribute("aria-expanded", "false");
    let visible = [], active = -1, choosing = false;

    function close() {
      options.hidden = true;
      options.replaceChildren();
      visible = []; active = -1;
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
    }
    function choose(value) {
      choosing = true;
      try {
        input.value = value;
        input.focus();
        close();
        // Conserva las validaciones y los valores originales del catálogo.
        input.dispatchEvent(new Event("input", {bubbles:true}));
        input.dispatchEvent(new Event("change", {bubbles:true}));
      } finally { choosing = false; }
    }
    function show(query = input.value) {
      if (input.disabled || input.readOnly || choosing) return;
      for (const picker of pickers) if (picker !== api) picker.close();
      close();
      const terms = normalize(query).split(/\s+/).filter(Boolean);
      const seen = new Set();
      const rows = Array.from(list.options).filter(option => {
        if (!option.value || seen.has(option.value)) return false;
        seen.add(option.value);
        const text = normalize(`${option.value} ${option.label || ""}`);
        return terms.every(term => text.includes(term));
      }).sort((a,b) => (a.label || a.value).localeCompare(b.label || b.value, "es", {numeric:true}));
      if (allowCustom && query.trim() && !rows.some(row => normalize(row.value) === normalize(query))) {
        const value = query.trim().toUpperCase();
        rows.push({value, label:`Usar «${value}»`});
      }
      rows.forEach((row, index) => {
        const option = document.createElement("button");
        option.type = "button";
        option.tabIndex = -1;
        option.id = `${input.id}Option${index}`;
        option.textContent = row.label || row.value;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", String(normalize(row.value) === normalize(input.value)));
        option.addEventListener("pointerdown", event => event.preventDefault());
        option.addEventListener("click", () => choose(row.value));
        visible.push(option);
        options.append(option);
      });
      if (!visible.length) {
        const empty = document.createElement("p");
        empty.textContent = "No hay coincidencias.";
        empty.setAttribute("role", "status");
        options.append(empty);
      }
      options.hidden = false;
      input.setAttribute("aria-expanded", "true");
    }
    input.addEventListener("input", () => { if (!choosing) show(); });
    input.addEventListener("focus", () => show());
    input.addEventListener("keydown", event => {
      if (event.key === "Escape" || event.key === "Tab") { close(); return; }
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (options.hidden) show();
        if (!visible.length) return;
        active = active < 0 ? (event.key === "ArrowDown" ? 0 : visible.length - 1) : (active + (event.key === "ArrowDown" ? 1 : -1) + visible.length) % visible.length;
        visible.forEach((option, index) => { option.dataset.active = String(index === active); });
        input.setAttribute("aria-activedescendant", visible[active].id);
        visible[active].scrollIntoView({block:"nearest"});
      } else if (event.key === "Enter" && !options.hidden && visible.length) {
        event.preventDefault();
        visible[active < 0 ? 0 : active].click();
      }
    });
    toggle.addEventListener("pointerdown", event => event.preventDefault());
    toggle.addEventListener("click", () => {
      if (input.disabled || input.readOnly) return;
      if (!options.hidden) { close(); return; }
      choosing = true;
      try { input.focus(); } finally { choosing = false; }
      show("");
    });
    wrapper.addEventListener("focusout", event => { if (!wrapper.contains(event.relatedTarget)) close(); });
    root.addEventListener("ttc:signout", close);
    const api = {
      close,
      setDisabled(value) {
        input.disabled = value;
        toggle.disabled = value;
        if (value) close();
      }
    };
    pickers.add(api);
    api.setDisabled(input.disabled);
    return api;
  }
  root.ttcBuscadores = {create};
})(window);
