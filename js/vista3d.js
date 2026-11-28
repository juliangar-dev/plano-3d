// Vista 3D con three.js: levanta los muros del plano y permite recorrerlo con el mouse.
import * as THREE from "three";
import { OrbitControls } from "../vendor/OrbitControls.js";

let renderer, escena, camara, controles, grupo;

function iniciar(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio || 1);
  renderer.shadowMap.enabled = true;

  escena = new THREE.Scene();
  escena.background = new THREE.Color("#eef1f2");

  camara = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  controles = new OrbitControls(camara, canvas);
  controles.enableDamping = true;
  controles.maxPolarAngle = Math.PI / 2.05; // que no se pueda mirar desde abajo del piso

  escena.add(new THREE.HemisphereLight("#ffffff", "#b9c2c6", 1.6));
  const sol = new THREE.DirectionalLight("#ffffff", 1.6);
  sol.position.set(8, 14, 6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  escena.add(sol, sol.target);
  escena.userData.sol = sol;

  grupo = new THREE.Group();
  escena.add(grupo);

  (function animar() {
    requestAnimationFrame(animar);
    ajustarTamano();
    controles.update();
    renderer.render(escena, camara);
  })();
}

function ajustarTamano() {
  const c = renderer.domElement;
  const w = c.clientWidth, h = c.clientHeight;
  if (c.width !== Math.floor(w * renderer.getPixelRatio()) || c.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
  }
}

// El plano usa (x, y) en planta; en 3D usamos x hacia la derecha, y hacia arriba y -z hacia el fondo
const a3D = (p, altura = 0) => new THREE.Vector3(p.x, altura, -p.y);

function forma(puntos) {
  return new THREE.Shape(puntos.map(p => new THREE.Vector2(p.x, p.y)));
}

// Un muro dibujado como polígono cerrado se extruye como sólido
function muroSolido(puntos, altura, material) {
  const geo = new THREE.ExtrudeGeometry(forma(puntos), { depth: altura, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2); // la extrusión va en z; la giramos para que vaya hacia arriba
  const m = new THREE.Mesh(geo, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Un muro dibujado con líneas sueltas: cada tramo es una placa fina
function muroLinea(a, b, altura, material) {
  const largo = Math.hypot(b.x - a.x, b.y - a.y);
  if (largo < 0.01) return null;
  const geo = new THREE.BoxGeometry(largo, altura, 0.04);
  const m = new THREE.Mesh(geo, material);
  m.position.set((a.x + b.x) / 2, altura / 2, -(a.y + b.y) / 2);
  m.rotation.y = Math.atan2(b.y - a.y, b.x - a.x);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Un bloque que ocupa el hueco de la abertura entre dos alturas (dintel, antepecho, vidrio)
function tramo(contorno, desde, hasta, material) {
  if (hasta - desde < 0.01) return null;
  const geo = new THREE.ExtrudeGeometry(forma(contorno), { depth: hasta - desde, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, material);
  m.position.y = desde;
  m.castShadow = m.receiveShadow = material.transparent !== true;
  return m;
}

function actualizar(plano, roles, opciones) {
  grupo.clear();
  const altura = opciones.alturaMuros;

  const matMuro = new THREE.MeshStandardMaterial({ color: "#e9e6e0", roughness: 0.9 });
  const matPiso = new THREE.MeshStandardMaterial({ color: "#c9b79c", roughness: 1 });
  const matLinea = new THREE.LineBasicMaterial({ color: "#8b959a" });

  const visibles = plano.entidades.filter(e => roles[e.capa] !== "ocultar" && e.tipo !== "texto");
  if (!visibles.length) return;
  const l = limites(visibles);

  // Piso general, un poco más grande que el plano
  const piso = new THREE.Mesh(
    new THREE.PlaneGeometry(l.ancho + 4, l.alto + 4),
    new THREE.MeshStandardMaterial({ color: "#dfe4e2", roughness: 1 })
  );
  piso.rotation.x = -Math.PI / 2;
  piso.position.set(l.minX + l.ancho / 2, -0.01, -(l.minY + l.alto / 2));
  piso.receiveShadow = true;
  grupo.add(piso);

  for (const e of visibles) {
    const rol = roles[e.capa];
    if (rol === "muros") {
      if (e.cerrado && e.puntos.length >= 3) grupo.add(muroSolido(e.puntos, altura, matMuro));
      else for (let i = 0; i < e.puntos.length - 1; i++) {
        const m = muroLinea(e.puntos[i], e.puntos[i + 1], altura, matMuro);
        if (m) grupo.add(m);
      }
    } else if (rol === "locales" && e.cerrado && e.puntos.length >= 3) {
      const geo = new THREE.ShapeGeometry(forma(e.puntos));
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, matPiso);
      m.position.y = 0.005;
      m.receiveShadow = true;
      grupo.add(m);
    } else if (rol === "plano" || rol === "aberturas") {
      const puntos = e.puntos.map(p => a3D(p, 0.02));
      if (e.cerrado) puntos.push(puntos[0]);
      grupo.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(puntos), matLinea));
    }
  }

  // Puertas: dintel desde la altura de la puerta hasta el techo.
  // Ventanas: antepecho abajo, vidrio en el medio y dintel arriba.
  const matVidrio = new THREE.MeshStandardMaterial({ color: "#9cc7dd", transparent: true, opacity: 0.35, roughness: 0.1 });
  const matMarco = new THREE.MeshStandardMaterial({ color: "#7a5c43", roughness: 0.7 });
  for (const a of plano.aberturas) {
    if (roles[a.capa] !== "aberturas") continue;
    const partes = a.tipo === "ventana"
      ? [
          tramo(a.contorno, 0, opciones.antepecho, matMuro),
          tramo(a.contorno, opciones.antepecho, opciones.antepecho + opciones.altoVentana, matVidrio),
          tramo(a.contorno, opciones.antepecho + opciones.altoVentana, altura, matMuro),
        ]
      : [
          tramo(a.contorno, opciones.alturaPuerta, altura, matMuro),
          tramo(a.contorno, opciones.alturaPuerta - 0.04, opciones.alturaPuerta, matMarco),
        ];
    for (const p of partes) if (p) grupo.add(p);
  }

  // Sombra y cámara centradas en el plano
  const centro = a3D({ x: l.minX + l.ancho / 2, y: l.minY + l.alto / 2 });
  const tam = Math.max(l.ancho, l.alto);
  const sol = escena.userData.sol;
  sol.position.set(centro.x + tam * 0.6, tam * 1.4, centro.z + tam * 0.8);
  sol.target.position.copy(centro);
  Object.assign(sol.shadow.camera, { left: -tam, right: tam, top: tam, bottom: -tam, far: tam * 4 });
  sol.shadow.camera.updateProjectionMatrix();

  if (opciones.reencuadrar) {
    camara.position.set(centro.x + tam * 0.7, tam * 0.9, centro.z + tam * 1.0);
    controles.target.copy(centro);
  }
}

window.vista3d = { iniciar, actualizar };
window.dispatchEvent(new Event("vista3d-lista"));
