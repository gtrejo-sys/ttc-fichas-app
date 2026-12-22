(function(root) {
  "use strict";
  const clean = value => String(value ?? "").trim();
  const key = value => clean(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g," ");
  function read(matrix, required, name) {
    if (!Array.isArray(matrix) || !matrix.length) throw new Error(`No se encuentra la base ${name}.`);
    const headers = matrix[0].map(key);
    if (required.some(h=>!headers.includes(h))) throw new Error(`Revisa los encabezados de ${name}.`);
    const records = matrix.slice(1).map(row=>Object.fromEntries(headers.map((h,i)=>[h,clean(row[i])]))).filter(row=>row[required[0]]);
    const seen = new Set();
    for(const row of records) {
      const id=key(row[required[0]]);
      if(seen.has(id)) throw new Error(`Hay registros duplicados en ${name}. Revisa ${required[0]}.`);
      seen.add(id);
    }
    return records;
  }
  function catalogs(sheets) {
    return {
      operators:read(sheets.AMERICANOS_OPERADORES,["NOMBRE","FECHA_NACIMIENTO","LICENCIA","VISA","FAST","ANAM","GAFETE"],"AMERICANOS_OPERADORES"),
      tractors:read(sheets.AMERICANOS_TRACTORES,["NUM_ECO","PLACAS_US","ESTADO"],"AMERICANOS_TRACTORES"),
      trailers:read(sheets.AMERICANOS_REMOLQUES,["NUM_ECO","PLACAS","ESTADO","TIPO","MEDIDA"],"AMERICANOS_REMOLQUES")
    };
  }
  function code(value, label) {
    const result=key(value);
    if(!/^[A-Z0-9-]{1,20}$/.test(result)) throw new Error(`Escribe un código ${label} válido.`);
    return result;
  }
  function build({operator,tractor,trailer,caat,scac}) {
    if(!operator || !tractor || !trailer) throw new Error("Selecciona operador, tractor y remolque del catálogo.");
    const warnings=[],rows=[];
    const group=label=>rows.push({label,value:"",header:true});
    const field=(label,value,extra={})=>{
      const text=clean(value);
      if(!text) warnings.push(`${label.replace(/:$/,"")} sin dato en la base.`);
      rows.push({label,value:text||"Sin dato",...extra});
    };
    group("DATOS CHOFER");
    field("Nombre completo:",operator.NOMBRE,{highlight:true});
    field("Fecha de nacimiento:",operator.FECHA_NACIMIENTO);
    field("Licencia:",operator.LICENCIA);
    field("Número de visa:",operator.VISA);
    field("Número de FAST:",operator.FAST);
    field("Número Gafete ANAM:",operator.ANAM);
    field("Número de Gafete:",operator.GAFETE);
    field("SCAC code:",code(scac,"SCAC"));
    field("CAAT code:",code(caat,"CAAT"));
    group("DATOS DEL TRACTOR:");
    field("Número económico:",tractor.NUM_ECO,{highlight:true});
    field("Placas americanas:",tractor.PLACAS_US,{yellow:true});
    field("Estado:",tractor.ESTADO);
    group("DATOS DE LA CAJA");
    field("Tipo de caja:",trailer.TIPO);
    field("NO. ECONÓMICO",trailer.NUM_ECO,{highlight:true});
    field("Estado:",trailer.ESTADO);
    field("PLACAS",trailer.PLACAS);
    field("Medida",trailer.MEDIDA);
    for(const record of [operator,tractor,trailer]) if(record.OBSERVACIONES) warnings.push(record.OBSERVACIONES);
    return {rows,warnings:[...new Set(warnings)]};
  }
  const escape=value=>String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  function html(rows) {
    const cell="border:1px solid #d9e0e8;padding:12px 16px;text-align:left;vertical-align:middle;";
    return '<table style="border-collapse:collapse;table-layout:fixed;font:16px Inter,Arial,sans-serif;color:#171c24;background:#fff;width:752px"><colgroup><col style="width:40%"><col style="width:60%"></colgroup><tbody>'+imageRows(rows).map(r=>r.header?`<tr><th colspan="2" style="${cell}background:#173354;color:#fff;font-size:20px;font-weight:600">${escape(r.label)}</th></tr>`:`<tr><th style="${cell}background:#f1f4f8;color:#23354d;font-weight:500">${escape(r.label)}</th><td style="${cell}background:#fff;color:#171c24;font-weight:400">${escape(r.value)}</td></tr>`).join("")+"</tbody></table>";
  }
  function text(rows) { return imageRows(rows).map(r=>r.header?r.label:`${r.label}\t${r.value}`).join("\n"); }
  function imageRows(rows) {
    const labels={
      "DATOS CHOFER":"Datos del operador", "DATOS DEL TRACTOR:":"Datos del tractor", "DATOS DE LA CAJA":"Datos del remolque",
      "Número Gafete ANAM:":"Gafete ANAM", "Número de Gafete:":"Gafete único", "SCAC code:":"Código SCAC", "CAAT code:":"Código CAAT",
      "Estado:":"Estado de registro", "Tipo de caja:":"Tipo de remolque", "NO. ECONÓMICO":"Número económico", "PLACAS":"Placas"
    };
    const title=value=>{
      if(value==="Sin dato" || value.length<=3 || value!==value.toLocaleUpperCase("es"))return value;
      return value.toLocaleLowerCase("es").split(/(\s+|-)/).map((word,index)=>index>0&&["de","del","la","las","los","y"].includes(word)?word:word.charAt(0).toLocaleUpperCase("es")+word.slice(1)).join("");
    };
    return rows.map(row=>{
      let value=row.value;
      if(row.label==="Nombre completo:" || row.label==="Estado:")value=title(value);
      if(row.label==="Tipo de caja:" && value===value.toLocaleUpperCase("es"))value=value.charAt(0)+value.slice(1).toLocaleLowerCase("es");
      return {label:labels[row.label]||row.label.replace(/:$/,""),value,header:!!row.header};
    });
  }
  function wrap(ctx,text,maxWidth) {
    const lines=[]; let current="";
    for(const word of String(text).split(/\s+/)) {
      if(current && ctx.measureText(current+" "+word).width>maxWidth) { lines.push(current); current=""; }
      if(ctx.measureText(word).width>maxWidth) {
        for(const char of word) {if(current&&ctx.measureText(current+char).width>maxWidth){lines.push(current);current="";}current+=char;}
      } else current+=(current?" ":"")+word;
    }
    if(current||!lines.length)lines.push(current);
    return lines;
  }
  const api={key,catalogs,build,html,text,imageRows,wrap};
  if(typeof module==="object"&&module.exports)module.exports=api;else root.ttcCruceCore=api;
})(typeof window==="object"?window:globalThis);
