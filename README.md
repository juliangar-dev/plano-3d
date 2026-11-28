# Plano 3D

Lee planos de arquitectura en formato `.dxf` (AutoCAD) y los muestra en el navegador.

## Cómo funciona

1. `js/leer-plano.js` lee el `.dxf` con [dxf-parser](https://github.com/gdsestimating/dxf-parser), pasa todas las medidas a metros según las unidades del archivo y despieza los bloques (puertas, ventanas).
2. Cada capa del plano tiene un rol: muros, puertas y ventanas, ambientes, dibujo en el piso u ocultar. Se sugiere según el nombre de la capa y se puede cambiar.
3. `js/vista2d.js` dibuja la planta.
4. `js/vista3d.js` levanta los muros en 3D con [three.js](https://threejs.org): los muros dibujados como polígonos cerrados se extruyen como sólidos y los dibujados con líneas sueltas, como placas. La altura se elige en la página.
5. Las puertas y ventanas son bloques insertados: se toma el rectángulo del hueco y se completa el muro con el dintel, el antepecho y el vidrio, con alturas editables (puerta 2,05 m; antepecho 0,90 m; ventana 1,10 m por defecto).
6. `js/superficies.js` calcula la superficie de cada ambiente (fórmula del área de un polígono) y le asigna el nombre del texto que tiene adentro. Suma la superficie útil, la de muros y aberturas, y la cubierta total.

Incluye un plano de ejemplo inventado en `ejemplos/departamento.dxf`.
