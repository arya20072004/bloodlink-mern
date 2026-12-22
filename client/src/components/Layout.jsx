import { Link, Outlet } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link to={user ? homeFor(user) : '/login'} className="brand">
            BloodLink
          </Link>
          {user && (
            <nav className="site-nav">
              <span className="muted">
                {user.name} · <span className="capitalize">{user.role}</span>
              </span>
              <button type="button" className="button-secondary button-small" onClick={logout}>
                Log out
              </button>
            </nav>
          )}
        </div>
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
