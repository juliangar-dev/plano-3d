// Pruebas de la lectura del plano y del cálculo de superficies.
// Se corren con: node --test
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

// Cargamos los mismos archivos que usa la página, como si estuviéramos en el navegador
const raiz = path.join(__dirname, "..");
const ctx = { window: {}, module: undefined, console };
vm.createContext(ctx);
for (const archivo of ["vendor/dxf-parser.js", "js/leer-plano.js", "js/superficies.js"]) {
  vm.runInContext(fs.readFileSync(path.join(raiz, archivo), "utf8"), ctx, { filename: archivo });
}
ctx.window.DxfParser = ctx.window.DxfParser || ctx.DxfParser;

const plano = ctx.leerPlano(fs.readFileSync(path.join(raiz, "ejemplos", "departamento.dxf"), "utf8"));
const roles = Object.fromEntries(plano.capas.map(c => [c.nombre, c.rol]));

test("lee las unidades del archivo", () => {
  assert.strictEqual(plano.unidad, "m");
});

test("sugiere el rol de cada capa por su nombre", () => {
  assert.strictEqual(roles.MUROS, "muros");
  assert.strictEqual(roles.ABERTURAS, "aberturas");
  assert.strictEqual(roles.LOCALES, "locales");
  assert.strictEqual(roles.COTAS, "plano");
});

test("encuentra las puertas y ventanas con el hueco correcto", () => {
  assert.strictEqual(plano.aberturas.length, 8);
  assert.strictEqual(plano.aberturas.filter(a => a.tipo === "ventana").length, 4);
  // La puerta de entrada mide 0,90 m de ancho y está en un muro de 0,30 m
  const entrada = plano.aberturas.find(a => a.bloque === "PUERTA_090x30");
  const xs = entrada.contorno.map(p => p.x), ys = entrada.contorno.map(p => p.y);
  assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - 0.9) < 1e-6);
  assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 0.3) < 1e-6);
});

test("pasa las medidas a metros según las unidades", () => {
  const enCm = fs.readFileSync(path.join(raiz, "ejemplos", "departamento.dxf"), "utf8")
    .replace(/\$INSUNITS\r?\n\s*70\r?\n\s*6/, m => m.replace(/6$/, "5"));
  const p = ctx.leerPlano(enCm);
  assert.strictEqual(p.unidad, "cm");
  const l = ctx.limites(p.entidades.filter(e => e.capa === "MUROS"));
  assert.ok(Math.abs(l.ancho - 0.083) < 1e-6); // 8,30 unidades en cm = 0,083 m
});

test("calcula el área de un polígono", () => {
  const rect = [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 4, y: 3 }, { x: 0, y: 3 }];
  assert.strictEqual(ctx.areaPoligono(rect), 12);
  const ele = [{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }];
  assert.strictEqual(ctx.areaPoligono(ele), 3);
});

test("nombra cada ambiente con su texto y suma las superficies", () => {
  const s = ctx.superficies(plano, roles);
  const nombres = [...s.locales.map(l => l.nombre)];
  assert.strictEqual(nombres.join(" | "), "LIVING - COCINA | DORMITORIO | BAÑO | PLACARD");
  assert.ok(Math.abs(s.locales[0].area - 4.55 * 5.70) < 1e-6);
  // La superficie cubierta tiene que dar el rectángulo exterior: 8,30 × 6,30
  assert.ok(Math.abs(s.total - 8.30 * 6.30) < 1e-6);
});
