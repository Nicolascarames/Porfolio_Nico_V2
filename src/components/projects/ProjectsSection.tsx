import { projects } from '../../data/projects';
import { useSections } from '../../context/SectionsContext';
import type { SectionsConfig } from '../../config/sections';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { ProjectDeck } from './ProjectDeck';
import { ProjectCoverflow } from './ProjectCoverflow';
import { ProjectBento } from './ProjectBento';
import type { ProjectVariantProps } from './types';

const VARIANTS = {
  deck: ProjectDeck,
  coverflow: ProjectCoverflow,
  bento: ProjectBento,
} satisfies Record<SectionsConfig['projects'], (props: ProjectVariantProps) => JSX.Element>;

interface ProjectsSectionProps {
  onSelectProject: ProjectVariantProps['onSelectProject'];
}

/** Solo el carrusel: la variante de config/sections.ts, sin cabecera ni envoltorio de sección. */
export function ProjectsCarousel({ onSelectProject }: ProjectsSectionProps) {
  const sections = useSections();
  // En móvil el Coverflow (tarjetas de 380 px girando en 3D) cae a la baraja, más táctil.
  const isMobile = useMediaQuery('(max-width: 820px)');
  const choice = isMobile && sections.projects === 'coverflow' ? 'deck' : sections.projects;
  const Variant = VARIANTS[choice];
  return <Variant projects={projects} onSelectProject={onSelectProject} />;
}

/** Sección de proyectos: cabecera común + el carrusel. */
export function ProjectsSection({ onSelectProject }: ProjectsSectionProps) {
  return (
    <section id="proyectos" className="border-t border-white/5 py-16 sm:py-[90px]">
      <div className="mb-8 px-5 sm:px-[60px]">
        <span className="r4-eyebrow">Proyectos</span>
        <h2 className="r4-title mt-2.5 text-[clamp(28px,4vw,46px)]">Cosas que he construido</h2>
      </div>
      <div className="mx-auto max-w-[1200px] px-5 sm:px-[60px]">
        <ProjectsCarousel onSelectProject={onSelectProject} />
      </div>
    </section>
  );
}
