(function() {
  "use strict";
  const core=window.ttcCruceCore;
  const el=id=>document.getElementById(id);
  const fields={operator:el("cruceOperador"),tractor:el("cruceTractor"),trailer:el("cruceRemolque"),caat:el("cruceCaat"),scac:el("cruceScac")};
  const lists={operator:el("cruceOperadoresList"),tractor:el("cruceTractoresList"),trailer:el("cruceRemolquesList")};
  const pickers=Object.entries(fields).map(([name,input])=>window.ttcBuscadores.create({input,list:lists[name]||el(name==="caat"?"cruceCaatList":"cruceScacList"),label:{operator:"Operadores",tractor:"Tractores",trailer:"Remolques",caat:"CAAT",scac:"SCAC"}[name],allowCustom:name==="caat"||name==="scac"}));
  const status=el("cruceStatus"),result=el("cruceResultado"),body=el("cruceFilas"),copy=el("cruceCopiar"),download=el("cruceDescargar"),retry=el("cruceReintentar");
  let data=null,ready=false,loading=false,epoch=0,revision=0,activeUser=null,request=null,timer,snapshot=null,imageUrl="",formKey="";
  const user=()=>window.ttcAuth?.auth?.currentUser;
  const message=text=>{status.textContent=text;};
  function invalidate() {
    revision++;clearTimeout(timer);snapshot=null;
    result.hidden=true;body.replaceChildren();el("cruceAvisos").textContent="";
    copy.disabled=true;download.disabled=true;
    if(imageUrl)URL.revokeObjectURL(imageUrl);
    imageUrl="";
  }
  function fill(list,rows,id,description) {
    list.replaceChildren();
    for(const row of rows) {
      const option=document.createElement("option");
      option.value=row[id];option.label=description(row);list.append(option);
    }
  }
  async function open() {
    if(loading)return;
    if(ready){if(!snapshot)schedule();return;}
    const currentEpoch=epoch,currentUser=user();
    if(!currentUser){message("Inicia sesión con tu cuenta de la empresa.");return;}
    loading=true;retry.hidden=true;pickers.forEach(p=>p.setDisabled(true));
    message("Cargando datos americanos...");
    request=new AbortController();
    try {
      const token=await currentUser.getIdToken();
      if(epoch!==currentEpoch||user()!==currentUser)return;
      const response=await fetch("/api/catalogos?catalog=americanos",{headers:{Authorization:`Bearer ${token}`},cache:"no-store",signal:request.signal});
      const json=await response.json();
      if(epoch!==currentEpoch||user()!==currentUser)return;
      if(!response.ok)throw new Error(json.error||"No se pudieron cargar los datos.");
      data=core.catalogs(json.sheets||{});activeUser=currentUser;
      fill(lists.operator,data.operators,"NOMBRE",row=>row.NOMBRE);
      fill(lists.tractor,data.tractors,"NUM_ECO",row=>[row.NUM_ECO,row.PLACAS_US||"Sin placas americanas",row.ESTADO].filter(Boolean).join(" | "));
      fill(lists.trailer,data.trailers,"NUM_ECO",row=>[row.NUM_ECO,row.PLACAS,row.ESTADO].filter(Boolean).join(" | "));
      ready=true;pickers.forEach(p=>p.setDisabled(false));
      message("Selecciona operador, tractor y remolque para ver la ficha.");schedule();
    } catch(error) {
      if(epoch!==currentEpoch)return;
      message(error.message||"No se pudieron cargar los datos.");retry.hidden=false;
    } finally {if(epoch===currentEpoch){loading=false;request=null;}}
  }
  function schedule() {
    const nextKey=JSON.stringify(Object.values(fields).map(input=>core.key(input.value)));
    if(nextKey===formKey)return;
    formKey=nextKey;
    invalidate();
    if(!ready)return;
    if(!fields.operator.value.trim()||!fields.tractor.value.trim()||!fields.trailer.value.trim()){
      message("Selecciona operador, tractor y remolque para ver la ficha.");return;
    }
    timer=setTimeout(generate,150);
  }
  function selected(rows,input,id) {return rows.find(row=>core.key(row[id])===core.key(input.value));}
  function render(rows) {
    body.replaceChildren();
    for(const row of rows) {
      const tr=document.createElement("tr"),label=document.createElement("th");
      label.textContent=row.label;
      if(row.header){tr.className="cruce-grupo";label.colSpan=2;label.scope="colgroup";tr.append(label);}
      else {
        label.scope="row";
        if(row.yellow)label.className="cruce-placas";
        const value=document.createElement("td");value.textContent=row.value;
        if(row.highlight)value.className="cruce-elegido";
        tr.append(label,value);
      }
      body.append(tr);
    }
  }
  async function png(rows) {
    await document.fonts?.load('18px "TTC Card"');
    const canvas=document.createElement("canvas");canvas.width=1440;
    const ctx=canvas.getContext("2d");
    const font=(bold,size=18)=>`${bold?"700":"400"} ${size}px "TTC Card",Arial,sans-serif`;
    const layout=rows.map(row=>{
      ctx.font=font(row.header,row.header?20:18);
      const left=core.wrap(ctx,row.label,row.header?696:278);
      ctx.font=font(row.highlight);
      const right=row.header?[]:core.wrap(ctx,row.value,394);
      return {row,left,right,height:Math.max(44,Math.max(left.length,right.length)*24+20)};
    });
    canvas.height=layout.reduce((sum,r)=>sum+r.height,0)*2+4;
    ctx.scale(2,2);ctx.fillStyle="#fff";ctx.fillRect(0,0,720,canvas.height/2);ctx.translate(0.5,0.5);ctx.textBaseline="top";
    let y=0;
    for(const {row,left,right,height}of layout) {
      ctx.fillStyle=row.header?"#4472c4":"#fff";ctx.fillRect(0,y,720,height);
      if(row.highlight){ctx.fillStyle="#dadada";ctx.fillRect(302,y,418,height);}
      if(row.yellow){ctx.fillStyle="#ffff00";ctx.fillRect(0,y,302,height);}
      ctx.strokeStyle="#000";ctx.lineWidth=1;ctx.strokeRect(0,y,719,height);
      if(!row.header){ctx.beginPath();ctx.moveTo(302,y);ctx.lineTo(302,y+height);ctx.stroke();}
      ctx.fillStyle="#000";ctx.font=font(row.header,row.header?20:18);
      left.forEach((text,i)=>ctx.fillText(text,12,y+10+i*24));
      ctx.font=font(row.highlight);
      right.forEach((text,i)=>ctx.fillText(text,314,y+10+i*24));
      y+=height;
    }
    return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("No se pudo preparar la imagen.")),"image/png"));
  }
  async function generate() {
    const rev=revision;
    try {
      const tractor=selected(data.tractors,fields.tractor,"NUM_ECO"),trailer=selected(data.trailers,fields.trailer,"NUM_ECO");
      const model=core.build({operator:selected(data.operators,fields.operator,"NOMBRE"),tractor,trailer,caat:fields.caat.value,scac:fields.scac.value});
      if(user()!==activeUser)return;
      render(model.rows);result.hidden=false;
      el("cruceAvisos").textContent=model.warnings.join("\n");
      snapshot={...model,filename:`Ficha-de-cruce-${tractor.NUM_ECO}-${trailer.NUM_ECO}.png`.replace(/[^a-zA-Z0-9_.-]/g,"_")};
      copy.disabled=false;message("Ficha lista. Preparando imagen...");
      const blob=await png(model.rows);
      if(rev!==revision||user()!==activeUser)return;
      imageUrl=URL.createObjectURL(blob);download.disabled=false;
      message(model.warnings.length?"Ficha lista. Revisa los datos pendientes indicados abajo.":"Ficha de cruce lista para copiar o descargar.");
    } catch(error){if(rev===revision){formKey="";message(error.message||"No se pudo preparar la ficha.");}}
  }
  copy.addEventListener("click",async()=>{
    if(!snapshot||user()!==activeUser)return;
    const current=snapshot;
    try {
      if(navigator.clipboard?.write&&window.ClipboardItem) {
        await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([core.html(current.rows)],{type:"text/html"}),"text/plain":new Blob([core.text(current.rows)],{type:"text/plain"})})]);
      } else {
        const range=document.createRange();range.selectNodeContents(el("cruceTabla"));
        const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
        if(!document.execCommand("copy"))throw new Error("Selecciona la tabla y usa Copiar en el menú de tu dispositivo.");
        selection.removeAllRanges();
      }
      if(current===snapshot)message("Tabla copiada. Ya puedes pegarla en tu correo o documento.");
    }catch(error){if(current===snapshot)message(error.message||"No se pudo copiar. Selecciona la tabla y usa Copiar.");}
  });
  download.addEventListener("click",()=>{
    if(!snapshot||!imageUrl||user()!==activeUser)return;
    const link=document.createElement("a");link.href=imageUrl;link.download=snapshot.filename;
    document.body.append(link);link.click();link.remove();message("Imagen PNG descargada.");
  });
  Object.values(fields).forEach(input=>{input.addEventListener("input",schedule);input.addEventListener("change",schedule);});
  el("cruceForm").addEventListener("submit",event=>{event.preventDefault();schedule();});
  el("btnVistaCruce").addEventListener("click",open);retry.addEventListener("click",open);
  window.addEventListener("ttc:signout",()=>{
    epoch++;request?.abort();request=null;loading=false;ready=false;data=null;activeUser=null;formKey="";
    invalidate();Object.values(lists).forEach(list=>list.replaceChildren());
    Object.values(fields).forEach(input=>{input.value="";});fields.caat.value="1FIA";fields.scac.value="TTUC";
    pickers.forEach(p=>p.setDisabled(true));retry.hidden=true;message("");
  });
})();
