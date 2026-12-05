import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/* ---------- secciones: cada fragmento de vidrio es una ---------- */
export type ViewId = 'servicios' | 'proceso' | 'proyectos' | 'contacto' | 'presupuesto' | 'sobre-mi';
export const VIEWS: readonly ViewId[] = ['servicios', 'proceso', 'proyectos', 'contacto', 'presupuesto', 'sobre-mi'];
// índice de celda → vista. A=servicios (la grande, con el titular), B=proceso, C=proyectos, D=contacto, E=sobre-mi
const CELL_VIEW: readonly ViewId[] = ['servicios', 'proceso', 'proyectos', 'contacto', 'sobre-mi'];
const viewFromHash = (): ViewId | null => { const h = location.hash.slice(1); return (VIEWS as readonly string[]).includes(h) ? (h as ViewId) : null; };

export interface GlassSceneOptions {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  overlay: HTMLElement;
  back: HTMLAnchorElement;
  backLabel: HTMLElement;
  images: { mark: string; nico: string; giveme: string; babia: string };
  onView: (view: ViewId | null) => void;
}

/* ---------- utilidades ---------- */
const SLOW = /[?&]slow\b/.test(location.search) ? .06 : 1;
const easeInCubic = (t: number) => t * t * t;
const easeOutBack = (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Pt { x: number; y: number }
interface Rect { x0: number; y0: number; w: number; h: number }
interface Fly { f: number; vx: number; vy: number; vz: number; ax: THREE.Vector3; ang: number; delay: number }
interface Hit { id: string; cell?: number; nav?: number; label: string; x: number; y: number; w: number; h: number }
interface Meta { title: string; desc: string; descP: string; at: [number, number]; w: number; atP: [number, number]; wP: number; art?: string }
type GlassMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
type PrintMesh = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
interface Frag { group: THREE.Group; mesh: GlassMesh; print: PrintMesh; ax: number; ay: number; fly: Fly; rx?: number; ry?: number }
interface Piece extends Frag { kind: 'cell' | 'nav'; i: number; rect: Rect; lift: number; vl: number; rx: number; vrx: number; ry: number; vry: number; hov: number; inner: Pt[] }
type State = 'home' | 'out' | 'view' | 'back';
interface Phase { px: number; py: number; tx: number; ty: number }

function insetPolygon(pts: Pt[], d: number): Pt[] {
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a.x * b.y - b.x * a.y; }
  const s = area > 0 ? 1 : -1, n = pts.length, lines: { x: number; y: number; dx: number; dy: number }[] = [];
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; lines.push({ x: a.x - dy / L * s * d, y: a.y + dx / L * s * d, dx, dy }); }
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const l1 = lines[(i - 1 + n) % n], l2 = lines[i], den = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(den) < 1e-6) { out.push({ x: l2.x, y: l2.y }); continue; }
    const t = ((l2.x - l1.x) * l2.dy - (l2.y - l1.y) * l2.dx) / den; out.push({ x: l1.x + l1.dx * t, y: l1.y + l1.dy * t });
  }
  return out;
}
function roundedShape(pts: Pt[], r: number, ox: number, oy: number): THREE.Shape {
  const sh = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const la = Math.hypot(a.x - p.x, a.y - p.y) || 1, lb = Math.hypot(b.x - p.x, b.y - p.y) || 1, rr = Math.min(r, la * .4, lb * .4);
    const p1 = { x: p.x + (a.x - p.x) / la * rr, y: p.y + (a.y - p.y) / la * rr }, p2 = { x: p.x + (b.x - p.x) / lb * rr, y: p.y + (b.y - p.y) / lb * rr };
    if (i === 0) sh.moveTo(p1.x - ox, p1.y - oy); else sh.lineTo(p1.x - ox, p1.y - oy);
    sh.quadraticCurveTo(p.x - ox, p.y - oy, p2.x - ox, p2.y - oy);
  }
  sh.closePath(); return sh;
}
const centroid = (pts: Pt[]): Pt => { let x = 0, y = 0; pts.forEach(p => { x += p.x; y += p.y; }); return { x: x / pts.length, y: y / pts.length }; };
function wrapLines(g: CanvasRenderingContext2D, text: string, maxW: number): string[] { const words = text.split(' '), lines: string[] = []; let cur = ''; words.forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }); if (cur) lines.push(cur); return lines; }

export class GlassScene {
  private readonly opts: GlassSceneOptions;
  private disposed = false;
  private readonly ac = new AbortController();
  private readonly timers = new Set<number>();
  private readonly cleanups: (() => void)[] = [];
  private rafId = 0;

  constructor(opts: GlassSceneOptions) { this.opts = opts; }

  /** setTimeout rastreado: se cancela en dispose() y no corre si ya se desmontó. */
  private later(fn: () => void, ms: number) {
    const id = window.setTimeout(() => { this.timers.delete(id); if (!this.disposed) fn(); }, ms);
    this.timers.add(id);
  }

  async mount(): Promise<void> {
    try { await this.start(); } catch (e) { this.dispose(); throw e; }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.ac.abort();
    this.timers.forEach(id => clearTimeout(id)); this.timers.clear();
    for (let i = this.cleanups.length - 1; i >= 0; i--) { try { this.cleanups[i](); } catch (e) { console.error(e); } }
    this.cleanups.length = 0;
    this.opts.overlay.innerHTML = '';
    this.opts.canvas.style.cursor = '';
    document.documentElement.classList.remove('portrait');
  }

  /* ---------- escena ---------- */
  private async start(): Promise<void> {
    const { canvas, stage, overlay: ov, back, backLabel: lab, images, onView } = this.opts;
    const signal = this.ac.signal;
    const later = (fn: () => void, ms: number) => this.later(fn, ms);
    const showView = onView;

    const markImg = new Image(); markImg.src = images.mark;
    const nicoImg = new Image(); nicoImg.src = images.nico;
    const shots = [images.giveme, images.babia].map(src => { const i = new Image(); i.src = src; return i; });
    while (!innerWidth || !innerHeight) { await new Promise(r => setTimeout(r, 100)); if (this.disposed) return; }
    await Promise.race([Promise.all([
      document.fonts.load('600 80px "Space Grotesk"'), document.fonts.load('500 14px "Space Grotesk"'),
      document.fonts.load('500 16px Manrope'), document.fonts.load('500 12px "JetBrains Mono"'),
      ...[markImg, nicoImg, ...shots].map(i => i.decode().catch(() => {}))]), new Promise(r => setTimeout(r, 2500))]);
    if (this.disposed) return;

    const coarse = matchMedia('(pointer: coarse)').matches;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.cleanups.push(() => { renderer.dispose(); renderer.forceContextLoss(); });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setClearColor(0x050507, 1);
    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.cleanups.push(() => pmrem.dispose());
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    this.cleanups.push(() => { envRT.dispose(); roomEnv.dispose(); });
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;
    const camera = new THREE.PerspectiveCamera(30, 1, 10, 20000);
    const key = new THREE.DirectionalLight(0xe6ecff, 1.4); scene.add(key);
    const slab = new THREE.Group(); slab.rotation.order = 'YXZ'; scene.add(slab);

    const glow = { uPointer: { value: new THREE.Vector3() }, uGlow: { value: 0 }, uScale: { value: 300 } };
    function glassMat(irid = .55, withGlow = true) {
      const m = new THREE.MeshPhysicalMaterial({ color: 0x17171b, roughness: .36, clearcoat: .7, clearcoatRoughness: .12, specularIntensity: .7,
        iridescence: irid, iridescenceIOR: 1.3, iridescenceThicknessRange: [250, 650], envMapIntensity: 1 });
      if (withGlow) {
        m.onBeforeCompile = sh => {
          Object.assign(sh.uniforms, glow);
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform vec3 uPointer;\nuniform float uGlow;\nuniform float uScale;')
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float dd = distance(vWPos, uPointer) / uScale; totalEmissiveRadiance += vec3(.66,.68,.78) * .11 * uGlow * exp(-1.6 * dd * dd); }');
        };
        m.customProgramCacheKey = () => 'r4glass';
      }
      return m;
    }
    const mat0 = glassMat();
    this.cleanups.push(() => mat0.dispose());
    const cloneMat = () => { const m = mat0.clone(); m.onBeforeCompile = mat0.onBeforeCompile; m.customProgramCacheKey = mat0.customProgramCacheKey; return m; };

    /* --- patrón de cortes: la celda A (izquierda) es la grande --- */
    const P: Record<string, [number, number]> = { TL: [0, 0], TR: [1, 0], BL: [0, 1], BR: [1, 1], tAB: [.45, 0], tBC: [.665, 0], tCE: [.865, 0], bAD: [.47, 1], bDE: [.79, 1], J0: [.53, .66], J1: [.625, .5], J2: [.8, .44] };
    const DRIFT: Record<string, string> = { tAB: 'x', tBC: 'x', tCE: 'x', bAD: 'x', bDE: 'x', J0: 'xy', J1: 'xy', J2: 'xy' };
    const phase: Record<string, Phase> = {}; Object.keys(DRIFT).forEach(k => phase[k] = { px: rnd(0, 6.28), py: rnd(0, 6.28), tx: rnd(10, 20), ty: rnd(10, 20) });
    // vertical: el titular arriba a todo el ancho y cuatro secciones debajo, en dos filas
    const PP: Record<string, [number, number]> = { TL: [0, 0], TR: [1, 0], BL: [0, 1], BR: [1, 1], lA: [0, .47], rA: [1, .42], lB: [0, .74], rB: [1, .67], bDE: [.55, 1], J0: [.58, .5], J1: [.46, .72], J2: [.63, .86] };
    const DRIFTP: Record<string, string> = { lA: 'y', rA: 'y', lB: 'y', rB: 'y', bDE: 'x', J0: 'xy', J1: 'xy', J2: 'xy' };
    const CELLSP = [['TL', 'TR', 'rA', 'J0', 'lA'], ['lA', 'J0', 'J1', 'lB'], ['J0', 'rA', 'rB', 'J1'], ['lB', 'J1', 'J2', 'bDE', 'BL'], ['J1', 'rB', 'BR', 'bDE', 'J2']];
    Object.keys(DRIFTP).forEach(k => phase[k] = phase[k] || { px: rnd(0, 6.28), py: rnd(0, 6.28), tx: rnd(10, 20), ty: rnd(10, 20) });
    const CELLS = [['TL', 'tAB', 'J0', 'bAD', 'BL'], ['tAB', 'tBC', 'J1', 'J0'], ['tBC', 'tCE', 'J2', 'J1'], ['J0', 'J1', 'J2', 'bDE', 'bAD'], ['tCE', 'TR', 'BR', 'bDE', 'J2']];
    // rótulo de cada sección: posición (u,v) en el panel y ancho, en apaisado y en vertical
    const META: (Meta | null)[] = [
      null,
      { title: 'Cómo trabajo', desc: 'De la idea a producción en cuatro pasos.', descP: 'Cuatro pasos, de la idea a producción.', at: [.48, .1], w: .15, atP: [.06, .53], wP: .36 },
      { title: 'Proyectos', desc: 'BabIA, GiveMe, AI Nav Corp, Desktop Nav.', descP: 'BabIA, GiveMe y más.', at: [.69, .1], w: .13, atP: [.62, .5], wP: .33, art: 'shots' },
      { title: 'Hablemos', desc: 'Cuéntame qué necesitas que exista.', descP: 'Cuéntame qué necesitas.', at: [.56, .73], w: .2, atP: [.06, .79], wP: .4, art: 'live' },
      { title: 'Sobre mí', desc: 'Quién hay detrás de reality404.', descP: 'Quién hay detrás.', at: [.835, .56], w: .14, atP: [.63, .74], wP: .32, art: 'nico' }
    ];

    let W = 0, H = 0, D = 0, bw = 0, bh = 0, S = 1, navH = 0, panelTop = 0, portrait = false, dpr = 1, ph = 0;
    let pieces: Piece[] = [], frags: Frag[] = [], panelTex: THREE.CanvasTexture, navTex: THREE.CanvasTexture, panelHits: Hit[] = [], navHits: Hit[] = [];
    let sliver = null as THREE.Group | null;
    const hover = { cell: -1, nav: -1 };
    const ptr: { x: number; y: number; inside: boolean; nu?: number; nv?: number; lx?: number; ly?: number } = { x: 0, y: 0, inside: false };
    const sliverMat = glassMat(.35, false);
    this.cleanups.push(() => {
      pieces.forEach(p => { p.mesh.geometry.dispose(); p.print.geometry.dispose(); p.mesh.material.dispose(); p.print.material.dispose(); });
      clearFrags();
      if (panelTex) { panelTex.dispose(); navTex.dispose(); }
      if (sliver) sliver.children.forEach(c => (c as THREE.Mesh).geometry.dispose());
      sliverMat.dispose();
    });

    /* --- lo impreso sobre el vidrio --- */
    function drawPanel() {
      const pw = bw, c = panelTex.image as HTMLCanvasElement, g = c.getContext('2d') as CanvasRenderingContext2D;
      c.width = Math.round(pw * dpr); c.height = Math.round(ph * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, pw, ph);
      const hits: Hit[] = [], ls = (v: string) => { if ('letterSpacing' in g) g.letterSpacing = v; };
      const padX = Math.max(22, pw * .04);
      // A: titular + entrada a servicios
      const aW = portrait ? pw * .88 : pw * .38, hovA = hover.cell === 0;
      const eb = Math.max(11, 14 * S), ey = ph * (portrait ? .055 : .12);
      g.textBaseline = 'alphabetic'; g.font = `500 ${eb}px "Space Grotesk"`; g.fillStyle = 'rgba(255,255,255,.42)'; ls(eb * .2 + 'px');
      g.fillText('SOFTWARE A MEDIDA · A CORUÑA', padX, ey); ls('0px');
      const fs = portrait ? Math.min(pw * .115, ph * .056) : Math.min(aW * .17, ph * .14);
      g.font = `600 ${fs}px "Space Grotesk"`; ls(-fs * .045 + 'px');
      let y = ey + fs * 1.2;
      const grad = g.createLinearGradient(0, y - fs, 0, y + fs * 2.2); grad.addColorStop(0, '#e2e3e8'); grad.addColorStop(1, '#b6b7bf'); g.fillStyle = grad;
      g.fillText('Tu empresa,', padX - fs * .04, y); y += fs * .97; g.fillText('sin errores', padX - fs * .04, y); y += fs * .97;
      if (markImg.naturalWidth) { const mh = fs * .74, mw = mh * markImg.naturalWidth / markImg.naturalHeight; g.drawImage(markImg, padX, y - mh, mw, mh); g.fillText('.', padX + mw + fs * .02, y); }
      ls('0px');
      const sub = portrait ? 14 : Math.max(14, 18 * S); g.font = `500 ${sub}px Manrope`; g.fillStyle = 'rgba(255,255,255,.58)'; y += fs * .6;
      const sl = wrapLines(g, portrait ? 'Automatizaciones, apps a medida, NFC y QR, IA y webs para tu empresa.' : 'Automatizaciones, utilidades, apps a medida, NFC y QR, IA y webs para que lo que tu empresa necesita exista y funcione.', aW * .92);
      const short = portrait && ph < 560; if (!short) { sl.forEach((l, i) => g.fillText(l, padX, y + i * sub * 1.5)); y += sl.length * sub * 1.5 + sub * .9; } else y -= sub * .2;
      const bf = Math.max(13, 15 * S); g.font = `600 ${bf}px "Space Grotesk"`;
      const bt = 'Ver servicios →', bwid = g.measureText(bt).width + bf * 2.4, bh2 = bf * 2.9;
      g.fillStyle = hovA ? '#4ade80' : '#e4e5ec'; g.beginPath(); g.roundRect(padX, y, bwid, bh2, 7); g.fill();
      g.fillStyle = '#0a0a0a'; g.textBaseline = 'middle'; g.fillText(bt, padX + bf * 1.2, y + bh2 / 2 + 1);
      hits.push({ id: 'servicios', cell: 0, label: 'Servicios', x: padX, y, w: bwid, h: bh2 });
      g.textBaseline = 'alphabetic';
      // B..E: rótulo de cada sección
      for (let i = 1; i < 5; i++) {
        const m = META[i] as Meta, [u, v] = portrait ? m.atP : m.at, w = (portrait ? m.wP : m.w) * pw, x0 = u * pw, y0 = v * ph, on = hover.cell === i;
        const tf = portrait ? 18 : Math.max(17, 26 * S), df = portrait ? 13 : Math.max(13, 14.5 * S);
        g.font = `600 ${tf}px "Space Grotesk"`; ls(-tf * .02 + 'px'); g.fillStyle = on ? '#ffffff' : '#dcdde3';
        g.fillText(m.title, x0, y0 + tf); ls('0px');
        const tw = g.measureText(m.title).width;
        g.fillStyle = on ? '#4ade80' : 'rgba(255,255,255,.5)'; g.fillText('→', x0 + tw + tf * .35 + (on ? tf * .25 : 0), y0 + tf);
        g.font = `500 ${df}px Manrope`; g.fillStyle = 'rgba(255,255,255,.55)';
        const dl = wrapLines(g, portrait && m.descP ? m.descP : m.desc, w); dl.forEach((l, k) => g.fillText(l, x0, y0 + tf + df * 1.7 + k * df * 1.45));
        const by = y0 + tf + df * 1.7 + dl.length * df * 1.45;
        // detalle visual de cada sección
        if (m.art === 'shots' && shots[0].naturalWidth && !portrait) {
          const sw = Math.min(w * .8, 220 * S * 1.2), sh = sw * .62;
          g.save(); g.globalAlpha = on ? .9 : .55;
          shots.forEach((im, k) => { g.save(); g.translate(x0 + k * sw * .22, by + df * 1.4 + k * sh * .2); g.rotate(-.04 + k * .06); g.beginPath(); g.roundRect(0, 0, sw, sh, 8); g.clip(); g.drawImage(im, 0, 0, sw, sw * im.naturalHeight / im.naturalWidth); g.restore(); });
          g.restore();
        }
        if (m.art === 'live' && !(portrait && ph < 560)) { g.fillStyle = '#4ade80'; g.beginPath(); g.arc(x0 + 5, by + df * 1.6, 4, 0, 6.3); g.fill(); g.font = `500 ${df * .9}px "JetBrains Mono"`; g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText('Disponible para proyectos', x0 + 16, by + df * 1.6 + df * .32); }
        if (m.art === 'nico' && nicoImg.naturalWidth) {
          const sz = portrait ? Math.min(w * .42, ph * .1) : Math.min(w * .7, 130 * S * 1.3); g.save(); g.globalAlpha = on ? .95 : .6; g.beginPath(); g.roundRect(x0, by + df * 1.2, sz, sz * 1.15, 12); g.clip();
          g.drawImage(nicoImg, x0, by + df * 1.2, sz, sz * nicoImg.naturalHeight / nicoImg.naturalWidth); g.restore();
        }
        hits.push({ id: CELL_VIEW[i], cell: i, label: m.title, x: x0 - 8, y: y0 - 4, w: Math.max(tw + tf * 1.4, w) + 16, h: tf + df * 1.9 + dl.length * df * 1.45 + 8 });
      }
      // esquinas
      const cf = Math.max(11, 11 * S * 1.3); g.font = `500 ${cf}px "JetBrains Mono"`; g.fillStyle = 'rgba(255,255,255,.34)';
      if (!portrait) g.fillText('© reality404', padX + 6, ph - Math.max(18, ph * .035));
      if (!portrait) { const ct = 'GET /tu-idea → 200 OK', ctw = g.measureText(ct).width; g.fillText(ct, pw - padX - ctw, ph - Math.max(18, ph * .035)); }
      panelTex.needsUpdate = true; panelHits = hits;
    }
    function drawNav() {
      const c = navTex.image as HTMLCanvasElement, g = c.getContext('2d') as CanvasRenderingContext2D; c.width = Math.round(bw * dpr); c.height = Math.round(navH * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, bw, navH);
      const padX = Math.max(18, bw * .03), cy = navH / 2, hits: Hit[] = [];
      let x = padX;
      if (markImg.naturalWidth) { const mh = Math.min(navH * .34, 26), mw = mh * markImg.naturalWidth / markImg.naturalHeight; g.drawImage(markImg, x, cy - mh / 2, mw, mh); x += mw + 10; }
      const f = Math.max(13, 15 * S * 1.2); g.font = `600 ${f}px "Space Grotesk"`; g.fillStyle = '#f4f3ee'; g.textBaseline = 'middle';
      g.fillText('reality404', x, cy + 1); const brandEnd = x + g.measureText('reality404').width;
      hits.push({ id: 'home', label: 'reality404 — inicio', x: padX, y: 0, w: brandEnd - padX, h: navH });
      // botón principal
      const bf = f * .92; g.font = `600 ${bf}px "Space Grotesk"`; const bt = 'Pide presupuesto', bwid = g.measureText(bt).width + bf * 2.2, bh = Math.min(navH * .62, bf * 2.8);
      const bx = bw - padX - bwid, by = cy - bh / 2, on = hover.nav === 9;
      g.fillStyle = on ? '#4ade80' : '#e4e5ec'; g.beginPath(); g.roundRect(bx, by, bwid, bh, 7); g.fill();
      g.fillStyle = '#0a0a0a'; g.fillText(bt, bx + bf * 1.1, cy + 1);
      hits.push({ id: 'presupuesto', cell: 3, label: 'Pide presupuesto', nav: 9, x: bx, y: by, w: bwid, h: bh });
      // disponibilidad, en el centro (en vertical no cabe: se omite)
      if (!portrait) {
        g.font = `500 ${f * .78}px "JetBrains Mono"`; const st = 'Disponible para proyectos', sw = g.measureText(st).width, sx = bw / 2 - (sw + 18) / 2;
        g.fillStyle = '#4ade80'; g.beginPath(); g.arc(sx + 4, cy, 4, 0, 6.3); g.fill();
        g.fillStyle = 'rgba(74,222,128,.25)'; g.beginPath(); g.arc(sx + 4, cy, 8, 0, 6.3); g.fill();
        g.fillStyle = 'rgba(255,255,255,.62)'; g.fillText(st, sx + 18, cy + 1);
      }
      navTex.needsUpdate = true; navHits = hits;
    }

    /* --- geometría --- */
    const uvFor = (geo: THREE.BufferGeometry, ax: number, ay: number, rect: Rect) => { const pos = geo.attributes.position as THREE.BufferAttribute, uv = geo.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + ax - rect.x0) / rect.w, (pos.getY(i) + ay - rect.y0) / rect.h); uv.needsUpdate = true; };
    function buildPiece(pc: Piece, pts: Pt[]) {
      const depth = 13 * S, bev = 2.6 * S, inner = insetPolygon(pts, 7 * S + bev);
      pc.inner = inner;
      const shape = roundedShape(inner, 20 * S, pc.ax, pc.ay);
      const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 5 });
      const pg = new THREE.ShapeGeometry(shape, 5); uvFor(pg, pc.ax, pc.ay, pc.rect);
      if (pc.mesh.geometry) pc.mesh.geometry.dispose(); if (pc.print.geometry) pc.print.geometry.dispose();
      pc.mesh.geometry = geo; pc.mesh.position.z = -depth; pc.print.geometry = pg; pc.print.position.z = bev + .4;
    }
    function cellPoints(i: number, t: number): Pt[] {
      const PT = portrait ? PP : P, DR = portrait ? DRIFTP : DRIFT, CL = portrait ? CELLSP : CELLS;
      return CL[i].map(k => {
        let [u, v] = PT[k]; const dr = DR[k];
        if (dr) {
          const f = phase[k]; if (dr !== 'y') u += Math.sin(t * 6.283 / f.tx + f.px) * .025; if (dr !== 'x') v += Math.sin(t * 6.283 / f.ty + f.py) * (dr === 'y' ? .025 : .045);
          if (ptr.inside && ptr.nu != null && state === 'home') { const dx = u - ptr.nu, dy = v - (ptr.nv ?? 0), d = Math.hypot(dx * (portrait ? 1 : bw / ph), dy) || 1; if (d < .6) { const s = (1 - d / .6) * .04; if (dr !== 'y') u += dx / d * s; if (dr !== 'x') v += dy / d * s; } }
          u = clamp(u, .03, .97); v = clamp(v, .04, .96); if (dr === 'x') v = PT[k][1]; if (dr === 'y') u = PT[k][0];
        }
        return { x: -bw / 2 + u * bw, y: panelTop - v * ph };
      });
    }

    let state: State = 'home', flyT = 0, clock = 0;
    function layout() {
      W = innerWidth; H = innerHeight; portrait = H > W * 1.05; dpr = coarse ? Math.min(2, Math.max(1.5, devicePixelRatio)) : Math.max(1.5, Math.min(2, devicePixelRatio)); renderer.setPixelRatio(Math.min(coarse ? 1.5 : 2, devicePixelRatio));
      document.documentElement.classList.toggle('portrait', portrait);
      renderer.setSize(W, H, false); camera.aspect = W / H;
      D = (H / 2) / Math.tan(THREE.MathUtils.degToRad(15)); camera.position.set(0, 0, D); camera.near = D * .1; camera.far = D * 4; camera.updateProjectionMatrix();
      key.position.set(-D * .8, D * .9, D);
      const phone = W < 640, mx = phone ? 16 : W * .055, my = phone ? 16 : H * .085;
      bw = W - mx * 2; bh = H - my * 2; S = portrait ? bw / 900 : bw / 1730;
      navH = Math.max(56, bh * .108); panelTop = bh / 2 - navH - 14 * S; ph = bh - navH - 14 * S;
      glow.uScale.value = 300 * S * (portrait ? .6 : 1);
      clearFrags();
      pieces.forEach(p => { slab.remove(p.group); p.mesh.geometry && p.mesh.geometry.dispose(); p.print.geometry && p.print.geometry.dispose(); p.mesh.material.dispose(); p.print.material.dispose(); });
      pieces = [];
      if (panelTex) { panelTex.dispose(); navTex.dispose(); }
      panelTex = new THREE.CanvasTexture(document.createElement('canvas')); navTex = new THREE.CanvasTexture(document.createElement('canvas'));
      [panelTex, navTex].forEach(t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; });
      drawPanel(); drawNav();
      const panelRect = { x0: -bw / 2, y0: panelTop - ph, w: bw, h: ph }, navRect = { x0: -bw / 2, y0: bh / 2 - navH, w: bw, h: navH };
      const make = (kind: 'cell' | 'nav', i: number, tex: THREE.CanvasTexture, rect: Rect): Piece => {
        const group = new THREE.Group(), mesh = new THREE.Mesh(undefined, cloneMat()), print = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
        group.add(mesh); group.add(print); slab.add(group);
        const pc: Piece = { kind, i, group, mesh, print, rect, lift: 0, vl: 0, rx: 0, vrx: 0, ry: 0, vry: 0, hov: 0, ax: 0, ay: 0, inner: [], fly: { f: 0, vx: 0, vy: 0, vz: 0, ax: new THREE.Vector3(), ang: 0, delay: 0 } };
        mesh.userData.pc = pc; return pc;
      };
      for (let i = 0; i < 5; i++) { const pc = make('cell', i, panelTex, panelRect), pts = cellPoints(i, clock), c = centroid(pts); pc.ax = c.x; pc.ay = c.y; buildPiece(pc, pts); pieces.push(pc); }
      const nav = make('nav', 0, navTex, navRect), np = [{ x: -bw / 2 - 7 * S, y: bh / 2 + 7 * S }, { x: bw / 2 + 7 * S, y: bh / 2 + 7 * S }, { x: bw / 2 + 7 * S, y: bh / 2 - navH - 7 * S }, { x: -bw / 2 - 7 * S, y: bh / 2 - navH - 7 * S }];
      nav.ax = 0; nav.ay = bh / 2 - navH / 2; buildPiece(nav, np); pieces.unshift(nav);
      if (state === 'out') state = 'view';
      if (state === 'back') state = 'home';
      pieces.forEach(p => { p.fly = { f: state === 'view' ? 1 : 0, ...flyParams(p, { x: 0, y: 0 }) }; p.group.visible = state !== 'view'; });
      buildOverlay(); buildSliver();
    }

    /* --- añicos de la celda pulsada: abanico de triángulos desde el punto del clic --- */
    function clearFrags() { frags.forEach(f => { slab.remove(f.group); f.mesh.geometry.dispose(); f.print.geometry.dispose(); f.mesh.material.dispose(); f.print.material.dispose(); }); frags = []; }
    const inPoly = (p: Pt, poly: Pt[]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
    function clipHalf(poly: Pt[], a: Pt, b: Pt): Pt[] { // deja la parte más cerca de a que de b
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, nx = b.x - a.x, ny = b.y - a.y, side = (p: Pt) => (p.x - mx) * nx + (p.y - my) * ny, out: Pt[] = [];
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i], q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
        if (sp <= 0) out.push(p);
        if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) { const t = sp / (sp - sq); out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }); }
      }
      return out;
    }
    const polyArea = (poly: Pt[]) => { let a = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; a += p.x * q.y - q.x * p.y; } return Math.abs(a / 2); };
    function shatterCell(pc: Piece, o: Pt) {
      clearFrags();
      const poly = pc.inner, depth = 13 * S, bev = 2.2 * S, area = polyArea(poly);
      const c0 = centroid(poly); let ox = o.x, oy = o.y; if (!inPoly({ x: ox, y: oy }, poly)) { ox = c0.x; oy = c0.y; }
      // semillas: el punto del clic y otras repartidas, separadas entre sí
      const n = clamp(Math.round(area / Math.pow(300 * S, 2)), 4, 7), seeds: Pt[] = [{ x: ox, y: oy }], minD = Math.sqrt(area / n) * .55;
      const xs = poly.map(p => p.x), ys = poly.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      let tries = 0;
      while (seeds.length < n && tries++ < 400) { const p = { x: rnd(x0, x1), y: rnd(y0, y1) }; if (inPoly(p, poly) && seeds.every(s => Math.hypot(s.x - p.x, s.y - p.y) > minD)) seeds.push(p); }
      seeds.forEach((sd, i) => {
        let cell = poly.slice();
        seeds.forEach((other, j) => { if (i !== j && cell.length > 2) cell = clipHalf(cell, sd, other); });
        if (cell.length < 3 || polyArea(cell) < 400 * S * S) return;
        const c = centroid(cell), inner = insetPolygon(cell, 4 * S + bev);
        const sh = roundedShape(inner, 14 * S, c.x, c.y);
        const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 5 });
        const pg = new THREE.ShapeGeometry(sh, 5); uvFor(pg, c.x, c.y, pc.rect);
        const mat = cloneMat(); mat.iridescence = .9; mat.envMapIntensity = 1.7;
        const mesh = new THREE.Mesh(geo, mat), print = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ map: panelTex, transparent: true, depthWrite: false, toneMapped: false }));
        mesh.position.z = -depth; print.position.z = bev + .4;
        const group = new THREE.Group(); group.add(mesh); group.add(print); slab.add(group);
        const dx = c.x - ox, dy = c.y - oy, L = Math.hypot(dx, dy) || 1, sp = (i === 0 ? rnd(150, 300) : rnd(500, 1000)) * S * (portrait ? 1.6 : 1);
        frags.push({ group, mesh, print, ax: c.x, ay: c.y, fly: { f: 0, vx: dx / L * sp, vy: dy / L * sp - rnd(100, 300) * S, vz: (i === 0 ? rnd(900, 1200) : rnd(350, 800)) * S,
          ax: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-.5, .5)).normalize(), ang: rnd(1.6, 3.4), delay: L / (3200 * S) } });
      });
    }

    /* --- vuelo: todo se aleja del punto de rotura --- */
    function flyParams(p: { ax: number; ay: number }, o: Pt): Omit<Fly, 'f'> {
      const dx = p.ax - o.x, dy = p.ay - o.y, L = Math.hypot(dx, dy) || 1, sp = rnd(600, 1100) * S * (portrait ? 1.6 : 1);
      return { vx: dx / L * sp + rnd(-80, 80) * S, vy: dy / L * sp * .8 - rnd(200, 420) * S, vz: rnd(420, 800) * S,
        ax: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), ang: rnd(2, 3.6), delay: .06 + L / (2600 * S) * .35 };
    }
    function go(view: ViewId | null, cell?: number, origin?: Pt) {
      if (state === 'home' && view) {
        if (cell == null) cell = CELL_VIEW.indexOf(view);
        const pc = pieces.find(p => p.kind === 'cell' && p.i === cell);
        const o = origin || (pc ? { x: pc.ax, y: pc.ay } : { x: 0, y: 0 });
        pieces.forEach(p => p.fly = { f: 0, ...flyParams(p, o) });
        if (pc) { shatterCell(pc, o); pc.group.visible = false; pc.fly.delay = 0; }
        state = 'out'; flyT = 0;
        later(() => showView(view), 300); later(() => { sl.target = 1; if (sliver) sliver.visible = true; }, 320);
      } else if (state === 'view' && view) showView(view);
      else if (state === 'view' && !view) {
        showView(null); sl.target = 0;
        later(() => { state = 'back'; flyT = 0; clearFrags(); pieces.forEach(p => p.group.visible = true); }, 180);
      }
    }
    let pendingCell: number | null = null, pendingOrigin: Pt | null = null;
    addEventListener('hashchange', () => { const v = viewFromHash(); go(v, pendingCell ?? undefined, pendingOrigin ?? undefined); pendingCell = pendingOrigin = null; }, { signal });
    const navigate = (view: ViewId, cell?: number, origin?: Pt) => { pendingCell = cell ?? null; pendingOrigin = origin ?? null; if (location.hash === '#' + view) go(view, cell, origin); else location.hash = view; };
    back.addEventListener('click', e => { e.preventDefault(); history.pushState(null, '', location.pathname + location.search); go(null); }, { signal });

    /* --- capa DOM transparente: foco de teclado y lectores de pantalla --- */
    function buildOverlay() {
      stage.style.perspective = D + 'px';
      Object.assign(ov.style, { left: (W - bw) / 2 + 'px', top: (H - bh) / 2 + 'px', width: bw + 'px', height: bh + 'px' });
      ov.innerHTML = '';
      const add = (h: Hit, top: number) => {
        const a = document.createElement('a'); a.className = 'hit'; a.textContent = h.label;
        a.href = h.id === 'home' ? '#' : '#' + h.id;
        Object.assign(a.style, { left: h.x + 'px', top: (top + h.y) + 'px', width: h.w + 'px', height: h.h + 'px' });
        const set = (v: boolean) => { if (h.nav != null) { hover.nav = v ? h.nav : -1; drawNav(); } hover.cell = v && h.cell != null ? h.cell : -1; drawPanel(); };
        a.addEventListener('focus', () => set(true)); a.addEventListener('blur', () => set(false));
        if (h.nav != null) { a.addEventListener('mouseenter', () => set(true)); a.addEventListener('mouseleave', () => set(false)); }
        a.addEventListener('click', e => { if (h.id === 'home') return; e.preventDefault(); navigate(h.id as ViewId, h.cell); });
        ov.appendChild(a);
      };
      navHits.forEach(h => add(h, 0)); panelHits.forEach(h => add(h, navH + 14 * S));
    }

    /* --- astilla "← Volver" --- */
    const sl = { s: 0, target: 0, vs: 0, tip: 0, hov: false };
    function buildSliver() {
      if (sliver) { scene.remove(sliver); (sliver.children[0] as THREE.Mesh).geometry.dispose(); }
      const k = W / 1918, F = portrait ? [[.58, .095], [.86, .05], [.92, .125], [.6, .13]] : [[.147, .243], [.252, .169], [.287, .277], [.151, .258]];
      const pts = F.map(([fx, fy]) => ({ x: fx * W - W / 2, y: H / 2 - fy * H })), c = centroid(pts);
      const geo = new THREE.ExtrudeGeometry(roundedShape(pts, 20 * k, c.x, c.y), { depth: 11 * k, bevelEnabled: true, bevelThickness: 2.4 * k, bevelSize: 2 * k, bevelSegments: 3, curveSegments: 6 });
      const m = new THREE.Mesh(geo, sliverMat); m.position.z = -11 * k;
      sliver = new THREE.Group(); sliver.add(m); sliver.position.set(c.x, c.y, 0); sliver.scale.setScalar(.001); sliver.visible = state === 'view'; if (state === 'view') sl.s = sl.target = 1; scene.add(sliver);
      const sx = F.map(f => f[0] * W), sy = F.map(f => f[1] * H), x0 = Math.min(...sx) - 10, y0 = Math.min(...sy) - 10, x1 = Math.max(...sx) + 10, y1 = Math.max(...sy) + 10;
      Object.assign(back.style, { left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px',
        clipPath: 'polygon(' + F.map(([fx, fy]) => (fx * W - x0) + 'px ' + (fy * H - y0) + 'px').join(',') + ')' });
      Object.assign(lab.style, { left: (c.x + W / 2 - x0) + 'px', top: (H / 2 - c.y - y0) + 'px' });
    }
    back.addEventListener('mouseenter', () => sl.hov = true, { signal }); back.addEventListener('mouseleave', () => sl.hov = false, { signal });

    /* --- puntero: hover y clic sobre los fragmentos --- */
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), tmpV = new THREE.Vector3();
    let hitPc = null as Piece | null, down = null as { x: number; y: number; touch: boolean } | null;
    addEventListener('pointermove', e => { if (e.pointerType === 'touch' && !down) return; ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; ptr.inside = true; }, { signal });
    document.documentElement.addEventListener('pointerleave', () => { ptr.inside = false; }, { signal });
    addEventListener('blur', () => { ptr.inside = false; }, { signal });
    addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; if (down.touch) { ptr.x = e.clientX / W * 2 - 1; ptr.y = e.clientY / H * 2 - 1; ptr.inside = true; } }, { signal });
    addEventListener('pointercancel', () => { down = null; ptr.inside = false; }, { signal });
    addEventListener('pointerup', e => {
      const d0 = down; down = null;
      if (d0 && d0.touch) later(() => { if (!down) ptr.inside = false; }, 260);
      if (!d0 || state !== 'home' || (e.target as Element | null)?.closest('a,button')) return;
      if (Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > (d0.touch ? 14 : 8)) return;
      if (hitPc && hitPc.kind === 'cell') navigate(CELL_VIEW[hitPc.i], hitPc.i, { x: ptr.lx ?? 0, y: ptr.ly ?? 0 });
    }, { signal });

    const tilt = { x: 0, y: 0 }; let last = performance.now(), rebuildAcc = 0, resizeT: number | undefined;
    this.cleanups.push(() => clearTimeout(resizeT));
    addEventListener('resize', () => { clearTimeout(resizeT); resizeT = window.setTimeout(() => { if (!this.disposed && innerWidth && innerHeight) layout(); }, 120); }, { signal });

    layout();
    const startView = viewFromHash();
    if (startView) { state = 'view'; pieces.forEach(p => p.group.visible = false); showView(startView); sl.target = sl.s = 1; if (sliver) sliver.visible = true; }
    else { pieces.forEach(p => p.fly = { f: 1, ...flyParams(p, { x: 0, y: 0 }) }); state = 'back'; flyT = 0; }

    const frame = (now: number) => {
      if (this.disposed) return;
      try { step(now); } catch (e) { console.error(e); last = now; }
      this.rafId = requestAnimationFrame(frame);
    };
    const step = (now: number) => {
      const realDt = Math.min(.25, (now - last) / 1000), dt = Math.min(.05, realDt); last = now; clock += dt;
      const home = state === 'home';
      const idle = coarse && !ptr.inside && home, a = 1 - Math.exp(-dt / .3), tx = ptr.inside && home ? ptr.x : idle ? Math.sin(clock * .45) * .45 : 0, ty = ptr.inside && home ? ptr.y : idle ? Math.cos(clock * .33) * .35 : 0;
      tilt.y += ((tx * 7 - 1.2) * Math.PI / 180 - tilt.y) * a; tilt.x += ((ty * 5.5 - .8) * Math.PI / 180 - tilt.x) * a;
      slab.rotation.set(tilt.x, tilt.y, 0); ov.style.transform = `rotateY(${tilt.y}rad) rotateX(${-tilt.x}rad)`; slab.updateMatrixWorld(true);
      // qué fragmento hay bajo el puntero
      let rayHit = null as Piece | null;
      if (ptr.inside && home) {
        ndc.set(ptr.x, -ptr.y); ray.setFromCamera(ndc, camera);
        const hits = ray.intersectObjects(pieces.map(p => p.mesh), false);
        if (hits.length) { rayHit = hits[0].object.userData.pc as Piece; glow.uPointer.value.copy(hits[0].point); }
        plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1).applyQuaternion(slab.quaternion), new THREE.Vector3());
        if (ray.ray.intersectPlane(plane, tmpV)) {
          if (!hits.length) glow.uPointer.value.copy(tmpV);
          const local = slab.worldToLocal(tmpV.clone()), u = (local.x + bw / 2) / bw, v = (panelTop - local.y) / ph;
          ptr.nu = u; ptr.nv = v; ptr.lx = local.x; ptr.ly = local.y;
        }
      }
      // pasar por un enlace del menú levanta su fragmento
      const navCell = hover.nav === 9 ? 3 : -1;
      const lifted = navCell >= 0 && home ? pieces.find(p => p.kind === 'cell' && p.i === navCell) : rayHit;
      hitPc = rayHit;
      const cellOn = lifted && lifted.kind === 'cell' ? lifted.i : -1;
      if (cellOn !== hover.cell && document.activeElement?.classList?.contains('hit') !== true) { hover.cell = cellOn; drawPanel(); }
      canvas.style.cursor = rayHit && rayHit.kind === 'cell' ? 'pointer' : '';
      glow.uGlow.value += ((rayHit ? 1 : 0) - glow.uGlow.value) * (1 - Math.exp(-dt / .15));
      rebuildAcc += dt;
      if (rebuildAcc > (coarse ? 1 / 30 : 1 / 45) && home) { rebuildAcc = 0; pieces.forEach(p => { if (p.kind === 'cell') buildPiece(p, cellPoints(p.i, clock)); }); }
      pieces.forEach(p => {
        const on = p === lifted;
        p.hov += ((on ? 1 : 0) - p.hov) * (1 - Math.exp(-dt / .12));
        p.mesh.material.iridescence = .55 + .3 * p.hov; p.mesh.material.envMapIntensity = 1 + .9 * p.hov;
        let rxT = 0, ryT = 0; const lt = on ? (p.kind === 'nav' ? 32 : 50) * S : 0;
        if (on && p === rayHit && ptr.lx != null && ptr.ly != null) { const r = Math.max(120 * S, Math.sqrt(p.rect.w * p.rect.h) * .3); ryT = clamp((ptr.lx - p.ax) / r, -1, 1) * .24 * (p.kind === 'nav' ? .25 : 1); rxT = -clamp((ptr.ly - p.ay) / r, -1, 1) * .24 * (p.kind === 'nav' ? .6 : 1); }
        const k = 170, c = 19;
        p.vl += (k * (lt - p.lift) - c * p.vl) * dt; p.lift += p.vl * dt;
        p.vrx += (k * (rxT - p.rx) - c * p.vrx) * dt; p.rx += p.vrx * dt;
        p.vry += (k * (ryT - p.ry) - c * p.vry) * dt; p.ry += p.vry * dt;
      });
      // vuelo
      if (state === 'out' || state === 'back') {
        flyT += realDt * SLOW; let done = true;
        const upd = (p: Frag, isFrag: boolean) => {
          const dur = isFrag ? .8 : .72, t = clamp((flyT - p.fly.delay * (state === 'back' ? .6 : 1)) / dur, 0, 1); if (t < 1) done = false;
          p.fly.f = state === 'out' ? (isFrag ? t * (.55 + .45 * t) : easeInCubic(t)) : 1 - easeOutBack(t);
        };
        pieces.forEach(p => upd(p, false)); frags.forEach(f => upd(f, true));
        if (done) {
          if (state === 'out') { state = 'view'; pieces.forEach(p => p.group.visible = false); frags.forEach(f => f.group.visible = false); }
          else { state = 'home'; pieces.forEach(p => { p.fly.f = 0; p.group.visible = true; }); clearFrags(); }
        }
      }
      const place = (p: Frag, extra: number) => {
        const f = p.fly ? p.fly.f : 0, g = p.group;
        g.position.set(p.ax + p.fly.vx * f, p.ay + p.fly.vy * f - 600 * S * f * Math.abs(f), (extra || 0) + p.fly.vz * f);
        g.quaternion.setFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, 0, 'XYZ'));
        if (f) g.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(p.fly.ax, p.fly.ang * f));
      };
      pieces.forEach(p => place(p, p.lift)); frags.forEach(f => place(f, 0));
      // astilla
      sl.vs += (120 * (sl.target - sl.s) - 16 * sl.vs) * dt; sl.s += sl.vs * dt;
      if (sliver) {
        sliver.scale.setScalar(Math.max(.001, sl.s)); if (sl.target === 0 && sl.s < .02) sliver.visible = false;
        sl.tip += ((sl.hov ? .14 : 0) - sl.tip) * (1 - Math.exp(-dt / .12));
        sliver.rotation.set(.08 + Math.sin(clock * 6.2) * .03 + sl.tip * .6, -.16 + Math.sin(clock * 5.3 + 1) * .04 - sl.tip, 0);
        back.style.opacity = String(clamp(sl.s, 0, 1));
      }
      renderer.render(scene, camera);
    };
    this.rafId = requestAnimationFrame(frame);
  }
}
