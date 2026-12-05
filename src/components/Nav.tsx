import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth-kit/hooks/useAuth';

export function Nav() {
  const { pathname } = useLocation();
  const isHome = pathname === '/sobre-mi';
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
        {isHome && (
          <>
            <Link
              to={{ pathname: '/', hash: '#proyectos' }}
              className="text-sm font-semibold text-neutral-300 hover:text-white"
            >
              Proyectos
            </Link>
            <Link
              to={{ pathname: '/', hash: '#contacto' }}
              className="text-sm font-semibold text-neutral-300 hover:text-white"
            >
              Hablemos
            </Link>
            <Link
              to={{ pathname: '/', hash: '#presupuesto' }}
              className="nav-cta rounded-full bg-accent px-[18px] py-[9px] font-display text-sm font-semibold transition hover:bg-white hover:-translate-y-px"
            >
              Pide presupuesto
            </Link>
          </>
        )}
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
