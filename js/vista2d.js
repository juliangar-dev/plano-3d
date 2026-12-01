// Dibuja la planta en un <canvas>, con un color por rol de capa.

const COLORES_ROL = {
  muros: "#1f2a30",
  aberturas: "#2f6f8f",
  locales: "#7fae8f",
  plano: "#9aa3a8",
};

function dibujarPlanta(canvas, plano, roles, sup) {
  const ctx = canvas.getContext("2d");
  const escalaPx = window.devicePixelRatio || 1;
  const ancho = canvas.clientWidth, alto = canvas.clientHeight;
  canvas.width = ancho * escalaPx;
  canvas.height = alto * escalaPx;
  ctx.setTransform(escalaPx, 0, 0, escalaPx, 0, 0);
  ctx.clearRect(0, 0, ancho, alto);

  const visibles = plano.entidades.filter(e => roles[e.capa] !== "ocultar");
  if (!visibles.length) return;

  // Escala para que el plano entre con margen (y con el eje Y hacia arriba, como en AutoCAD)
  const l = limitesPrincipales(visibles);
  const margen = 30;
  const esc = Math.min((ancho - margen * 2) / (l.ancho || 1), (alto - margen * 2) / (l.alto || 1));
  const offX = (ancho - l.ancho * esc) / 2, offY = (alto - l.alto * esc) / 2;
  const px = p => [offX + (p.x - l.minX) * esc, alto - offY - (p.y - l.minY) * esc];

  // Primero los locales (relleno suave), después el resto encima
  const orden = { locales: 0, plano: 1, aberturas: 2, muros: 3 };
  visibles.sort((a, b) => (orden[roles[a.capa]] ?? 1) - (orden[roles[b.capa]] ?? 1));

  for (const e of visibles) {
    const rol = roles[e.capa] || "plano";
    const color = COLORES_ROL[rol] || COLORES_ROL.plano;

    if (e.tipo === "texto") {
      const [x, y] = px(e.puntos[0]);
      ctx.fillStyle = "#4b5358";
      ctx.font = `${Math.max(9, e.altura * esc)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(e.texto, x, y);
      continue;
    }

    ctx.beginPath();
    e.puntos.forEach((p, i) => (i ? ctx.lineTo(...px(p)) : ctx.moveTo(...px(p))));
    if (e.cerrado) ctx.closePath();

    if (rol === "locales" && e.cerrado) {
      ctx.fillStyle = "rgba(127, 174, 143, 0.12)";
      ctx.fill();
    }
    if (rol === "muros" && e.cerrado) {
      ctx.fillStyle = "#3b464c";
      ctx.fill();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = rol === "muros" ? 1.4 : 1;
    ctx.stroke();
  }

  // Superficie de cada ambiente, debajo de su nombre
  if (sup) {
    ctx.fillStyle = "#2f6f5e";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const l of sup.locales) {
      const [x, y] = px(l.centro);
      ctx.fillText(l.area.toLocaleString("es-AR", { maximumFractionDigits: 2 }) + " m²", x, y + 16);
    }
  }
}
