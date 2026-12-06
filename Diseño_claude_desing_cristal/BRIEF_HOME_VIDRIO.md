# Brief para Claude Code: nueva portada de reality404 (vidrio roto)

La portada `/` pasa a ser la presentación de la empresa **reality404**. Todo lo que hay ahora en `/` (DeviceShowcase con la tablet, proyectos, tecnologías, sobre mí y contacto) se mueve, tal cual, a **`/sobre-mi`**.

## Qué hay en esta carpeta (`Diseño_claude_desing_cristal/`)

| Archivo | Qué es |
| --- | --- |
| `prototipo.html` | Prototipo completo y funcional. Ábrelo en el navegador: **es la referencia exacta** de aspecto, tiempos y comportamiento. Añade `?slow` a la dirección para ver la rotura a cámara lenta. |
| `main.js` | Código fuente del prototipo: three.js, losa, fragmentos, rotura, vistas y gestos táctiles. Está comentado en castellano. |
| `template.html` | HTML y CSS del prototipo: vistas de las secciones, capa DOM accesible y versión estática. |

Las imágenes del prototipo van incrustadas en base64. En la app real salen de `src/assets/` (logo 404, capturas de proyectos, foto) y de `Diseño_claude_desing/reality404-v2/assets/` (logos y fondo de la marca).

## Cómo funciona (resumen; el detalle está en `main.js`)

- **Escena:** WebGL con three.js `0.169.0` (`MeshPhysicalMaterial` + `RoomEnvironment`). Fondo `#050507`. La cámara tiene fov 30°, con 1 unidad = 1 px CSS.
- **Losa:** una barra superior (logo + reality404 · "● Disponible para proyectos" · botón **Pide presupuesto**) y un panel partido en **5 fragmentos**. Cada fragmento es una sección:

  | Fragmento | Qué lleva | Abre |
  | --- | --- | --- |
  | A (grande) | Titular "Tu empresa, sin errores 404." y "Ver servicios →" | Servicios |
  | B | Cómo trabajo | Los 4 pasos |
  | C | Proyectos, con capturas | Proyectos |
  | D | Hablemos | Contacto (también el botón "Pide presupuesto") |
  | E | Sobre mí, con foto | Adelanto con botón a `/sobre-mi` |

- **El texto va impreso en el vidrio:** un canvas 2D por textura, con UV según la posición original en la página. Los cortes "respiran": los puntos derivan con senos y el cursor los empuja. La geometría se reconstruye unas 45 veces por segundo (30 en móvil).
- **Ratón:** la losa se inclina hacia el puntero. El fragmento de debajo se levanta con un muelle (k 170, c 19), se ladea y gana iridiscencia y un brillo plateado bajo el cursor (`onBeforeCompile`).
- **Clic en un fragmento:**
  - Se parte en 4–7 trozos irregulares (Voronoi recortado al fragmento, con esquinas redondeadas) desde el punto del clic.
  - El resto de fragmentos sale despedido alejándose de ese punto.
  - A los 0,3 s aparece la vista de la sección sobre negro, con la astilla "← Volver", que es clicable entera.
- **Volver:** los trozos desaparecen y las 5 piezas vuelven **enteras** con `easeOutBack`.
- **Vertical (móvil):** usa un patrón de cortes propio (`PP`, `CELLSP`): el titular arriba a todo el ancho y 4 secciones en dos filas.
  - En móvil no hay hover: al tocar, el fragmento se levanta; al soltar sin arrastrar, se rompe.
  - En reposo, la losa se mece sola.
  - La resolución de píxel se limita a 1,5 en móvil.
- **Accesibilidad:** una capa DOM transparente, con la misma perspectiva que la cámara, contiene enlaces reales para teclado y lectores de pantalla. Las vistas son HTML normal.
- **Sin WebGL o con `prefers-reduced-motion`:** se muestra una versión estática en HTML con las mismas secciones.
- **Rutas por hash:** `#servicios`, `#proceso`, `#proyectos`, `#contacto`, `#sobre-mi`. Se pueden enlazar directamente.

## Lecciones ya aprendidas (no repetir)

- **No arrancar con tamaño 0.** El navegador puede abrir la página en un marco sin tamaño. Hay que esperar a que `innerWidth` y `innerHeight` sean mayores que 0 antes de crear la escena.
- **Recrear las texturas en cada redimensión.** Las `CanvasTexture` deben crearse de nuevo en cada `resize`; si solo se cambia el tamaño del canvas, el texto sale duplicado.
- **Proteger el bucle de animación.** Envuelve `requestAnimationFrame` en `try/catch`: un error en un fotograma no puede dejar la pantalla en negro.

## Plan de implementación (pregunta a Nico antes de empezar las decisiones marcadas ⚠️)

1. **Rutas:** `/` = nueva portada y `/sobre-mi` = la `HomePage` actual sin cambios.
   - Mueve también su `Nav`.
   - ⚠️ Pregunta si el menú de `/sobre-mi` debe llevar un enlace de vuelta a la portada.
2. **Dependencias:** `npm i three@0.169.0` (+ `@types/three`).
   - Carga la escena con `import()` solo en `/`, para no inflar `/sobre-mi`.
3. **Componentes:**
   - `src/pages/StudioHome.tsx`: contenedor, vistas y enrutado por hash.
   - `src/components/glass/GlassScene.ts`: port de `main.js` a TypeScript como clase con `mount(el)` y `dispose()`, liberando geometrías, texturas, eventos y rAF.
   - `src/components/glass/sections/*.tsx`: las 5 vistas.
   - `src/components/glass/StaticHome.tsx`: la versión sin WebGL.
4. **Contacto:** el formulario de la vista Contacto envía a `POST /api/contact` con `{ name, email, message }`, como el formulario actual.
   - Los chips de "¿Qué te interesa?" se añaden al mensaje, o como campo `interests`.
   - ⚠️ Pregunta si se amplía la API.
5. **Fuentes:** Space Grotesk, Manrope y JetBrains Mono. Espera a `document.fonts.load` antes de pintar las texturas, con un máximo de 2,5 s.
6. **Verificación**, en el navegador real:
   - escritorio y móvil (DevTools: iPhone 13, Pixel 7, iPhone SE);
   - rotura de cada fragmento y vuelta;
   - redimensionar la ventana con la portada abierta;
   - un enlace directo a `/#proyectos`;
   - reduced motion activado;
   - sin errores en consola, y `npm run build` pasa.
7. Antes de desplegar, pasa la skill `seguridad-seo`, como pide `CLAUDE.md`. Añade `title`, `meta description` y Open Graph de la nueva portada.
