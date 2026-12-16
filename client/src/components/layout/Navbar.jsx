import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import Button from '../common/Button.jsx';

const link = ({ isActive }) => `rounded px-2 py-1 text-sm font-semibold ${isActive ? 'text-pine-dark underline decoration-2 underline-offset-8' : 'text-muted hover:text-ink'}`;

export default function Navbar() {
  const { user, status, login, logout } = useAuth();
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur">
      <nav className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3" aria-label="Main">
        <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
          <img src="/favicon.svg" alt="" className="h-7 w-7" /> DSA Sync
        </Link>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <NavLink to="/dashboard" className={link}>Contests</NavLink>
              <NavLink to="/settings" className={link}>Settings</NavLink>
              {user.avatar && <img src={user.avatar} alt="" referrerPolicy="no-referrer" className="hidden h-8 w-8 rounded-full sm:block" />}
              <Button variant="ghost" size="sm" onClick={logout}>Sign out</Button>
            </>
          ) : (
            status !== 'loading' && <Button size="sm" onClick={() => login('/dashboard')}>Sign in with Google</Button>
          )}
        </div>
      </nav>
    </header>
  );
}
