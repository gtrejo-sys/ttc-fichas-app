const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const core=require('../cruce-core.js');
const sheets={
  AMERICANOS_OPERADORES:[['NOMBRE','FECHA_NACIMIENTO','LICENCIA','VISA','FAST','ANAM','GAFETE','OBSERVACIONES'],['Operador ejemplo','01/02/1990','LIC-TEST','0000123','0000456','ANAM-SHEET20','GAF-TEST','']],
  AMERICANOS_TRACTORES:[['NUM_ECO','PLACAS_US','ESTADO'],['100','US-TEST','CALIFORNIA']],
  AMERICANOS_REMOLQUES:[['NUM_ECO','PLACAS','ESTADO','TIPO','MEDIDA'],['200','MX-TEST','JALISCO','CAJA REFRIGERADA DE 53 PIES','53 pies'],['','SIN-ID','JALISCO','CAJA','53 pies']]
};
const data=core.catalogs(sheets);
const model=(extra={})=>core.build({operator:data.operators[0],tractor:data.tractors[0],trailer:data.trailers[0],caat:'1FIA',scac:'TTUC',...extra});

test('ficha de cruce conserva las 20 filas, identificadores como texto y CAAT/SCAC libres',()=>{
  const output=model({caat:'3lw8',scac:'teur'});
  assert.equal(output.rows.length,20);
  assert.equal(output.rows[4].value,'0000123');
  assert.equal(output.rows[5].value,'0000456');
  assert.equal(output.rows[6].value,'ANAM-SHEET20');
  assert.equal(output.rows[8].value,'TEUR');assert.equal(output.rows[9].value,'3LW8');
  assert.equal(model({caat:'AB12',scac:'ABCD'}).rows[9].value,'AB12');
  assert.equal(data.trailers.length,1);
  assert.throws(()=>model({caat:''}),/CAAT/);
  assert.throws(()=>model({operator:null}),/Selecciona/);
});
test('faltantes se muestran sin inventar ANAM y los duplicados impiden elegir una persona ambigua',()=>{
  const output=model({operator:{...data.operators[0],ANAM:'',ANAM_OPERA:'NO-USAR',OBSERVACIONES:'ANAM pendiente de confirmar.'}});
  assert.equal(output.rows[6].value,'Sin dato');
  assert(output.warnings.some(w=>w.includes('ANAM')));
  assert(!core.text(output.rows).includes('NO-USAR'));
  assert.throws(()=>core.catalogs({...sheets,AMERICANOS_OPERADORES:[...sheets.AMERICANOS_OPERADORES,sheets.AMERICANOS_OPERADORES[1]]}),/duplicados/);
});
test('copiar HTML escapa contenido y las cadenas largas de identificadores no se cortan en PNG',()=>{
  const out=model({operator:{...data.operators[0],NOMBRE:'<img src=x onerror=alert(1)>'}});
  const html=core.html(out.rows);
  assert(!html.includes('<img'));
  assert(html.includes('&lt;img'));
  assert(core.text(out.rows).includes('Número de visa\t0000123'));
  const text='ANAM-IDENTIFICADOR-MUY-LARGO-000123456789';
  const lines=core.wrap({measureText:t=>({width:t.length*10})},text,80);
  assert.equal(lines.join(''),text);assert(lines.every(l=>l.length<=8));
});
test('el formato profesional del PNG conserva identificadores y no modifica la tabla original',()=>{
  const source=model({operator:{...data.operators[0],NOMBRE:'JUAN CARLOS HERNÁNDEZ DE LA CRUZ'}}).rows;
  const before=JSON.stringify(source),image=core.imageRows(source);
  assert.equal(image.length,20);
  for(const index of [2,3,4,5,6,7,8,9,11,12,16,18,19]) assert.equal(image[index].value,source[index].value);
  assert.equal(image[1].value,'Juan Carlos Hernández de la Cruz');
  assert.equal(image[18].label,'Placas');
  assert.equal(image[11].label,image[16].label);
  assert.equal(JSON.stringify(source),before);
  assert(core.text(source).includes('Placas\tMX-TEST'));
  assert(core.html(source).includes('Datos del operador'));
});

function controller({deferFetch=false,deferFonts=false}={}) {
  class Element {
    constructor(){this.value='';this.children=[];this.listeners={};this.dataset={};}
    addEventListener(name,cb){(this.listeners[name]??=[]).push(cb);}
    async emit(name){for(const cb of this.listeners[name]??[])await cb({preventDefault(){}});}
    replaceChildren(...children){this.children=children;}
    append(...children){this.children.push(...children);}
    getContext(){return {measureText:t=>({width:t.length*9}),scale(){},fillRect(){},translate(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillText(){}};}
    toBlob(cb){cb(new Blob(['png-test'],{type:'image/png'}));}
    click(){if(this.download)downloads.push(this.download);}
    remove(){}
  }
  const elements=new Map(),el=id=>{if(!elements.has(id))elements.set(id,new Element());return elements.get(id);};
  let timer,resolveFetch,resolveFonts;
  const pendingFetch=new Promise(r=>resolveFetch=r),pendingFonts=new Promise(r=>resolveFonts=r);
  const downloads=[],copied=[],revoked=[],created=[];
  const currentUser={getIdToken:async()=> 'test-token'};
  const root=new Element();root.ttcCruceCore=core;root.ttcAuth={auth:{currentUser}};
  root.ttcBuscadores={create:({input})=>({setDisabled(value){input.disabled=value;}})};
  class ClipboardItem{constructor(items){this.items=items;}}
  root.ClipboardItem=ClipboardItem;
  const context={window:root,document:{getElementById:el,createElement:()=>new Element(),body:new Element(),fonts:{load:()=>deferFonts?pendingFonts:Promise.resolve()}},navigator:{clipboard:{write:async items=>{copied.push(items);}}},Blob,ClipboardItem,AbortController,URL:{createObjectURL:()=>{created.push('blob:test');return 'blob:test';},revokeObjectURL:url=>revoked.push(url)},fetch:async(url,options)=>{
    assert.equal(url,'/api/catalogos?catalog=americanos');assert.equal(options.headers.Authorization,'Bearer test-token');
    if(deferFetch)await pendingFetch;
    return {ok:true,json:async()=>({sheets})};
  },setTimeout:cb=>{timer=cb;return 1;},clearTimeout:()=>{timer=null;}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../cruce.js'),'utf8'),context);
  el('cruceCaat').value='1FIA';el('cruceScac').value='TTUC';
  const fill=async()=>{el('cruceOperador').value='Operador ejemplo';el('cruceTractor').value='100';el('cruceRemolque').value='200';await el('cruceRemolque').emit('change');};
  return {el,root,downloads,copied,created,revoked,resolveFetch,resolveFonts,fill,flush:async()=>{const cb=timer;timer=null;await cb?.();}};
}
test('seleccionar crea tabla y PNG; códigos editados actualizan la copia y selección inválida retira exportación',async()=>{
  const c=controller();await c.el('btnVistaCruce').emit('click');await c.fill();await c.flush();
  assert.equal(c.el('cruceResultado').hidden,false);assert.equal(c.el('cruceFilas').children.length,20);
  assert.equal(c.el('cruceFilas').children[0].children[0].textContent,'Datos del operador');
  assert.equal(c.el('cruceFilas').children[18].children[0].textContent,'Placas');
  // El change que emite el navegador al salir del campo no debe retirar el botón antes del clic.
  await c.el('cruceRemolque').emit('change');
  assert.equal(c.el('cruceResultado').hidden,false);
  assert.equal(c.el('cruceCopiar').disabled,false);
  assert.equal(c.el('cruceDescargar').disabled,false);
  await c.el('cruceDescargar').emit('click');assert.deepEqual(c.downloads,['Ficha-de-cruce-100-200.png']);
  c.el('cruceCaat').value='OTRO';c.el('cruceScac').value='ABCD';await c.el('cruceCaat').emit('input');
  assert.equal(c.el('cruceResultado').hidden,true);assert(c.revoked.length);
  await c.flush();await c.el('cruceCopiar').emit('click');
  const html=await c.copied[0][0].items['text/html'].text();assert(html.includes('OTRO'));assert(html.includes('ABCD'));assert(html.includes('ANAM-SHEET20'));
  c.el('cruceOperador').value='No existe';await c.el('cruceOperador').emit('input');await c.flush();await c.el('cruceCopiar').emit('click');
  assert.equal(c.el('cruceResultado').hidden,true);assert.equal(c.copied.length,1);
});
test('cerrar sesión descarta un catálogo pendiente y no restaura datos personales',async()=>{
  const c=controller({deferFetch:true});const pending=c.el('btnVistaCruce').emit('click');
  await Promise.resolve();await c.root.emit('ttc:signout');c.resolveFetch();await pending;
  assert.equal(c.el('cruceOperador').disabled,true);assert.equal(c.el('cruceOperadoresList').children.length,0);
});
test('cerrar sesión descarta una imagen pendiente, limpia la tabla y bloquea copiar/descargar',async()=>{
  const c=controller({deferFonts:true});await c.el('btnVistaCruce').emit('click');await c.fill();
  const pending=c.flush();await c.root.emit('ttc:signout');c.resolveFonts();await pending;
  await c.el('cruceCopiar').emit('click');await c.el('cruceDescargar').emit('click');
  assert.equal(c.el('cruceResultado').hidden,true);assert.equal(c.el('cruceFilas').children.length,0);
  assert.equal(c.created.length,0);assert.equal(c.copied.length,0);assert.equal(c.downloads.length,0);
});
