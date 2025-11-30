
import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ServiceContainer } from '../services/domain';
import { User } from '../types';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState<User | null>(null);

  // Initial load
  useEffect(() => {
    ServiceContainer.auth.getCurrentUser().then(setUser);
  }, [location.pathname]); // Refresh on route change

  const handleLogout = () => {
    ServiceContainer.auth.logout();
    setUser(null);
    navigate('/');
  };

  const isActive = (path: string) => location.pathname === path 
    ? 'text-brand-400 font-semibold border-b-2 border-brand-500' 
    : 'text-gray-400 hover:text-white transition-colors duration-200';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Premium Header */}
      <header className="bg-dark-900 text-white shadow-soft sticky top-0 z-50 border-b border-white/5">
        <div className="container mx-auto px-6 py-4 flex justify-between items-center">
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 bg-brand-600 rounded-lg flex items-center justify-center transform group-hover:rotate-12 transition-transform">
                <span className="text-white font-bold text-xl">₦</span>
            </div>
            <span className="text-xl font-bold tracking-tight text-white">
              Naira<span className="text-brand-500">Credit</span>
            </span>
          </Link>
          
          <nav className="hidden md:flex space-x-8 text-sm">
            <Link to="/" className={`py-1 ${isActive('/')}`}>Home</Link>
            {user && (
              <>
                <Link to="/dashboard" className={`py-1 ${isActive('/dashboard')}`}>My Cabinet</Link>
                <Link to="/agency" className={`py-1 ${isActive('/agency')}`}>Partner Program</Link>
              </>
            )}
          </nav>
          
          <div className="flex items-center space-x-4">
            {user ? (
              <div className="flex items-center gap-4">
                <div className="hidden sm:flex flex-col items-end">
                    <span className="text-xs text-gray-400">Welcome back,</span>
                    <span className="text-sm font-semibold text-white leading-none">{user.firstName}</span>
                </div>
                <div className="h-8 w-8 bg-dark-700 rounded-full flex items-center justify-center text-brand-400 font-bold border border-dark-600">
                    {user.firstName[0]}
                </div>
                <button 
                  onClick={handleLogout}
                  className="bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white px-4 py-2 rounded-lg text-xs font-bold transition-all duration-300"
                >
                  Exit
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                 <Link to="/login" className="text-gray-300 hover:text-white px-3 py-2 text-sm font-medium transition">
                  Sign In
                </Link>
                <Link to="/register" className="bg-brand-600 hover:bg-brand-500 text-white px-5 py-2.5 rounded-full font-bold text-sm shadow-glow transition-all hover:scale-105">
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 z-50 px-6 py-3 flex justify-between shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
          <Link to="/" className="flex flex-col items-center text-xs text-gray-500 hover:text-brand-600">
            <span className="text-lg">🏠</span>
            <span>Home</span>
          </Link>
          {user ? (
            <>
              <Link to="/dashboard" className="flex flex-col items-center text-xs text-gray-500 hover:text-brand-600">
                 <span className="text-lg">📊</span>
                 <span>Cabinet</span>
              </Link>
              <Link to="/agency" className="flex flex-col items-center text-xs text-gray-500 hover:text-brand-600">
                 <span className="text-lg">💼</span>
                 <span>Agency</span>
              </Link>
            </>
          ) : (
             <Link to="/login" className="flex flex-col items-center text-xs text-gray-500 hover:text-brand-600">
                <span className="text-lg">🔒</span>
                <span>Login</span>
             </Link>
          )}
      </div>

      <main className="flex-grow container mx-auto px-4 py-8 mb-16 md:mb-0">
        {children}
      </main>

      <footer className="bg-white border-t border-gray-200 text-gray-500 py-10">
        <div className="container mx-auto px-4 text-center">
          <div className="flex justify-center items-center gap-2 mb-4 opacity-50">
             <div className="w-6 h-6 bg-gray-400 rounded-md"></div>
             <span className="font-bold text-gray-600">NairaCredit</span>
          </div>
          <p className="text-sm">&copy; 2024 NairaCredit Microfinance Bank Nigeria.</p>
          <p className="text-xs mt-2 text-gray-400">Licensed by the CBN. Interest rates and terms subject to credit assessment.</p>
        </div>
      </footer>
    </div>
  );
};
