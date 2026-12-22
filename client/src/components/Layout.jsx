import { Link, Outlet } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <>
      <header className="site-header">
        <Link to={user ? homeFor(user) : '/login'} className="brand">
          BloodLink
        </Link>
        {user && (
          <nav className="site-nav">
            <span className="muted">
              {user.name} · {user.role}
            </span>
            <button type="button" className="button-secondary" onClick={logout}>
              Log out
            </button>
          </nav>
        )}
      </header>
      <main className="page">
        <Outlet />
      </main>
    </>
  );
}
