import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DeviceShowcase, type DeviceShowcaseHandle } from '../../DeviceShowcase';
import { ProjectsCarousel } from '../../projects/ProjectsSection';
import type { Project } from '../../../data/projects';

export function ProjectsView({ active }: { active: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const deviceRef = useRef<DeviceShowcaseHandle>(null);
  const [openProjectId, setOpenProjectId] = useState<string | null>(null);
  const [openTitle, setOpenTitle] = useState('reality404');
  useEffect(() => {
    if (active && ref.current) ref.current.scrollTop = 0;
  }, [active]);

  function handleSelectProject(project: Project, el: HTMLElement) {
    // Proyectos externos: pestaña nueva, sin animación.
    if (project.externalUrl) {
      window.open(project.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    // El dispositivo ampliado sale de la caja de la tarjeta mientras la tarjeta se funde.
    const cardBox = el.getBoundingClientRect();
    setOpenProjectId(project.desktopNavId ?? null);
    setOpenTitle(project.title);
    deviceRef.current?.expand({ kind: 'from', box: cardBox });
    el.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
  }

  return (
    <section ref={ref} className={'view' + ' wide' + (active ? ' on' : '')} id="v-proyectos" aria-hidden={!active}>
      <div className="col">
        <h2>Hecho en reality404.</h2>
        <ProjectsCarousel onSelectProject={handleSelectProject} />
      </div>
      {/* Portal: .view (fixed) atrapa el z-index; en body queda sobre menú y astilla. */}
      {createPortal(<DeviceShowcase ref={deviceRef} floating openProjectId={openProjectId} title={openTitle} />, document.body)}
    </section>
  );
}
