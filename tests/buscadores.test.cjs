const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function setup() {
  class FakeEvent { constructor(type, init = {}) { this.type=type; Object.assign(this,init); } preventDefault(){this.defaultPrevented=true;} }
  class Element {
    constructor(tag='div') {this.tagName=tag;this.children=[];this.listeners={};this.attributes={};this.dataset={};this.value='';this.disabled=false;this.readOnly=false;}
    setAttribute(name,value){this.attributes[name]=value;}
    removeAttribute(name){delete this.attributes[name];}
    addEventListener(name,fn){(this.listeners[name]??=[]).push(fn);}
    dispatchEvent(event){for(const fn of this.listeners[event.type]??[]) fn(event);return !event.defaultPrevented;}
    emit(type,init){const event=new FakeEvent(type,init);this.dispatchEvent(event);return event;}
    append(...nodes){for(const node of nodes){if(node.parentElement){const previous=node.parentElement.children;previous.splice(previous.indexOf(node),1);}this.children.push(node);node.parentElement=this;}}
    insertBefore(node,before){this.children.splice(this.children.indexOf(before),0,node);node.parentElement=this;}
    replaceChildren(...nodes){for(const child of this.children)child.parentElement=null;this.children=[];this.append(...nodes);}
    contains(node){return this===node||this.children.some(child=>child.contains(node));}
    focus(){if(doc.activeElement!==this){doc.activeElement=this;this.emit('focus');}}
    click(){this.emit('click');}
    scrollIntoView(){this.scrolled=true;}
    get options(){return this.children;}
  }
  const root=new Element();
  const doc={activeElement:null,createElement:tag=>new Element(tag)};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../buscadores.js'),'utf8'),{window:root,document:doc,Event:FakeEvent});
  function picker(rows,{id='operadorInput',label='Operadores',allowCustom=false}={}) {
    const parent=new Element(),input=new Element('input'),list=new Element('datalist');
    input.id=id;input.setAttribute('list',id+'List');
    function setRows(values){list.replaceChildren(...values.map(row=>Object.assign(new Element('option'),row)));}
    setRows(rows);parent.append(input,list);
    const api=root.ttcBuscadores.create({input,list,label,allowCustom});
    const wrapper=input.parentElement.parentElement,options=wrapper.children[1],toggle=input.parentElement.children[1];
    return {input,list,api,wrapper,options,toggle,setRows,type(value){input.value=value;input.emit('input');}};
  }
  return {root,picker};
}

test('operador busca nombres sin acentos y conserva el identificador original al seleccionar',()=>{
  const {picker}=setup();
  const p=picker([
    {value:'123 - SERRANO DE LOZA JESÚS ALBERTO',label:'Jesús Alberto Serrano de Loza | 123 - SERRANO DE LOZA JESÚS ALBERTO'},
    {value:'456 - LÓPEZ ANA',label:'Ana López | 456 - LÓPEZ ANA'}
  ]);
  const events=[];
  p.input.addEventListener('input',()=>events.push('input'));
  p.input.addEventListener('change',()=>events.push('change'));
  p.type('jesus alberto');
  assert.equal(p.options.children.length,1);
  assert.match(p.options.children[0].textContent,/Jesús Alberto/);
  assert.equal(p.input.attributes.list,undefined);
  p.options.children[0].click();
  assert.equal(p.input.value,'123 - SERRANO DE LOZA JESÚS ALBERTO');
  assert.deepEqual(events,['input','input','change']);
  assert.equal(p.options.hidden,true);
  assert.equal(p.input.attributes['aria-expanded'],'false');
});

test('números parciales filtran; flecha muestra todo y abrir otro campo cierra el anterior',()=>{
  const {picker}=setup();
  const tractor=picker([{value:'1670',label:'1670 | FREIGHTLINER | ABC'},{value:'1858',label:'1858 | FREIGHTLINER | DEF'}],{id:'tractorInput',label:'Tractores'});
  const trailer=picker([{value:'7402',label:'7402 | GREAT DANE | 58UV8B'},{value:'7403',label:'7403 | GREAT DANE | 58UV8C'}],{id:'remolqueInput',label:'Remolques'});
  tractor.type('167');
  assert.equal(tractor.options.children.length,1);
  trailer.type('740');
  assert.equal(tractor.options.hidden,true);
  assert.equal(tractor.options.children.length,0);
  assert.equal(trailer.options.children.length,2);
  trailer.options.children[0].click();
  assert.equal(trailer.input.value,'7402');
  tractor.toggle.click();
  assert.equal(tractor.options.children.length,2);
  assert.equal(tractor.options.hidden,false);
  assert.equal(trailer.options.hidden,true);
  tractor.type('999');
  assert.equal(tractor.options.children[0].textContent,'No hay coincidencias.');
});

test('flechas, Enter, Escape y salir del campo permiten seleccionar y cerrar el menú',()=>{
  const {picker}=setup();
  const p=picker([{value:'7402',label:'7402'},{value:'7403',label:'7403'}],{id:'remolqueInput',label:'Remolques'});
  p.input.emit('keydown',{key:'ArrowUp'});
  assert.equal(p.input.attributes['aria-activedescendant'],'remolqueInputOption1');
  assert.equal(p.options.children[1].scrolled,true);
  assert.equal(p.input.emit('keydown',{key:'Enter'}).defaultPrevented,true);
  assert.equal(p.input.value,'7403');
  assert.equal(p.options.hidden,true);
  p.toggle.click();p.input.emit('keydown',{key:'Escape'});
  assert.equal(p.options.hidden,true);
  p.toggle.click();p.wrapper.emit('focusout',{relatedTarget:null});
  assert.equal(p.options.hidden,true);
});

test('carga, bloqueo y cierre de sesión impiden reutilizar opciones antiguas',()=>{
  const {picker,root}=setup();
  const p=picker([]);
  p.api.setDisabled(true);p.toggle.click();
  assert.equal(p.toggle.disabled,true);
  assert.equal(p.options.hidden,true);
  p.setRows([{value:'Operador nuevo',label:'Operador nuevo'}]);p.api.setDisabled(false);p.toggle.click();
  assert.equal(p.options.children[0].textContent,'Operador nuevo');
  p.list.replaceChildren();p.input.value='';p.api.setDisabled(true);root.emit('ttc:signout');
  assert.equal(p.options.hidden,true);
  assert.equal(p.options.children.length,0);
  p.setRows([{value:'Otra sesión',label:'Otra sesión'}]);p.api.setDisabled(false);p.toggle.click();
  assert.equal(p.options.children.length,1);
  assert.equal(p.options.children[0].textContent,'Otra sesión');
});
test('CAAT y SCAC permiten usar otro código sin modificar su catálogo de sugerencias',()=>{
  const {picker}=setup();
  const p=picker([{value:'1FIA'},{value:'3LW8'}],{id:'cruceCaat',label:'CAAT',allowCustom:true});
  p.type('ab12');assert.equal(p.options.children[0].textContent,'Usar «AB12»');
  p.options.children[0].click();assert.equal(p.input.value,'AB12');assert.equal(p.options.hidden,true);
  assert.equal(p.list.options.length,2);
});
