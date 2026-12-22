const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ROOT = path.resolve(__dirname, "..");
const FILE_ID = "catalog-photo-1234567890";

function harness(options = {}) {
  const calls = { sheets: 0, drive: 0, public: 0 };
  const matrices = {
    LICENCIAS: [
      ["OPERADOR", "FOTO"],
      ["Ejemplo", `https://drive.google.com/file/d/${FILE_ID}/view`],
    ],
    MARCAS: [
      ["MARCA", "IMAGEN"],
      ["Ejemplo", ""],
    ],
    TRACTORES: [
      ["ECO", "REFERENCIA"],
      ["3608", `https://drive.google.com/file/d/unlisted-1234567890/view`],
    ],
    REMOLQUES: [],
  };
  if (options.matrices) Object.assign(matrices, options.matrices);
  const google = {
    auth: { JWT: class {} },
    sheets: () => ({
      spreadsheets: {
        values: {
          batchGet: async (args) => {
            calls.sheets++;
            calls.ranges = args.ranges;
            return {
              data: {
                valueRanges: Object.entries(matrices).filter(([name]) => args.ranges.includes(name)).map(([name, values]) => ({
                  range: `${name}!A1:B10`,
                  values,
                })),
              },
            };
          },
          get: async () => {
            calls.sheets++;
            return {
              data: {
                values: [
                  ["ID", "NOMBRE", "RUTA_O_URL", "ACTIVA", "PREDETERMINADA"],
                  [
                    "foto",
                    "Foto",
                    `https://drive.google.com/file/d/${FILE_ID}/view`,
                    options.active === false ? "NO" : "SI",
                    "NO",
                  ],
                ],
              },
            };
          },
        },
      },
    }),
    drive: () => ({
      files: {
        get: async (opts) => {
          calls.drive++;
          if (options.driveError)
            throw Object.assign(new Error("Drive"), {
              code: options.driveError,
            });
          return opts.alt
            ? { data: Buffer.from([1, 2, 3]) }
            : {
                data: {
                  mimeType: options.mime || "image/png",
                  size: options.size || "3",
                },
              };
        },
      },
    }),
  };
  const admin = {
    apps: [{}],
    auth: () => ({
      verifyIdToken: async () => ({
        email: options.email || "user@transportesttc.com.mx",
        email_verified: options.verified !== false,
      }),
    }),
  };
  const context = {
    module: { exports: {} },
    Buffer,
    URL,
    AbortSignal,
    process: {
      env: {
        FIREBASE_PROJECT_ID: "test",
        FIREBASE_CLIENT_EMAIL: "test",
        FIREBASE_PRIVATE_KEY: "test",
        GOOGLE_SHEET_ID: "test",
      },
    },
    console: { error() {} },
    fetch: async (url) => {
      calls.public++;
      assert.equal(new URL(url).hostname, "drive.usercontent.google.com");
      if (options.publicHtml)
        return new Response("Sign in", {
          headers: { "Content-Type": "text/html" },
        });
      const bytes = options.publicLarge
        ? Buffer.alloc(8 * 1024 * 1024 + 1)
        : Buffer.from([1, 2, 3]);
      return new Response(bytes, { headers: { "Content-Type": "image/png" } });
    },
  };
  const modules = {};
  function load(file) {
    if (modules[file]) return modules[file];
    const scope = { ...context, module: { exports: {} } };
    scope.require = (name) => {
      if (name === "firebase-admin") return admin;
      if (name === "googleapis") return { google };
      if (name === "../lib/drive-images") return load("lib/drive-images.js");
      throw new Error(`Unexpected dependency ${name}`);
    };
    vm.runInNewContext(fs.readFileSync(path.join(ROOT, file), "utf8"), scope, {
      filename: file,
    });
    modules[file] = scope.module.exports;
    return modules[file];
  }
  async function invoke(
    api = "catalogos",
    { id, catalog = "", authorization = "Bearer test", method = "GET" } = {},
  ) {
    const output = { headers: {} };
    const res = {
      setHeader: (k, v) => (output.headers[k] = v),
      status: (n) => {
        output.status = n;
        return res;
      },
      json: (body) => {
        output.body = body;
        return res;
      },
      send: (body) => {
        output.body = body;
        return res;
      },
    };
    await load(`api/${api}.js`)(
      { method, headers: { authorization }, query: { imageId: id || "", catalog } },
      res,
    );
    return output;
  }
  return { invoke, calls };
}

test("both endpoints require a session and authorized verified domain", async () => {
  for (const api of ["catalogos", "disponibilidad"]) {
    for (const [opts, request, status] of [
      [{}, { authorization: "" }, 401],
      [{ email: "user@example.org" }, {}, 403],
      [{ verified: false }, {}, 403],
    ]) {
      const h = harness(opts);
      assert.equal((await h.invoke(api, request)).status, status);
      assert.equal(h.calls.sheets, 0);
      assert.equal(h.calls.drive, 0);
      assert.equal(h.calls.public, 0);
    }
  }
});
test("catalog response remains compatible and image proxy accepts only photo columns", async () => {
  const h = harness();
  const catalog = await h.invoke();
  assert.equal(catalog.status, 200);
  assert(catalog.body.sheets.LICENCIAS);
  const denied = await h.invoke("catalogos", { id: "unlisted-1234567890" });
  assert.equal(denied.status, 404);
  assert.equal(h.calls.drive, 0);
  const image = await h.invoke("catalogos", { id: FILE_ID });
  assert.equal(image.status, 200);
  assert.equal(image.headers["Content-Type"], "image/png");
  assert.equal(image.headers.Vary, "Authorization");
  assert(Buffer.isBuffer(image.body));
});
test("Americanos data is requested separately and requires the same verified company session", async () => {
  for (const [options,request,status] of [[{},{authorization:""},401],[{email:"user@example.org"},{},403],[{verified:false},{},403]]) {
    const h=harness(options);
    assert.equal((await h.invoke("catalogos",{...request,catalog:"americanos"})).status,status);
    assert.equal(h.calls.sheets,0);
  }
  const h=harness({matrices:{AMERICANOS_OPERADORES:[["NOMBRE","ANAM"],["Ejemplo","ANAM-TEST"]],AMERICANOS_TRACTORES:[["NUM_ECO"]],AMERICANOS_REMOLQUES:[["NUM_ECO"]]}});
  const regular=await h.invoke();assert.equal(regular.body.sheets.AMERICANOS_OPERADORES,undefined);
  const response=await h.invoke("catalogos",{catalog:"americanos"});
  assert.equal(response.status,200);
  assert.equal(response.headers["Cache-Control"],"no-store");
  assert.deepEqual(Array.from(h.calls.ranges),["AMERICANOS_OPERADORES","AMERICANOS_TRACTORES","AMERICANOS_REMOLQUES"]);
  assert.equal(response.body.sheets.LICENCIAS,undefined);
  assert.equal(response.body.sheets.AMERICANOS_OPERADORES[1][1],"ANAM-TEST");
  assert.equal((await h.invoke("catalogos",{catalog:"unknown"})).status,400);
});
test("Drive lookalike hosts cannot authorize an arbitrary photo", async () => {
  const h = harness({
    matrices: {
      LICENCIAS: [["FOTO"], [`https://example.org/file/d/${FILE_ID}/view`]],
    },
  });
  assert.equal((await h.invoke("catalogos", { id: FILE_ID })).status, 404);
  assert.equal(h.calls.drive, 0);
});
test("availability requires the photo to be in an active row", async () => {
  const h = harness({ active: false });
  assert.equal((await h.invoke("disponibilidad", { id: FILE_ID })).status, 404);
  assert.equal(h.calls.drive, 0);
  assert.equal(h.calls.public, 0);
});
test("public fallback works for 403 and 404 and leaves private access first", async () => {
  for (const api of ["catalogos", "disponibilidad"]) {
    for (const driveError of [403, 404]) {
      const h = harness({ driveError });
      assert.equal((await h.invoke(api, { id: FILE_ID })).status, 200);
      assert.equal(h.calls.public, 1);
    }
    const h = harness();
    assert.equal((await h.invoke(api, { id: FILE_ID })).status, 200);
    assert.equal(h.calls.public, 0);
  }
});
test("HTML, oversized streams, and unsupported file types cannot become images", async () => {
  for (const [opts, status] of [
    [{ driveError: 403, publicHtml: true }, 502],
    [{ driveError: 404, publicLarge: true }, 413],
    [{ mime: "application/pdf" }, 415],
    [{ size: String(9 * 1024 * 1024) }, 415],
  ]) {
    const h = harness(opts);
    assert.equal((await h.invoke("catalogos", { id: FILE_ID })).status, status);
  }
});
test("non-GET requests never read catalog or image data", async () => {
  for (const api of ["catalogos", "disponibilidad"]) {
    const h = harness();
    assert.equal(
      (await h.invoke(api, { method: "POST", id: FILE_ID })).status,
      405,
    );
    assert.equal(h.calls.sheets, 0);
    assert.equal(h.calls.drive, 0);
  }
});
