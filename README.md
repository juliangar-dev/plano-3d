# Plano 3D

Lee planos de arquitectura en formato `.dxf` (AutoCAD) y los muestra en el navegador.

## Cómo funciona

1. `js/leer-plano.js` lee el `.dxf` con [dxf-parser](https://github.com/gdsestimating/dxf-parser), pasa todas las medidas a metros según las unidades del archivo y despieza los bloques (puertas, ventanas).
2. Cada capa del plano tiene un rol: muros, puertas y ventanas, ambientes, dibujo en el piso u ocultar. Se sugiere según el nombre de la capa y se puede cambiar.
3. `js/vista2d.js` dibuja la planta.

Incluye un plano de ejemplo inventado en `ejemplos/departamento.dxf`.
