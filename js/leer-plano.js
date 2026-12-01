// Lee un plano .dxf y lo convierte en una lista simple de entidades en metros.
// Usa la librería dxf-parser (vendor/dxf-parser.js) para leer el archivo.

// Código de unidades del encabezado $INSUNITS → cuántos metros es una unidad
const UNIDADES = { 1: ["pulgadas", 0.0254], 2: ["pies", 0.3048], 4: ["mm", 0.001], 5: ["cm", 0.01], 6: ["m", 1] };

// Qué es cada capa, según su nombre (después se puede cambiar a mano)
function rolPorNombre(nombre) {
  if (/muro|pared|wall|mamposter/i.test(nombre)) return "muros";
  if (/abert|puert|vent|door|window/i.test(nombre)) return "aberturas";
  if (/local|ambiente|room|superf/i.test(nombre)) return "locales";
  if (/^defpoints$/i.test(nombre)) return "ocultar";
  return "plano";
}

// Convierte un arco o círculo en una serie de puntos
function arcoAPuntos(centro, radio, desde, hasta) {
  if (hasta < desde) hasta += Math.PI * 2;
  const pasos = Math.max(8, Math.ceil((hasta - desde) / (Math.PI / 24)));
  const puntos = [];
  for (let i = 0; i <= pasos; i++) {
    const a = desde + (hasta - desde) * (i / pasos);
    puntos.push({ x: centro.x + radio * Math.cos(a), y: centro.y + radio * Math.sin(a) });
  }
  return puntos;
}

// Pasa una entidad del DXF a { tipo, puntos, cerrado, texto } (sin transformar)
function simplificar(e) {
  switch (e.type) {
    case "LINE":
      return { tipo: "linea", puntos: e.vertices.map(v => ({ x: v.x, y: v.y })), cerrado: false };
    case "LWPOLYLINE":
    case "POLYLINE":
      return { tipo: "linea", puntos: e.vertices.map(v => ({ x: v.x, y: v.y })), cerrado: !!e.shape };
    case "ARC":
      return { tipo: "linea", puntos: arcoAPuntos(e.center, e.radius, e.startAngle, e.endAngle), cerrado: false };
    case "CIRCLE":
      return { tipo: "linea", puntos: arcoAPuntos(e.center, e.radius, 0, Math.PI * 2), cerrado: true };
    case "TEXT":
    case "MTEXT": {
      const p = (e.halign || e.valign) && e.endPoint ? e.endPoint : (e.startPoint || e.position);
      if (!p) return null;
      const texto = String(e.text || "").replace(/\\P/g, " ").replace(/\{\\[^;]*;|\}/g, "");
      return { tipo: "texto", puntos: [{ x: p.x, y: p.y }], texto, altura: e.textHeight || e.height || 0.2 };
    }
    default:
      return null;
  }
}

// Mueve, escala y rota puntos (para los bloques insertados, como puertas y ventanas)
function transformar(puntos, ins) {
  const sx = ins.xScale ?? 1, sy = ins.yScale ?? 1;
  const r = ((ins.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(r), sin = Math.sin(r);
  return puntos.map(p => {
    const x = p.x * sx, y = p.y * sy;
    return { x: ins.position.x + x * cos - y * sin, y: ins.position.y + x * sin + y * cos };
  });
}

function leerPlano(textoDxf) {
  const parser = new (window.DxfParser.default || window.DxfParser)();
  const dxf = parser.parseSync(textoDxf);

  const codigo = dxf.header && dxf.header["$INSUNITS"];
  let [unidad, factor] = UNIDADES[codigo] || [null, null];

  const entidades = [];
  const aberturas = [];

  function agregar(e, ins, capaPadre) {
    if (e.type === "INSERT") {
      const bloque = dxf.blocks && dxf.blocks[e.name];
      if (!bloque) return;
      // Una abertura es un bloque insertado: guardamos su contorno (el hueco en el muro) para el 3D.
      // Si el bloque tiene un rectángulo cerrado, ese es el hueco; si no, usamos sus líneas sin los arcos
      // (el arco es el barrido de la puerta y no ocupa el muro).
      const puntos = [];
      const hijos = bloque.entities || [];
      const cerrado = hijos.find(h => (h.type === "LWPOLYLINE" || h.type === "POLYLINE") && h.shape);
      for (const hijo of hijos) {
        const s = simplificar(hijo);
        if (s && (cerrado ? hijo === cerrado : hijo.type !== "ARC")) puntos.push(...s.puntos);
        agregar(hijo, e, e.layer);
      }
      if (puntos.length) {
        const xs = puntos.map(p => p.x), ys = puntos.map(p => p.y);
        const caja = [
          { x: Math.min(...xs), y: Math.min(...ys) }, { x: Math.max(...xs), y: Math.min(...ys) },
          { x: Math.max(...xs), y: Math.max(...ys) }, { x: Math.min(...xs), y: Math.max(...ys) },
        ];
        const tipo = /vent|window/i.test(e.name + " " + e.layer) ? "ventana" : "puerta";
        aberturas.push({ capa: e.layer, bloque: e.name, tipo, contorno: transformar(caja, e) });
      }
      return;
    }
    const s = simplificar(e);
    if (!s) return;
    if (ins) s.puntos = transformar(s.puntos, ins);
    s.capa = capaPadre && (!e.layer || e.layer === "0") ? capaPadre : e.layer;
    s.dentroDeBloque = !!ins;
    entidades.push(s);
  }

  for (const e of dxf.entities || []) agregar(e, null, null);

  // Si el archivo no dice sus unidades, las deducimos por el tamaño del dibujo:
  // una vivienda mide decenas de metros, así que miles de unidades son mm y cientos son cm
  if (!factor) {
    const l = limites(entidades.filter(e => !e.dentroDeBloque));
    const tam = Math.max(l.ancho, l.alto);
    [unidad, factor] = tam > 2000 ? ["mm (estimado)", 0.001] : tam > 200 ? ["cm (estimado)", 0.01] : ["m (estimado)", 1];
  }

  // Todo a metros
  const aMetros = p => ({ x: p.x * factor, y: p.y * factor });
  for (const e of entidades) {
    e.puntos = e.puntos.map(aMetros);
    if (e.altura) e.altura *= factor;
  }
  for (const a of aberturas) a.contorno = a.contorno.map(aMetros);

  // Capas con su rol sugerido y cuántas entidades tiene cada una
  const capas = {};
  const colores = (dxf.tables && dxf.tables.layer && dxf.tables.layer.layers) || {};
  for (const e of [...entidades.filter(x => !x.dentroDeBloque), ...aberturas]) {
    const nombre = e.capa || "0";
    capas[nombre] = capas[nombre] || { nombre, rol: rolPorNombre(nombre), cantidad: 0, color: colores[nombre]?.color };
    capas[nombre].cantidad++;
  }

  return { unidad, factor, entidades, aberturas, capas: Object.values(capas) };
}

// Rectángulo que contiene la mayor parte del dibujo, ignorando elementos sueltos muy lejanos
// (por ejemplo, un texto o un bloque olvidado lejos del plano, que achicaría toda la vista)
function limitesPrincipales(entidades) {
  const xs = [], ys = [];
  for (const e of entidades) for (const p of e.puntos) { xs.push(p.x); ys.push(p.y); }
  if (xs.length < 20) return limites(entidades);
  xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
  const q = (arr, f) => arr[Math.floor((arr.length - 1) * f)];
  const minX = q(xs, 0.01), maxX = q(xs, 0.99), minY = q(ys, 0.01), maxY = q(ys, 0.99);
  const margenX = (maxX - minX) * 0.05, margenY = (maxY - minY) * 0.05;
  return { minX: minX - margenX, minY: minY - margenY, maxX: maxX + margenX, maxY: maxY + margenY,
           ancho: maxX - minX + 2 * margenX, alto: maxY - minY + 2 * margenY };
}

// Medidas totales del plano (rectángulo que lo contiene)
function limites(entidades) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const e of entidades) for (const p of e.puntos) {
    minX = Math.min(minX, p.x); minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
  }
  return { minX, minY, maxX, maxY, ancho: maxX - minX, alto: maxY - minY };
}
