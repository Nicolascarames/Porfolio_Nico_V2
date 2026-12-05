import { Link } from 'react-router-dom';
import mark from '../../assets/glass/mark.png';

export function StaticHome() {
  return (
    <section id="static-home" aria-label="Inicio">
      <nav className="slab snav">
        <a href="#"><img src={mark} alt="" style={{ height: 20 }} />reality404</a>
        <a href="#servicios">Servicios</a>
        <a href="#proceso">Cómo trabajo</a>
        <a href="#proyectos">Proyectos</a>
        <Link to="/sobre-mi">Sobre mí</Link>
        <a href="#contacto">Hablemos</a>
        <a href="#presupuesto">Presupuesto</a>
      </nav>
      <div className="slab shero">
        <div className="eb">SOFTWARE A MEDIDA · A CORUÑA</div>
        <h1>Tu empresa,<br />sin errores 404.</h1>
        <p className="t" style={{ maxWidth: 560, color: 'var(--muted)', fontSize: 18 }}>Automatizaciones, apps a medida, NFC y QR e IA para que lo que tu empresa necesita exista y funcione.</p>
        <p style={{ display: 'flex', gap: 18, flexWrap: 'wrap', alignItems: 'center', marginTop: 28 }}>
          <a className="send" href="#presupuesto" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Cuéntame tu proyecto</a>
          <a href="#servicios">Ver servicios →</a>
        </p>
      </div>
    </section>
  );
}
