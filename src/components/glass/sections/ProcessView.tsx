import { useEffect, useRef } from 'react';

export function ProcessView({ active }: { active: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (active && ref.current) ref.current.scrollTop = 0;
  }, [active]);
  return (
    <section ref={ref} className={'view' + (active ? ' on' : '')} id="v-proceso" aria-hidden={!active}>
      <div className="col">
        <h2>De la idea a producción, en cuatro pasos.</h2>
        <p className="t"><b>Te escucho</b> — entiendo el problema real, cómo trabajáis hoy y qué herramientas ya tenéis.</p>
        <p className="t"><b>Propuesta clara</b> — qué voy a hacer, en qué plazo y cuánto cuesta. Sin letra pequeña.</p>
        <p className="t"><b>Desarrollo + QA</b> — construyo por entregas que puedes probar, y cada una pasa control de calidad.</p>
        <p className="t"><b>Lanzamiento y soporte</b> — lo ponemos en marcha juntos y sigo a mano para ajustes y mejoras.</p>
      </div>
    </section>
  );
}
