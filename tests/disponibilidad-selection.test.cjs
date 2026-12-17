const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Execute the actual gallery controller with its DOM and network boundaries mocked.
function gallery(options = {}) {
  class Element {
    constructor() { this.children = []; this.listeners = {}; this.attributes = {}; this.value = ''; this.classList = { contains: () => false }; }
    replaceChildren(...children) { this.children = children; }
    append(...children) { this.children.push(...children); }
    addEventListener(event, listener) { (this.listeners[event] ??= []).push(listener); }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; if (name === 'src') delete this.src; }
    scrollIntoView() {}
    focus() { this.focused = true; }
    async emit(event) { for (const listener of this.listeners[event] ?? []) await listener(); }
  }
  const elements = new Map();
  const element = id => { if (!elements.has(id)) elements.set(id, new Element()); return elements.get(id); };
  const root = new Element();
  root.ttcAuth = { auth: { currentUser: { getIdToken: async () => 'test-token' } } };
  let random = options.random ?? 0;
  let candidates = options.photos ?? [];
  let fail = false;
  const revoked = [];
  const math = Object.create(Math);
  math.random = () => random;
  class Image {
    set src(value) {
      queueMicrotask(() => (options.failedImages?.includes(value) ? this.onerror : this.onload)?.());
    }
  }
  const context = {
    window: root,
    document: { getElementById: element, createElement: () => new Element() },
    Image, Math: math, console: { warn() {}, error() {} },
    URL: { createObjectURL: () => 'blob:test', revokeObjectURL: url => revoked.push(url) },
    fetch: async url => {
      if (options.fetch) return options.fetch(url);
      if (fail) throw new Error('offline');
      if (url.includes('imageId=')) return { ok: false, status: 404, json: async () => ({error: 'Unavailable'}) };
      return { ok: true, json: async () => ({photos: candidates}) };
    },
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'disponibilidad.js'), 'utf8'), context);
  return {
    element, root, revoked,
    open: () => element('btnVistaDisponibilidad').emit('click'),
    buttons: () => element('disponibilidadCatalogo').children,
    selected: () => element('disponibilidadCatalogo').children.find(b => b.attributes['aria-pressed'] === 'true')?.children[1].textContent,
    setRandom: value => random = value,
    setPhotos: value => candidates = value,
    offline: () => fail = true,
  };
}
const photos = [
  {id: 'a', title: 'First', type: 'builtin', isDefault: true},
  {id: 'b', title: 'Second', type: 'local', path: 'assets/disponibilidad/second.jpg'},
  {id: 'c', title: 'Last', type: 'local', path: 'assets/disponibilidad/last.jpg'},
];

test('starts empty; random selection can reach every active photo and ignores the legacy default', async () => {
  const app = gallery({photos});
  assert.equal(app.buttons().length, 0);
  assert.equal(app.element('generarDisponibilidadBtn').disabled, true);
  assert.equal(app.element('disponibilidadFotoPreview').hidden, true);
  for (const [random, expected] of [[0, 'First'], [0.5, 'Second'], [0.999, 'Last']]) {
    app.setRandom(random);
    await app.open();
    assert.equal(app.selected(), expected);
    assert.equal(app.element('disponibilidadFotoPreview').alt, expected);
    assert.equal(app.element('disponibilidadFotoNombre').textContent, expected);
    assert.equal(app.element('disponibilidadFotoPreview').hidden, false);
    assert.equal(app.buttons().length, 3);
    assert.equal(app.element('generarDisponibilidadBtn').disabled, false);
  }
});

test('manual selection remains available after the random initial choice', async () => {
  const app = gallery({photos, random: 0.999});
  await app.open();
  await app.buttons()[1].emit('click');
  assert.equal(app.selected(), 'Second');
  assert.equal(app.element('disponibilidadFotoPreview').src, '/assets/disponibilidad/second.jpg');
  assert.equal(app.buttons()[1].focused, true);
  assert.equal(app.buttons().filter(b => b.attributes['aria-pressed'] === 'true').length, 1);
});

test('empty catalog and initial network failure never introduce a fixed fallback photo', async () => {
  const app = gallery();
  await app.open();
  assert.equal(app.buttons().length, 0);
  assert.equal(app.element('generarDisponibilidadBtn').disabled, true);
  assert.equal(app.element('disponibilidadFotoPreview').hidden, true);
  assert.equal(app.element('disponibilidadFotoPreview').src, undefined);
  app.offline();
  await app.open();
  assert.equal(app.buttons().length, 0);
  assert.equal(app.element('generarDisponibilidadBtn').disabled, true);
});

test('failed local and Drive images are excluded from selection', async () => {
  const app = gallery({
    photos: [...photos, {id:'d', title:'Private error', type:'drive', fileId:'unavailable1234567890'}],
    random: 0.999,
    failedImages: ['/assets/disponibilidad/last.jpg'],
  });
  await app.open();
  assert.equal(app.selected(), 'Second');
  assert.equal(app.buttons().length, 2);
  assert.match(app.element('disponibilidadCatalogStatus').textContent, /2 foto\(s\)/);
});

test('a later network failure retains previously authorized photos; signout clears everything', async () => {
  const app = gallery({photos});
  await app.open();
  app.offline();
  app.setRandom(0.999);
  await app.open();
  assert.equal(app.selected(), 'Last');
  await app.root.emit('ttc:signout');
  assert.equal(app.buttons().length, 0);
  assert.equal(app.element('generarDisponibilidadBtn').disabled, true);
});

test('a pending catalog response cannot restore photos after signout', async () => {
  let resolve;
  const app = gallery({fetch: () => new Promise(done => resolve = done)});
  const pending = app.open();
  await new Promise(done => setImmediate(done));
  await app.root.emit('ttc:signout');
  resolve({ok: true, json: async () => ({photos})});
  await pending;
  assert.equal(app.buttons().length, 0);
  assert.equal(app.element('generarDisponibilidadBtn').disabled, true);
});
