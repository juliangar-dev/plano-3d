// Conecta la página: cargar el plano, elegir qué es cada capa y dibujarlo.

const $ = id => document.getElementById(id);
let plano = null;
const roles = {};

const NOMBRES_ROL = {
  muros: "Muros",
  aberturas: "Puertas y ventanas",
  locales: "Ambientes",
  plano: "Dibujo en el piso",
  ocultar: "Ocultar",
};

function cargar(texto, nombreArchivo) {
  try {
    plano = leerPlano(texto);
  } catch (e) {
    $("estado").textContent = "No se pudo leer el archivo. ¿Es un .dxf? (En AutoCAD: Guardar como → DXF)";
    return;
  }
  for (const c of plano.capas) roles[c.nombre] = c.rol;
  reencuadrar = true;
  $("estado").textContent = nombreArchivo;
  mostrarCapas();
  actualizar();
  $("contenido").classList.remove("oculto");
}

function mostrarCapas() {
  $("capas").innerHTML = plano.capas.map(c => `
    <label class="capa">
      <span>${c.nombre} <small>(${c.cantidad})</small></span>
      <select data-capa="${c.nombre}">
        ${Object.entries(NOMBRES_ROL).map(([v, n]) => `<option value="${v}" ${roles[c.nombre] === v ? "selected" : ""}>${n}</option>`).join("")}
      </select>
    </label>`).join("");
}

$("capas").addEventListener("change", e => {
  if (e.target.dataset.capa) {
    roles[e.target.dataset.capa] = e.target.value;
    actualizar();
  }
});

let vista = "planta";
let reencuadrar = true;

document.querySelector(".pestanas").addEventListener("click", e => {
  const b = e.target.closest(".pestana");
  if (!b) return;
  vista = b.dataset.vista;
  document.querySelectorAll(".pestana").forEach(x => x.classList.toggle("activa", x === b));
  $("planta").classList.toggle("oculto", vista !== "planta");
  $("tresd").classList.toggle("oculto", vista !== "tresd");
  $("ayuda3d").classList.toggle("oculto", vista !== "tresd");
  actualizar();
});

for (const id of ["alturaMuros", "alturaPuerta", "antepecho", "altoVentana"]) {
  $(id).oninput = () => plano && actualizar();
}
const medida = (id, porDefecto) => Math.max(0, parseFloat($(id).value) || porDefecto);

let tresdIniciado = false;
function actualizar3D() {
  if (!window.vista3d) return;
  if (!tresdIniciado) { window.vista3d.iniciar($("tresd")); tresdIniciado = true; }
  window.vista3d.actualizar(plano, roles, {
    alturaMuros: Math.max(0.5, medida("alturaMuros", 2.6)),
    alturaPuerta: medida("alturaPuerta", 2.05),
    antepecho: medida("antepecho", 0.9),
    altoVentana: medida("altoVentana", 1.1),
    reencuadrar,
  });
  reencuadrar = false;
}
window.addEventListener("vista3d-lista", () => plano && vista === "tresd" && actualizar3D());

const m2 = n => n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " m²";

function mostrarSuperficies() {
  const s = superficies(plano, roles);
  if (!s.locales.length) {
    $("superficies").innerHTML = `<p class="ayuda">Marcá como "Ambientes" la capa con los contornos cerrados de cada local para ver sus superficies.</p>`;
    return s;
  }
  $("superficies").innerHTML = `
    <table class="sup">
      ${s.locales.map(l => `<tr><td>${l.nombre}</td><td>${m2(l.area)}</td></tr>`).join("")}
      <tr class="total"><td>Superficie útil</td><td>${m2(s.util)}</td></tr>
      ${s.muros ? `<tr><td>Muros y aberturas</td><td>${m2(s.muros)}</td></tr>
      <tr class="total"><td>Superficie cubierta</td><td>${m2(s.total)}</td></tr>` : ""}
    </table>`;
  return s;
}

function actualizar() {
  const sup = mostrarSuperficies();
  if (vista === "planta") dibujarPlanta($("planta"), plano, roles, sup);
  else actualizar3D();

  const muros = plano.entidades.filter(e => roles[e.capa] === "muros");
  const l = limites(muros.length ? muros : plano.entidades);
  $("datos").innerHTML = `
    <div><b>${l.ancho.toFixed(2)} × ${l.alto.toFixed(2)} m</b><span>medidas totales</span></div>
    <div><b>${plano.unidad}</b><span>unidades del archivo</span></div>
    <div><b>${plano.aberturas.filter(a => roles[a.capa] === "aberturas").length}</b><span>puertas y ventanas</span></div>`;
}

$("archivo").onchange = async e => {
  const f = e.target.files[0];
  if (f) cargar(await f.text(), f.name);
};

$("ejemplo").onclick = async () => {
  cargar(await (await fetch("ejemplos/departamento.dxf")).text(), "departamento.dxf (ejemplo)");
};

window.addEventListener("resize", () => plano && actualizar());
