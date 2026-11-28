import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function getNavLinks(isAuthenticated, role) {
  if (!isAuthenticated) {
    return [{ to: '/events', label: 'Events' }];
  }

  if (role === 'Participant') {
    return [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/events', label: 'Events' },
      { to: '/my-bookings', label: 'My Bookings' },
    ];
  }

  if (role === 'EventOrganiser') {
    return [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/events', label: 'Events' },
      { to: '/dashboard', label: 'My Events', end: true },
      { to: '/events/create', label: 'Create Event' },
    ];
  }

  if (role === 'SuperAdmin') {
    return [
      { to: '/dashboard', label: 'Dashboard' },
      { to: '/events', label: 'Events' },
      { to: '/admin', label: 'Manage Users' },
    ];
  }

  return [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/events', label: 'Events' },
  ];
}

export default function Navbar() {
  const { isAuthenticated, user, role, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const links = getNavLinks(isAuthenticated, role);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate('/login');
  };

  const navLinkClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? 'bg-indigo-700 text-white'
        : 'text-indigo-100 hover:bg-indigo-500 hover:text-white'
    }`;

  return (
    <nav className="bg-indigo-600 text-white shadow-md">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <Link
              to="/"
              onClick={() => setMenuOpen(false)}
              className="flex items-center gap-2 text-xl font-bold tracking-tight text-white hover:text-indigo-100 transition-colors"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white text-indigo-600 font-extrabold text-sm shadow-sm">
                EMS
              </span>
              <span>EMS</span>
            </Link>

            <div className="hidden md:flex items-center gap-1">
              {links.map((link) => (
                <NavLink
                  key={`${link.to}-${link.label}`}
                  to={link.to}
                  end={link.end}
                  className={navLinkClass}
                >
                  {link.label}
                </NavLink>
              ))}
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <div className="flex items-center gap-2 rounded-lg bg-indigo-700/60 px-3 py-1.5 text-sm">
                  <span className="font-medium text-white truncate max-w-[160px]">
                    {user?.fullName || user?.email}
                  </span>
                  {role && (
                    <span className="rounded-md bg-indigo-500 px-2 py-0.5 text-xs font-semibold text-white">
                      {role}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-indigo-600 shadow-sm hover:bg-indigo-50 transition-colors cursor-pointer"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-indigo-100 hover:bg-indigo-500 hover:text-white transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-white px-3.5 py-2 text-sm font-semibold text-indigo-600 shadow-sm hover:bg-indigo-50 transition-colors"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-indigo-100 hover:bg-indigo-500 hover:text-white focus:outline-none focus:ring-2 focus:ring-white md:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="border-t border-indigo-500 bg-indigo-600 px-4 pt-2 pb-4 md:hidden">
          <div className="flex flex-col space-y-1">
            {links.map((link) => (
              <NavLink
                key={`mobile-${link.to}-${link.label}`}
                to={link.to}
                end={link.end}
                onClick={() => setMenuOpen(false)}
                className={navLinkClass}
              >
                {link.label}
              </NavLink>
            ))}
          </div>

          <div className="mt-3 border-t border-indigo-500 pt-3">
            {isAuthenticated ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-2 text-sm">
                  <span className="font-medium text-white truncate">
                    {user?.fullName || user?.email}
                  </span>
                  {role && (
                    <span className="rounded-md bg-indigo-500 px-2 py-0.5 text-xs font-semibold text-white">
                      {role}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full rounded-lg bg-white px-3.5 py-2 text-center text-sm font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
                >
                  Logout
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3.5 py-2 text-center text-sm font-medium text-indigo-100 hover:bg-indigo-500 hover:text-white transition-colors"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg bg-white px-3.5 py-2 text-center text-sm font-semibold text-indigo-600 hover:bg-indigo-50 transition-colors"
                >
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
