// Calcula la superficie de cada ambiente y los totales del plano.

// Área de un polígono con la fórmula del "zapatero" (shoelace)
function areaPoligono(puntos) {
  let suma = 0;
  for (let i = 0; i < puntos.length; i++) {
    const a = puntos[i], b = puntos[(i + 1) % puntos.length];
    suma += a.x * b.y - b.x * a.y;
  }
  return Math.abs(suma) / 2;
}

// ¿El punto está adentro del polígono? (se cuenta cuántas veces un rayo cruza los lados)
function puntoAdentro(p, puntos) {
  let adentro = false;
  for (let i = 0, j = puntos.length - 1; i < puntos.length; j = i++) {
    const a = puntos[i], b = puntos[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) adentro = !adentro;
  }
  return adentro;
}

function centroide(puntos) {
  const n = puntos.length;
  return { x: puntos.reduce((s, p) => s + p.x, 0) / n, y: puntos.reduce((s, p) => s + p.y, 0) / n };
}

function superficies(plano, roles) {
  const textos = plano.entidades.filter(e => e.tipo === "texto" && roles[e.capa] !== "ocultar");
  const cerrados = rol => plano.entidades.filter(e => roles[e.capa] === rol && e.tipo === "linea" && e.cerrado && e.puntos.length >= 3);

  // Cada ambiente toma como nombre el texto que tenga adentro (si hay)
  const locales = cerrados("locales").map((e, i) => {
    const texto = textos.find(t => puntoAdentro(t.puntos[0], e.puntos) && !/^[\d.,\s]+$/.test(t.texto));
    return { nombre: texto ? texto.texto : `Ambiente ${i + 1}`, area: areaPoligono(e.puntos), centro: centroide(e.puntos) };
  }).sort((a, b) => b.area - a.area);

  const util = locales.reduce((s, l) => s + l.area, 0);
  // Los huecos de puertas y ventanas también son superficie cubierta (están en el espesor del muro)
  const huecos = (plano.aberturas || []).filter(a => roles[a.capa] === "aberturas").reduce((s, a) => s + areaPoligono(a.contorno), 0);
  const muros = cerrados("muros").reduce((s, e) => s + areaPoligono(e.puntos), 0) + huecos;
  return { locales, util, muros, total: util + muros };
}

if (typeof module !== "undefined") module.exports = { areaPoligono, puntoAdentro, superficies };
