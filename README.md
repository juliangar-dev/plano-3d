# Plano 3D

![Pruebas](https://github.com/juliangar-dev/plano-3d/actions/workflows/pruebas.yml/badge.svg)

Lee planos de arquitectura en formato `.dxf` (AutoCAD), los muestra en planta con la superficie de cada ambiente y levanta los muros en 3D, con puertas y ventanas.

**Usalo online:** https://juliangar-dev.github.io/plano-3d/ — el archivo se procesa en tu navegador; no se sube a ningún servidor.

![Planta con superficies](capturas/planta.png)

![Vista 3D](capturas/3d.png)

## Cómo funciona

1. `js/leer-plano.js` lee el `.dxf` con [dxf-parser](https://github.com/gdsestimating/dxf-parser), pasa todas las medidas a metros según las unidades del archivo (`$INSUNITS`) y despieza los bloques insertados (puertas y ventanas).
2. Cada capa del plano tiene un rol: muros, puertas y ventanas, ambientes, dibujo en el piso u ocultar. Se sugiere según el nombre de la capa y se puede cambiar en la página.
3. `js/vista2d.js` dibuja la planta en un `<canvas>`.
4. `js/vista3d.js` levanta los muros con [three.js](https://threejs.org): los muros dibujados como polígonos cerrados se extruyen como sólidos y los dibujados con líneas sueltas, como placas.
5. Las puertas y ventanas son bloques insertados: se toma el rectángulo del hueco y se completa el muro con el dintel, el antepecho y el vidrio. Las alturas se editan en la página (por defecto: muros 2,60 m, puertas 2,05 m, antepecho 0,90 m, ventana 1,10 m).
6. `js/superficies.js` calcula la superficie de cada ambiente con la fórmula del área de un polígono, le asigna el nombre del texto que tiene adentro y suma la superficie útil, la de muros y aberturas, y la cubierta total.

## Cómo preparar tu plano

- **Muros** en su propia capa, idealmente como polilíneas cerradas (también funcionan líneas sueltas).
- **Puertas y ventanas** como bloques. Si el bloque tiene un rectángulo cerrado, ese es el hueco en el muro. Se reconoce una ventana si el nombre del bloque o de la capa contiene "VENT" o "WINDOW".
- **Ambientes** como polilíneas cerradas en una capa aparte, con el nombre del local escrito adentro.
- Exportá desde AutoCAD con **Guardar como → DXF**.

Incluye un plano de ejemplo inventado en `ejemplos/departamento.dxf`.

## Pruebas

Las pruebas (`tests/`) verifican la lectura de unidades, capas y aberturas, y el cálculo de superficies. GitHub Actions las corre en cada cambio:

```
node --test
```
