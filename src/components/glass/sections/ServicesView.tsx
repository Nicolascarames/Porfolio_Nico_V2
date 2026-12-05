import { useEffect, useRef } from 'react';

export function ServicesView({ active }: { active: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (active && ref.current) ref.current.scrollTop = 0;
  }, [active]);
  return (
    <section ref={ref} className={'view' + (active ? ' on' : '')} id="v-servicios" aria-hidden={!active}>
      <div className="col">
        <h2>Lo que puedo construir, en seis frentes.</h2>
        <p className="t"><b>Automatizaciones</b> — para cualquier finalidad que necesite tu empresa: flujos que trabajan solos entre tus herramientas, informes, avisos y ese proceso repetitivo que hoy alguien hace a mano.</p>
        <p className="t"><b>Utilidades de programación</b> — scripts, conectores, APIs y herramientas internas que resuelven el problema concreto de tu equipo sin cambiar todo lo que ya usáis.</p>
        <p className="t"><b>Aplicaciones personalizadas</b> — apps web y móvil hechas a la medida de tu negocio: paneles, gestión, reservas o portales de cliente, desde la idea hasta que tu gente las usa.</p>
        <p className="t"><b>Sistemas NFC y QR</b> — tarjetas, llaveros, etiquetas y pegatinas conectadas a tu sistema: fidelización, control de accesos, inventario o cartas digitales.</p>
        <p className="t"><b>IA en tus herramientas</b> — implanto inteligencia artificial en tus aplicaciones y herramientas internas: asistentes, lectura y clasificación de documentos, respuestas automáticas.</p>
        <p className="t"><b>Páginas web</b> — webs rápidas, cuidadas y fáciles de mantener, pensadas para que te encuentren y te escriban.</p>
      </div>
    </section>
  );
}
