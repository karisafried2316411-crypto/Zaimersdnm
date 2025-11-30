import React, { useState, useEffect } from 'react';

interface Props {
  initialAmount?: number;
  initialTerm?: number;
  maxAmount: number;
  onApply?: (amount: number, term: number) => void;
  disabled?: boolean;
}

export const LoanCalculator: React.FC<Props> = ({ 
  initialAmount = 50000, 
  initialTerm = 30, 
  maxAmount,
  onApply,
  disabled = false
}) => {
  const [amount, setAmount] = useState(initialAmount);
  const [term, setTerm] = useState(initialTerm);
  const [interest, setInterest] = useState(0);

  // Business Logic: 1% per day simple interest (Mock)
  useEffect(() => {
    setInterest(amount * 0.01 * term);
  }, [amount, term]);

  const totalRepayment = amount + interest;

  const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = Number(e.target.value);
    if (val > maxAmount) val = maxAmount;
    setAmount(val);
  };

  return (
    <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
      <div className="bg-dark-900 p-6 text-center">
        <h2 className="text-xl font-semibold text-gray-100">Loan Calculator</h2>
        <p className="text-xs text-gray-400 mt-1">Adjust the sliders to fit your needs</p>
      </div>

      <div className="p-8 space-y-8">
        {/* Amount Slider */}
        <div className="space-y-4">
          <div className="flex justify-between items-end">
            <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">I want to borrow</label>
            <div className="text-3xl font-bold text-brand-600 bg-brand-50 px-4 py-1 rounded-lg">
                ₦{amount.toLocaleString()}
            </div>
          </div>
          
          <input 
            type="range" 
            min="1000" 
            max="100000" 
            step="1000"
            value={amount}
            onChange={handleAmountChange}
            disabled={disabled}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-brand-600 hover:accent-brand-500 transition-all"
          />
          
          <div className="flex justify-between text-xs font-medium text-gray-400">
            <span>₦1,000</span>
            <span className={amount >= maxAmount && maxAmount < 100000 ? 'text-red-500' : ''}>
                Limit: ₦{maxAmount.toLocaleString()}
            </span>
            <span>₦100,000</span>
          </div>
          {amount >= maxAmount && maxAmount < 100000 && (
             <div className="text-center bg-red-50 text-red-600 text-xs py-1 rounded animate-pulse">
                 Limit Reached. Verify Identity to increase.
             </div>
          )}
        </div>

        {/* Term Slider */}
        <div className="space-y-4">
            <div className="flex justify-between items-end">
                <label className="text-sm font-bold text-gray-500 uppercase tracking-wide">Duration</label>
                <div className="text-2xl font-bold text-dark-700 bg-gray-100 px-4 py-1 rounded-lg">
                    {term} <span className="text-base font-normal text-gray-500">days</span>
                </div>
            </div>
            
            <input 
                type="range" 
                min="5" 
                max="180" 
                step="1"
                value={term}
                onChange={(e) => setTerm(Number(e.target.value))}
                disabled={disabled}
                className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-dark-800 hover:accent-dark-700 transition-all"
            />
             <div className="flex justify-between text-xs font-medium text-gray-400">
                <span>5 Days</span>
                <span>6 Months</span>
            </div>
        </div>

        {/* Breakdown */}
        <div className="bg-gray-50 rounded-xl p-5 border border-gray-100 space-y-3">
            <div className="flex justify-between text-sm">
                <span className="text-gray-500">Interest Rate (1%/day)</span>
                <span className="font-semibold text-gray-700">₦{interest.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
                <span className="text-gray-500">Processing Fee</span>
                <span className="font-semibold text-brand-600">Free</span>
            </div>
            <div className="border-t border-gray-200 my-2"></div>
            <div className="flex justify-between items-center">
                <span className="text-dark-900 font-bold">Total Repayment</span>
                <span className="text-2xl font-bold text-brand-600">₦{totalRepayment.toLocaleString()}</span>
            </div>
        </div>

        <button 
            onClick={() => onApply && onApply(amount, term)}
            disabled={disabled}
            className={`w-full py-4 rounded-xl text-lg font-bold transition-all duration-300 transform shadow-lg
                ${disabled 
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none' 
                    : 'bg-brand-600 hover:bg-brand-500 text-white hover:scale-[1.02] hover:shadow-glow'}`}
        >
            {disabled ? 'Limit Exhausted / Active Loan' : 'Get Funds Instantly'}
        </button>
      </div>
    </div>
  );
};