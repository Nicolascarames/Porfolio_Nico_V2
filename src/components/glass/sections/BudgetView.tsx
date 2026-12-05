import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useContactSubmit } from '../../../hooks/useContactSubmit';

const INTERESTS = ['Automatización', 'Utilidad', 'App a medida', 'NFC / QR', 'IA', 'Web'];

export function BudgetView({ active }: { active: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const { status, error, submit } = useContactSubmit();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [picks, setPicks] = useState<string[]>([]);

  useEffect(() => {
    if (active && ref.current) ref.current.scrollTop = 0;
  }, [active]);

  function toggle(label: string) {
    setPicks((p) => (p.includes(label) ? p.filter((x) => x !== label) : [...p, label]));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (status === 'sending') return;
    const body = picks.length ? `Me interesa: ${picks.join(', ')}\n\n${message}` : message;
    const ok = await submit({ name, email, message: body });
    if (ok) {
      setName('');
      setEmail('');
      setMessage('');
      setPicks([]);
    }
  }

  const note =
    status === 'sending'
      ? 'Enviando…'
      : status === 'sent'
        ? 'Mensaje enviado. Te respondo pronto.'
        : status === 'error'
          ? error
          : '';

  return (
    <section ref={ref} className={'view wide' + (active ? ' on' : '')} id="v-presupuesto" aria-hidden={!active}>
      <div className="col">
        <h2>¿Qué necesitas que exista?</h2>
        <p className="t" style={{ marginTop: '-.6em' }}>Cuéntame tu idea o el proceso que te quita tiempo y te respondo con una primera propuesta.</p>
        <form id="cform" className="gform" onSubmit={onSubmit}>
          <div className="two">
            <label>Nombre<input name="name" autoComplete="name" placeholder="Tu nombre" required value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label>Email<input name="email" type="email" autoComplete="email" placeholder="tucorreo@empresa.com" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          </div>
          <div>
            <div style={{ font: '600 13px Manrope,sans-serif', color: '#b2b5c5', marginBottom: 8 }}>¿Qué te interesa?</div>
            <div className="picks">
              {INTERESTS.map((label) => (
                <button key={label} type="button" className="pick" aria-pressed={picks.includes(label)} onClick={() => toggle(label)}>{label}</button>
              ))}
            </div>
          </div>
          <label>Mensaje<textarea name="message" rows={4} placeholder="Cuéntame qué quieres construir o automatizar…" required value={message} onChange={(e) => setMessage(e.target.value)} /></label>
          <button className="send" type="submit" disabled={status === 'sending'}>Enviar mensaje</button>
          <div id="cform-note" role="status">{note}</div>
        </form>
        <div className="meta"><i>●</i> Disponible para proyectos<br />A Coruña · trabajo en remoto</div>
      </div>
    </section>
  );
}
