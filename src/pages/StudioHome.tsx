import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { ViewId } from '../components/glass/GlassScene';
import '../components/glass/glass.css';
import mark from '../assets/glass/mark.png';
import nico from '../assets/glass/nico.webp';
import giveme from '../assets/glass/giveme.webp';
import babia from '../assets/glass/babia.webp';
import { StaticHome } from '../components/glass/StaticHome';
import { ServicesView } from '../components/glass/sections/ServicesView';
import { ProcessView } from '../components/glass/sections/ProcessView';
import { ProjectsView } from '../components/glass/sections/ProjectsView';
import { ContactView } from '../components/glass/sections/ContactView';
import { BudgetView } from '../components/glass/sections/BudgetView';

// Local copy (not imported from GlassScene) to keep three.js out of this chunk.
const VIEW_IDS = ['servicios', 'proceso', 'proyectos', 'contacto', 'presupuesto', 'sobre-mi'] as const;

const NAV_BEFORE: { id: ViewId; label: string }[] = [
  { id: 'servicios', label: 'Servicios' },
  { id: 'proceso', label: 'Cómo trabajo' },
  { id: 'proyectos', label: 'Proyectos' },
];
const NAV_AFTER: { id: ViewId; label: string }[] = [
  { id: 'contacto', label: 'Hablemos' },
  { id: 'presupuesto', label: 'Presupuesto' },
];

function viewFromHash(): ViewId | null {
  const h = window.location.hash.replace(/^#/, '');
  return (VIEW_IDS as readonly string[]).includes(h) ? (h as ViewId) : null;
}

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function StudioHome() {
  const navigate = useNavigate();
  const [view, setViewRaw] = useState<ViewId | null>(null);
  const [isStatic, setIsStatic] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLAnchorElement>(null);
  const backLabelRef = useRef<HTMLSpanElement>(null);

  // 'sobre-mi' ya no es una vista del cristal: es la página /sobre-mi (replace para que Atrás no rebote).
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const setView = useRef((v: ViewId | null) => {
    if (v === 'sobre-mi') navigateRef.current('/sobre-mi', { replace: true });
    else setViewRaw(v);
  }).current;

  useEffect(() => {
    document.title = 'reality404 — Software a medida';
  }, []);

  useEffect(() => {
    // `cancelled` makes every effect run independent: StrictMode's mount/cleanup/mount
    // and real unmounts can never leave two live scenes or stale state updates.
    let cancelled = false;
    let scene: { dispose(): void } | null = null;
    let removeHash: (() => void) | null = null;

    function enterStatic() {
      if (cancelled || removeHash) return;
      setIsStatic(true);
      setView(viewFromHash());
      const onHash = () => setView(viewFromHash());
      window.addEventListener('hashchange', onHash);
      removeHash = () => window.removeEventListener('hashchange', onHash);
    }

    async function start() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !hasWebGL()) {
        enterStatic();
        return;
      }
      const { GlassScene } = await import('../components/glass/GlassScene');
      if (cancelled) return;
      const s = new GlassScene({
        canvas: canvasRef.current!,
        stage: stageRef.current!,
        overlay: overlayRef.current!,
        back: backRef.current!,
        backLabel: backLabelRef.current!,
        images: { mark, nico, giveme, babia },
        onView: setView,
      });
      scene = s;
      try {
        await s.mount();
      } catch (err) {
        console.error(err);
        s.dispose();
        if (scene === s) scene = null;
        enterStatic();
      }
    }

    void start();
    return () => {
      cancelled = true;
      scene?.dispose();
      scene = null;
      removeHash?.();
    };
  }, []);

  const inView = view !== null;

  return (
    <div className={'studio' + (inView ? ' in-view' : '') + (isStatic ? ' static' : '')}>
      <canvas id="gl" ref={canvasRef} aria-hidden="true" />
      <div id="stage3d" ref={stageRef}>
        <nav id="overlay" ref={overlayRef} aria-label="reality404" />
      </div>

      <a className="vlogo" href="#"><img src={mark} alt="" />reality404</a>
      <nav className="vnav" aria-label="Secciones">
        {NAV_BEFORE.map((n) => (
          <a key={n.id} href={'#' + n.id} className={view === n.id ? 'cur' : undefined}>{n.label}</a>
        ))}
        <Link to="/sobre-mi">Sobre mí</Link>
        {NAV_AFTER.map((n) => (
          <a key={n.id} href={'#' + n.id} className={view === n.id ? 'cur' : undefined}>{n.label}</a>
        ))}
      </nav>
      <a id="back" ref={backRef} href="#" aria-label="Volver"><span ref={backLabelRef}>← Volver</span></a>

      <main>
        <StaticHome />
        <ServicesView active={view === 'servicios'} />
        <ProcessView active={view === 'proceso'} />
        <ProjectsView active={view === 'proyectos'} />
        <ContactView active={view === 'contacto'} />
        <BudgetView active={view === 'presupuesto'} />
      </main>
    </div>
  );
}

export default StudioHome;
