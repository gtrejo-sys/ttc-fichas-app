(function (root) {
  "use strict";
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const pad = value => String(value).padStart(2, "0");
  function today(date = new Date()) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
  function dates(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) throw new Error("Selecciona una fecha válida.");
    const [, year, month, day] = match.map(Number);
    const lastDay = new Date(year, month, 0).getDate();
    if (year < 1900 || month < 1 || month > 12 || day < 1 || day > lastDay) throw new Error("Selecciona una fecha válida.");
    return { long: `${day} de ${months[month - 1]} del ${year}`, short: `${pad(day)} / ${pad(month)} / ${year}` };
  }
  function unit(row) {
    if (!row) throw new Error("Selecciona un remolque del catálogo.");
    const fields = {economico: "número económico", placas: "placas", marca: "marca", modelo: "modelo"};
    const result = {};
    for (const [key, label] of Object.entries(fields)) {
      result[key] = String(row[key] ?? "").trim();
      if (!result[key]) throw new Error(`Falta ${label} en el catálogo de este remolque. Actualiza la base de datos para generar el certificado.`);
      if (result[key].length > 80 || /[\x00-\x1f]/.test(result[key])) throw new Error(`Revisa ${label} en el catálogo del remolque.`);
    }
    return result;
  }
  function pages(row, date) {
    const u = unit(row), d = dates(date);
    // Coordenadas en puntos sobre las dos páginas Carta del PDF proporcionado.
    return [
      [
        {text:d.long, x:118.5, y:236.2, size:10},
        {text:u.economico, x:189.3, y:279.5, size:9.3, align:"center", max:51},
        {text:u.placas, x:246.3, y:279.5, size:9.3, align:"center", max:51},
        {text:u.marca, x:319.5, y:279.5, size:9.3, align:"center", max:84},
        {text:u.modelo, x:392.7, y:279.5, size:9.3, align:"center", max:51}
      ],
      [
        {text:d.short, x:127.4, y:180.6, size:10},
        {text:u.economico, x:311.5, y:246.2, size:10, max:204},
        {text:u.placas, x:311.5, y:260.1, size:10, max:204}
      ]
    ];
  }
  const api = {today, dates, unit, pages};
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ttcCertificadosCore = api;
})(typeof window === "object" ? window : globalThis);
