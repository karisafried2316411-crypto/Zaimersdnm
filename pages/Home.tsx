
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LoanCalculator } from '../components/LoanCalculator';
import { ServiceContainer } from '../services/domain';
import { User } from '../types';

export const Home: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    ServiceContainer.auth.getCurrentUser().then(setUser);
  }, []);

  const handleApply = (amount: number, term: number) => {
    if (user) {
      navigate('/dashboard');
    } else {
      navigate('/register');
    }
  };

  return (
    <div className="pb-12">
      <div className="flex flex-col lg:flex-row gap-12 items-center lg:items-start max-w-6xl mx-auto pt-8">
        
        {/* Left Side: Hero Text */}
        <div className="lg:w-1/2 space-y-8 text-center lg:text-left pt-6">
          <div className="inline-block bg-brand-50 border border-brand-100 rounded-full px-4 py-1.5">
             <span className="text-brand-700 text-xs font-bold uppercase tracking-wider">🇳🇬 #1 Trusted Lender in Nigeria</span>
          </div>
          
          <h1 className="text-5xl lg:text-6xl font-extrabold text-dark-900 leading-tight">
            Financial freedom in your <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-600 to-brand-400">Pocket</span>.
          </h1>
          
          <p className="text-lg text-gray-600 leading-relaxed">
            Access instant loans up to ₦100,000 with zero collateral. 
            Our automated system ensures you get funded in minutes, not days.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
             <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:border-brand-200 transition">
                <div className="text-2xl mb-2">🚀</div>
                <h3 className="font-bold text-dark-800">Fast</h3>
                <p className="text-xs text-gray-500">5 min approval</p>
             </div>
             <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:border-brand-200 transition">
                <div className="text-2xl mb-2">🔒</div>
                <h3 className="font-bold text-dark-800">Secure</h3>
                <p className="text-xs text-gray-500">Bank-grade security</p>
             </div>
             <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 hover:border-brand-200 transition">
                <div className="text-2xl mb-2">💎</div>
                <h3 className="font-bold text-dark-800">Reliable</h3>
                <p className="text-xs text-gray-500">24/7 Availability</p>
             </div>
          </div>
        </div>

        {/* Right Side: Calculator */}
        <div className="lg:w-1/2 w-full max-w-md lg:max-w-none">
           <LoanCalculator maxAmount={100000} onApply={handleApply} />
        </div>
      </div>

      {/* How it works */}
      <div className="mt-24 text-center max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-dark-900 mb-12">How NairaCredit Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
              <div className="relative">
                  <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4 relative z-10">1</div>
                  <div className="hidden md:block absolute top-8 left-1/2 w-full h-0.5 bg-gray-200 -z-0"></div>
                  <h3 className="text-xl font-bold text-dark-800 mb-2">Register</h3>
                  <p className="text-gray-500 text-sm px-4">Create an account with your phone number and email.</p>
              </div>
              <div className="relative">
                  <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4 relative z-10">2</div>
                   <div className="hidden md:block absolute top-8 left-1/2 w-full h-0.5 bg-gray-200 -z-0"></div>
                  <h3 className="text-xl font-bold text-dark-800 mb-2">Verify</h3>
                  <p className="text-gray-500 text-sm px-4">Complete our secure identity verification process.</p>
              </div>
              <div className="relative">
                  <div className="w-16 h-16 bg-brand-100 text-brand-600 rounded-full flex items-center justify-center text-2xl font-bold mx-auto mb-4 relative z-10">3</div>
                  <h3 className="text-xl font-bold text-dark-800 mb-2">Receive Cash</h3>
                  <p className="text-gray-500 text-sm px-4">Money is sent directly to your bank account instantly.</p>
              </div>
          </div>
      </div>
    </div>
  );
};
