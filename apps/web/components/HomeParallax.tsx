"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useThemeAsset, type ResolvedThemeAsset } from "../hooks/useThemeAsset";

// Fondo parallax del hero de la home: 5 capas administrables desde
// /admin/theme-assets (slots PARALLAX_1..5, 1 = la de más atrás). Cada capa
// se mueve según su "Distancia" (parallaxDepth, 0 = cerca .. 100 = lejos):
// mientras más lejos, menos se desplaza con el scroll y con el mouse, y eso
// es lo que da la sensación de profundidad.
//
// Capas sin imagen activa no se dibujan; si no hay ninguna, el componente no
// renderiza nada y la home queda exactamente como antes.
//
// CAPAS ANIMADAS (lo más liviano primero):
//   - Sprite sheet (modo "Sprite" en el admin): una tira horizontal de N
//     cuadros animada con CSS (steps), sin JavaScript por cuadro. Es la
//     opción más liviana y la que mejor se ve en pixel art.
//   - GIF / WebP animado: se muestran tal cual con <img> (el backend ya no
//     les borra la animación al optimizarlos).
// Con "reducir movimiento" activado en el sistema, todo queda quieto.
//
// PIXEL A PIXEL: las capas son pixel art a su tamaño nativo (las 5 del mismo
// ancho, hoy 480x192, ver docs/parallax). Se agrandan por un factor ENTERO de
// píxeles físicos de la pantalla (devicePixelRatio incluido) con
// image-rendering: pixelated, así cada píxel del dibujo es un cuadrado
// perfecto e igual en todas las capas. Nada de scale() ni de zoom suavizado.
// El movimiento también se redondea a píxeles físicos para no difuminar.
// La capa de más atrás (el cielo) no se agranda para tapar el alto: por
// encima se rellena con su mismo color y estrellas en la misma cuadrícula.

const SPRITE_KEYFRAMES = `
@keyframes parallax-sprite-slide {
  from { background-position: 0% 0; }
  to { background-position: 100% 0; }
}
@media (prefers-reduced-motion: reduce) {
  .parallax-sprite { animation: none !important; }
}
`;

const LAYERS = [
  { slot: "PARALLAX_1", defaultDepth: 95 }, // cielo estrellado: casi quieto
  { slot: "PARALLAX_2", defaultDepth: 75 }, // montañas
  { slot: "PARALLAX_3", defaultDepth: 50 }, // pueblo
  { slot: "PARALLAX_4", defaultDepth: 25 }, // cipreses y árboles
  { slot: "PARALLAX_5", defaultDepth: 5 }, // primer plano: el que más se mueve
] as const;

// Cuánto puede llegar a moverse la capa más cercana.
const MAX_MOUSE_SHIFT_PX = 28;
const MAX_SCROLL_LAG = 0.6;

type Layer = { asset: ResolvedThemeAsset; depth: number };

export function HomeParallax() {
  const assets = [
    useThemeAsset(LAYERS[0].slot),
    useThemeAsset(LAYERS[1].slot),
    useThemeAsset(LAYERS[2].slot),
    useThemeAsset(LAYERS[3].slot),
    useThemeAsset(LAYERS[4].slot),
  ];

  const layers: Layer[] = [];
  assets.forEach((asset, index) => {
    if (asset) layers.push({ asset, depth: asset.parallaxDepth ?? LAYERS[index].defaultDepth });
  });

  const anchorRef = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Alto en px desde el tope de la página hasta el final del hero.
  const [height, setHeight] = useState<number | null>(null);
  // Ancho real del fondo (100% del body), para cubrir con los sprite sheets.
  const [width, setWidth] = useState(0);

  // El fondo se dibuja en <body> (portal), no dentro del hero: el hero vive
  // en un <main max-w-7xl> y la página tiene overflow-x-hidden, así que
  // cualquier capa dentro quedaba recortada a la columna central. Este
  // efecto mide dónde termina el hero para darle al fondo ese mismo alto.
  const hasLayers = layers.length > 0;
  useEffect(() => {
    const section = anchorRef.current?.parentElement;
    if (!hasLayers || !section) return;

    const measure = () => {
      const rect = section.getBoundingClientRect();
      setHeight(Math.round(rect.bottom + window.scrollY));
      setWidth(document.body.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [hasLayers]);

  useEffect(() => {
    if (layers.length === 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let mouseX = 0;
    let mouseY = 0;
    let frame = 0;

    const render = () => {
      frame = 0;
      const scrollY = window.scrollY;
      layerRefs.current.forEach((el) => {
        if (!el) return;
        const depth = Number(el.dataset.depth) / 100; // 0 cerca .. 1 lejos
        const near = 1 - depth;
        // Scroll: las capas lejanas "se quedan atrás" (bajan junto con el
        // scroll), las cercanas acompañan a la página.
        const y = scrollY * depth * MAX_SCROLL_LAG + mouseY * near * (MAX_MOUSE_SHIFT_PX / 2);
        const x = mouseX * near * MAX_MOUSE_SHIFT_PX;
        el.style.transform = `translate3d(${snap(-x)}px, ${snap(y)}px, 0)`;
      });
    };

    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(render);
    };

    const onPointerMove = (event: PointerEvent) => {
      mouseX = event.clientX / window.innerWidth - 0.5;
      mouseY = event.clientY / window.innerHeight - 0.5;
      schedule();
    };

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    render();

    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("pointermove", onPointerMove);
      if (frame) window.cancelAnimationFrame(frame);
    };
    // Las capas solo cambian cuando llega el fetch de theme-assets.
  }, [layers.length, height]);

  if (layers.length === 0) return null;

  const background = height !== null && (
    // De borde a borde y desde el tope de la página (detrás del navbar) hasta
    // el final del hero. z-0: arriba del fondo de la página, debajo del
    // contenido del hero (que está en un contenedor z-10).
    <div
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 z-0 w-full overflow-hidden"
      style={{ height }}
    >
      <style>{SPRITE_KEYFRAMES}</style>
      {layers.map(({ asset, depth }, index) => (
        // El contenedor recibe el movimiento del parallax; adentro va la
        // imagen fija/animada o el sprite sheet.
        <div
          key={asset.imageUrl}
          ref={(el) => {
            layerRefs.current[index] = el;
          }}
          data-depth={depth}
          className="absolute inset-0 will-change-transform"
        >
          <LayerImage asset={asset} boxWidth={width} boxHeight={height ?? 0} fillAbove={index === 0} />
        </div>
      ))}
      {/* Para que el texto del hero se lea encima y la última capa se funda
          con el resto de la página en vez de cortarse en seco. */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-[rgb(var(--background))]" />
    </div>
  );

  return (
    <>
      {/* Marca invisible dentro del hero, solo para medirlo. */}
      <div ref={anchorRef} aria-hidden="true" className="hidden" />
      {background && createPortal(background, document.body)}
    </>
  );
}

/** Redondea una medida en px CSS al píxel físico más cercano. */
function snap(px: number) {
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;
  return Math.round(px * dpr) / dpr;
}

/**
 * Tamaño en px CSS de un píxel del dibujo (de frameWidth x frameHeight
 * nativos) para la caja del hero. Si el dibujo es más chico que la pantalla,
 * el factor es un ENTERO de píxeles físicos (pixel a pixel): el menor que
 * tapa el ancho y, si se puede sin recortar más de la mitad de los lados,
 * que el paisaje ocupe ~60% del alto (si no, queda tapado por el escenario
 * de videos y arriba solo se ve cielo). Si el dibujo es más grande que la
 * pantalla (una imagen que no es pixel art), se achica normal.
 */
function pixelSize(frameWidth: number, frameHeight: number, needWidth: number, boxHeight: number) {
  const dpr = window.devicePixelRatio || 1;
  const ratio = (needWidth * dpr) / frameWidth;
  if (ratio <= 1) return { css: ratio / dpr, crisp: false };
  const byWidth = Math.ceil(ratio);
  const byHeight = Math.ceil((boxHeight * 0.6 * dpr) / frameHeight);
  const maxCrop = Math.max(byWidth, Math.floor(ratio * 2));
  return { css: Math.max(byWidth, Math.min(byHeight, maxCrop)) / dpr, crisp: true };
}

/**
 * Una capa del fondo (imagen fija, GIF/WebP o sprite sheet horizontal de N
 * cuadros animado con CSS), agrandada pixel a pixel hasta tapar el ancho de
 * la pantalla (más el margen del movimiento del mouse) y apoyada abajo (o
 * donde diga el foco X/Y del admin, offsetX/offsetY; 50/100 = centrado abajo).
 * La capa de más atrás (el cielo) no se agranda para tapar el alto: por
 * encima de ella se dibuja <SkyFill>, con su color y estrellas.
 */
function LayerImage({
  asset,
  boxWidth,
  boxHeight,
  fillAbove,
}: {
  asset: ResolvedThemeAsset;
  boxWidth: number;
  boxHeight: number;
  fillAbove: boolean;
}) {
  const [frame, setFrame] = useState<{ w: number; h: number; sky: string | null } | null>(null);
  const sprite = asset.mode === "SPRITE";
  const frames = sprite ? Math.max(1, asset.frameCount) : 1;

  useEffect(() => {
    let cancelled = false;
    const load = (cors: boolean) => {
      const img = new window.Image();
      // Para leer el color del cielo hace falta CORS; si el CDN no lo da,
      // se carga igual sin CORS y simplemente no hay relleno.
      if (cors) img.crossOrigin = "anonymous";
      img.onload = () => {
        if (!cancelled)
          setFrame({ w: img.naturalWidth / frames, h: img.naturalHeight, sky: cors ? topRowColor(img) : null });
      };
      if (cors) img.onerror = () => load(false);
      img.src = asset.imageUrl;
    };
    load(fillAbove);
    return () => {
      cancelled = true;
    };
  }, [asset.imageUrl, frames, fillAbove]);

  if (!frame || !boxWidth || !boxHeight || !frame.h || !frame.w) return null;

  const px = pixelSize(frame.w, frame.h, boxWidth + 2 * MAX_MOUSE_SHIFT_PX + 4, boxHeight);
  const unit = px.css * (asset.scale || 1);
  const w = frame.w * unit;
  const h = frame.h * unit;
  const left = snap((boxWidth - w) * ((asset.offsetX ?? 50) / 100));
  const top = snap((boxHeight - h) * ((asset.offsetY ?? 100) / 100));
  const rendering = px.crisp ? "pixelated" : "auto";

  const fill =
    fillAbove && frame.sky && top > 0 ? (
      <SkyFill color={frame.sky} unit={unit} left={left} width={w} bottom={top} crisp={px.crisp} />
    ) : null;

  if (!sprite) {
    return (
      <>
        {fill}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={asset.imageUrl}
          alt=""
          decoding="async"
          className="absolute max-w-none"
          style={{ left, top, width: w, height: h, imageRendering: rendering }}
        />
      </>
    );
  }
  return (
    <>
      {fill}
      <div
        className="parallax-sprite absolute"
        style={{
          left,
          top,
          width: w,
          height: h,
          backgroundImage: `url(${JSON.stringify(asset.imageUrl)})`,
          backgroundRepeat: "no-repeat",
          backgroundSize: `${frames * 100}% 100%`,
          imageRendering: rendering,
          animationName: frames > 1 ? "parallax-sprite-slide" : undefined,
          animationDuration: `${frames / Math.max(1, asset.frameRate)}s`,
          animationTimingFunction: `steps(${Math.max(2, frames)}, jump-none)`,
          animationIterationCount: "infinite",
          animationDirection: asset.direction === "PINGPONG" ? "alternate" : "normal",
        }}
      />
    </>
  );
}

/** Color más repetido de la fila de arriba del cielo (o null si no se puede leer). */
function topRowColor(img: HTMLImageElement): string | null {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = 1;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, 1).data;
    const counts = new Map<number, number>();
    let best = -1;
    let bestCount = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 250) continue;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      if (count > bestCount) {
        bestCount = count;
        best = key;
      }
    }
    return best < 0 ? null : `#${best.toString(16).padStart(6, "0")}`;
  } catch {
    // Sin CORS en el CDN el canvas queda "manchado": mejor sin relleno.
    return null;
  }
}

/**
 * Cielo nocturno por encima de la capa del cielo, en la MISMA cuadrícula de
 * píxeles: color liso y estrellas sueltas (siempre las mismas, sacadas de la
 * posición). Se dibuja en un canvas al tamaño nativo y se agranda pixelado.
 */
function SkyFill({
  color,
  unit,
  left,
  width,
  bottom,
  crisp,
}: {
  color: string;
  unit: number;
  left: number;
  width: number;
  bottom: number;
  crisp: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  // Un poco más arriba del tope de la caja: el scroll baja esta capa.
  const cols = Math.ceil(width / unit);
  const rows = Math.ceil((bottom + MAX_MOUSE_SHIFT_PX) / unit) + 1;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, cols, rows);
    const hash = (x: number, y: number) => {
      let h = (x * 374761393 + y * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    for (let y = 0; y < rows; y++) {
      // Se cuenta desde abajo, para que las estrellas no salten si cambia el alto.
      const gy = rows - 1 - y;
      for (let x = 0; x < cols; x++) {
        const r = hash(x, gy);
        if (r > 0.0035) continue;
        if (r < 0.0004) {
          // Estrella grande en cruz.
          ctx.fillStyle = "#f6e9a6";
          ctx.fillRect(x - 1, y, 3, 1);
          ctx.fillRect(x, y - 1, 1, 3);
          ctx.fillStyle = "#fffbe6";
          ctx.fillRect(x, y, 1, 1);
        } else {
          ctx.fillStyle = r < 0.0015 ? "#f1e3a0" : "#4d6db0";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }, [color, cols, rows]);

  return (
    <canvas
      ref={ref}
      width={cols}
      height={rows}
      className="absolute"
      style={{
        left,
        top: snap(bottom - rows * unit + unit),
        width: cols * unit,
        height: rows * unit,
        imageRendering: crisp ? "pixelated" : "auto",
      }}
    />
  );
}
