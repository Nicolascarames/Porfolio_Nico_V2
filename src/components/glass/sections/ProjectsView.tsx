import { useEffect, useRef } from 'react';
import { ProjectsCarousel } from '../../projects/ProjectsSection';
import type { Project } from '../../../data/projects';

export function ProjectsView({ active }: { active: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (active && ref.current) ref.current.scrollTop = 0;
  }, [active]);

  // En la portada cada proyecto abre su web en pestaña nueva (abrirlo en la tablet es tema aparte).
  function handleSelectProject(project: Project) {
    const url = project.externalUrl ?? project.liveUrl;
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <section ref={ref} className={'view' + ' wide' + (active ? ' on' : '')} id="v-proyectos" aria-hidden={!active}>
      <div className="col">
        <h2>Hecho en reality404.</h2>
        <ProjectsCarousel onSelectProject={handleSelectProject} />
      </div>
    </section>
  );
}
