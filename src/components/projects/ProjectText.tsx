import type { Project } from '../../data/projects';

/** Sin captura ni vídeo: su texto va dentro de la tarjeta (abajo) y no en el bloque de debajo. */
export const hasMedia = (p: Project) => Boolean(p.img || p.video);

/** Título, descripción y etiquetas de un proyecto. */
export function ProjectText({ project }: { project: Project }) {
  return (
    <>
      <h3>{project.title}</h3>
      <p>{project.desc}</p>
      <div className="pv-tags">
        {project.tags.map((t) => (
          <span key={t} className="pv-tag">
            {t}
          </span>
        ))}
      </div>
    </>
  );
}
