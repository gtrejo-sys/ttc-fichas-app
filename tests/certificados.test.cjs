const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = require('../certificados-core.js');
const row = {economico:'7402', placas:'58UV8B', marca:'GREAT DANE', modelo:2024};

test('fecha local y formato español, incluidos fin de mes y años bisiestos', () => {
  // Esta fecha expone cualquier conversión inadvertida a UTC.
  assert.equal(core.today({getFullYear:()=>2026,getMonth:()=>11,getDate:()=>31,toISOString:()=> '2027-01-01T01:00:00Z'}), '2026-12-31');
  assert.deepEqual(core.dates('2028-02-29'), {long:'29 de febrero del 2028',short:'29 / 02 / 2028'});
  for (const value of ['', '2027-02-29', '2026-04-31', '2026-00-01', '2026-13-01', '2026-12-00', '2026-1-1']) assert.throws(()=>core.dates(value), /fecha válida/);
});

test('las dos páginas utilizan el mismo remolque y fecha; faltantes bloquean exportación', () => {
  const pages = core.pages(row, '2026-12-22');
  assert.equal(pages.length, 2);
  assert.deepEqual(pages[0].map(x=>x.text), ['22 de diciembre del 2026','7402','58UV8B','GREAT DANE','2024']);
  assert.deepEqual(pages[1].map(x=>x.text), ['22 / 12 / 2026','7402','58UV8B']);
  for (const key of Object.keys(row)) assert.throws(()=>core.unit({...row,[key]:''}), /Falta/);
  assert.throws(()=>core.unit(undefined), /Selecciona un remolque/);
});

function controller({deferCatalog = false, deferImages = false} = {}) {
  class Element {
    constructor() { this.value='';this.dataset={};this.children=[];this.listeners={}; }
    addEventListener(name, callback) { (this.listeners[name]??=[]).push(callback); }
    async emit(name) { for (const cb of this.listeners[name]??[]) await cb({preventDefault(){}}); }
    replaceChildren(...children) {this.children=children;}
    append(child){this.children.push(child);}
    setAttribute(){}
    getContext(){return {drawImage(){},scale(){},fillText(){},measureText(text){return {width:text.length*5};}};}
    toDataURL(){return 'data:image/jpeg;base64,test';}
  }
  const elements = new Map();
  const el = id => {if(!elements.has(id)) elements.set(id,new Element());return elements.get(id);};
  let resolveCatalog, calls=0, timer;
  const pending = new Promise(resolve=>resolveCatalog=resolve);
  const images = [];
  class Image { set src(value){if(deferImages) images.push(this); else queueMicrotask(()=>this.onload());} }
  const root=new Element();
  root.ttcCertificadosCore=core;
  root.ttcCatalogos={getRemolques:async()=>{calls++;return deferCatalog?pending:[row];}};
  const saved=[];
  root.jspdf={jsPDF:class {constructor(){this.pages=1;}addPage(){this.pages++;}addImage(){}setProperties(){}save(name){saved.push({name,pages:this.pages});}}};
  const context = {window:root,document:{getElementById:el,createElement:()=>new Element()},Image,setTimeout:cb=>{timer=cb;return 1;},clearTimeout:()=>{timer=null;}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../certificados.js'),'utf8'),context);
  return {el,root,saved,images,resolveCatalog,calls:()=>calls,flush:async()=>{const next=timer;timer=null;await next?.();}};
}

test('selección genera preview automáticamente, fecha editable actualiza descarga y selección inválida la retira', async()=>{
  const c=controller();
  await c.el('btnVistaCertificados').emit('click');
  assert.deepEqual(c.el('certRemolque').children.map(option => [option.value, option.textContent]), [['', 'Selecciona un remolque'], ['7402', '7402']]);
  c.el('certRemolque').value='7402';
  c.el('certFecha').value='2026-12-13';
  await c.el('certRemolque').emit('change');await c.flush();
  assert.equal(c.el('certResultado').hidden,false);
  assert.equal(c.el('certPaginas').children.length,2);
  await c.el('certDescargar').emit('click');
  assert.deepEqual(c.saved,[{name:'Certificados-limpieza-7402-2026-12-13.pdf',pages:2}]);
  c.el('certFecha').value='2026-12-22';await c.el('certFecha').emit('input');
  assert.equal(c.el('certResultado').hidden,true);
  await c.flush();await c.el('certDescargar').emit('click');
  assert.equal(c.saved[1].name,'Certificados-limpieza-7402-2026-12-22.pdf');
  c.el('certRemolque').value='inexistente';await c.el('certRemolque').emit('input');await c.flush();await c.el('certDescargar').emit('click');
  assert.equal(c.el('certResultado').hidden,true);assert.equal(c.saved.length,2);
});

test('cerrar sesión descarta cargas de catálogo pendientes',async()=>{
  const c=controller({deferCatalog:true});
  const opening=c.el('btnVistaCertificados').emit('click');
  await c.root.emit('ttc:signout');c.resolveCatalog([row]);await opening;
  assert.equal(c.el('certRemolque').disabled,true);
  assert.deepEqual(c.el('certRemolque').children.map(option => option.value), ['']);
});

test('cerrar sesión descarta imágenes pendientes e impide descargar un resultado anterior',async()=>{
  const c=controller({deferImages:true});
  await c.el('btnVistaCertificados').emit('click');
  c.el('certRemolque').value='7402';await c.el('certRemolque').emit('input');
  const drawing=c.flush();await c.root.emit('ttc:signout');
  for (const img of c.images) img.onload();await drawing;
  await c.el('certDescargar').emit('click');
  assert.equal(c.el('certResultado').hidden,true);assert.equal(c.saved.length,0);
});
