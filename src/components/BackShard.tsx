import { Link } from 'react-router-dom';
import './backShard.css';

/**
 * Astilla "← Volver" de /sobre-mi: imita en CSS la astilla WebGL de las vistas
 * del cristal (misma forma de 4 puntos y texto a -6°). Fija en la franja que
 * ocupaba el menú; el hueco de debajo mantiene el Hero en su sitio.
 */
export function BackShard() {
  return (
    <>
      <div className="bs-wrap">
        <Link to="/" className="bs" aria-label="Volver a la portada">
          <span>← Volver</span>
        </Link>
      </div>
      <div className="bs-spacer" aria-hidden="true" />
    </>
  );
}
