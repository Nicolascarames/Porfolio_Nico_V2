import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth-kit/hooks/useAuth';

/** Menú de las páginas privadas (/login, /profile, /admin…). En / y /sobre-mi no se muestra. */
export function Nav() {
  const navigate = useNavigate();
  const { user, loading, signOut } = useAuth();

  async function handleLogout() {
    await signOut();
    navigate('/');
  }

  return (
    <nav className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-4 bg-bg/72 px-5 py-[18px] backdrop-blur-md sm:px-[60px]">
      <Link to="/" className="font-display text-2xl font-bold tracking-tighter text-text">
        Nico
      </Link>
      <div className="flex flex-wrap items-center gap-4 sm:gap-7">
        {!loading && user && (
          <button
            type="button"
            onClick={handleLogout}
            className="nav-cta rounded-full bg-accent px-[18px] py-[9px] font-display text-sm font-semibold transition hover:bg-white hover:-translate-y-px"
          >
            Cerrar sesión
          </button>
        )}
      </div>
    </nav>
  );
}
