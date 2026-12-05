import { useEffect, useRef } from 'react';
import { AboutConsole } from '../../about/AboutConsole';

export function ContactView({ active }: { active: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (active && ref.current) ref.current.scrollTop = 0;
  }, [active]);
  return (
    <section ref={ref} className={'view wide' + (active ? ' on' : '')} id="v-contacto" aria-hidden={!active}>
      <div className="col">
        <h2>Hablemos.</h2>
        <AboutConsole />
      </div>
    </section>
  );
}
