
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ServiceContainer } from '../services/domain';

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    phone: '+234',
    password: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await ServiceContainer.auth.login(formData.phone, formData.password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-soft border border-gray-100 overflow-hidden">
        <div className="bg-dark-900 px-8 py-8 relative overflow-hidden">
          <div className="relative z-10">
             <h2 className="text-2xl font-bold text-white mb-1">Welcome Back</h2>
             <p className="text-gray-400 text-sm">Secure access to your dashboard</p>
          </div>
        </div>
        
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-600 p-4 rounded-xl text-sm border border-red-100 flex items-center">
               <span className="mr-2 text-lg">⚠️</span> {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Phone Number</label>
            <input 
              type="text" 
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              placeholder="+234..."
              className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3.5 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition-all font-medium text-dark-800"
              required
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide">Password</label>
            </div>
            <input 
              type="password" 
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3.5 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 outline-none transition-all font-medium text-dark-800"
              required
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-brand-500/30 transition-all transform hover:-translate-y-0.5 disabled:opacity-50"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>

          <p className="text-center text-sm text-gray-500 mt-4">
            New user? <Link to="/register" className="text-brand-600 font-bold hover:text-brand-700">Create an account</Link>
          </p>
        </form>
      </div>
    </div>
  );
};
