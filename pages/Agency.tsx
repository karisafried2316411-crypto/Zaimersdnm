
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ServiceContainer } from '../services/domain';
import { Transaction, TransactionType, User } from '../types';

export const Agency: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<{ invited: number; earned: number; transactions: Transaction[] } | null>(null);
  const [agreementChecked, setAgreementChecked] = useState(false);
  
  // Payout Modal State
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState<number | ''>('');
  const [payoutError, setPayoutError] = useState('');
  const [isMaintenance, setIsMaintenance] = useState(false);

  useEffect(() => {
    const init = async () => {
        const u = await ServiceContainer.auth.getCurrentUser();
        if (!u) {
            navigate('/login');
            return;
        }
        setUser(u);
        if (u.isAgent) {
            const s = await ServiceContainer.referral.getStats(u.id);
            setStats(s);
        }
    };
    init();
  }, [navigate]);

  const refreshStats = async () => {
      if(user) {
          const s = await ServiceContainer.referral.getStats(user.id);
          setStats(s);
      }
  };

  const handleActivateAgent = async () => {
    if(!agreementChecked) {
        alert("Please accept the agreement to continue.");
        return;
    }
    if(!user) return;
    
    try {
        const updated = await ServiceContainer.auth.updateProfile(user.id, { isAgent: true });
        setUser(updated);
        await refreshStats();
    } catch(e) {
        console.error(e);
    }
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    setPayoutError('');
    setIsMaintenance(false);
    
    if (!user || !stats) return;

    if (!user.bankDetails) {
        setPayoutError("No bank details found. Please update Profile > Bank Settings.");
        return;
    }

    const amount = Number(payoutAmount);
    if (isNaN(amount) || amount <= 0) {
        setPayoutError("Enter a valid amount.");
        return;
    }

    if (amount > stats.earned) {
        setPayoutError("Insufficient balance.");
        return;
    }

    try {
        await ServiceContainer.referral.requestPayout(user.id, amount);
        alert(`Payout request of ₦${amount.toLocaleString()} successful! Money sent to ${user.bankDetails.bankName}.`);
        setShowPayoutModal(false);
        setPayoutAmount('');
        await refreshStats();
    } catch (err: any) {
        if (err.message === "MAINTENANCE_MODE") {
            setIsMaintenance(true);
        } else {
            setPayoutError(err.message);
        }
    }
  };

  if (!user) return null;
  const canActivate = user.isVerified;

  // 1. AGREEMENT (Non-Agents)
  if (!user.isAgent) {
      return (
          <div className="max-w-3xl mx-auto mt-10 bg-white rounded-3xl shadow-soft overflow-hidden border border-gray-100">
              <div className="bg-dark-900 p-10 text-center relative overflow-hidden">
                   <div className="absolute top-0 left-0 w-full h-full bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
                  <h1 className="text-3xl font-bold text-white mb-2 relative z-10">Partnership Program</h1>
                  <p className="text-brand-300 relative z-10">Turn your network into net worth.</p>
              </div>
              <div className="p-10">
                  <div className="flex items-center gap-3 mb-6">
                      <div className="h-1 w-8 bg-brand-500 rounded-full"></div>
                      <h3 className="font-bold text-xl text-dark-900">Terms & Conditions</h3>
                  </div>
                  
                  <div className="bg-gray-50 p-6 rounded-2xl border border-gray-200 text-sm text-gray-600 h-72 overflow-y-auto mb-8 space-y-4 leading-relaxed custom-scrollbar">
                      <p><strong>1. General Provisions:</strong> By joining the Partnership Program, you agree to promote NairaCredit services ethically and responsibly.</p>
                      <p><strong>2. Commission Structure:</strong> You will earn ₦150 for every valid registration via your link. You will earn 2% of the loan principal amount for every loan disbursed to your direct referrals. You will earn 5% of the commission earned by your sub-agents (Level 2).</p>
                      <p><strong>3. Prohibited Activities:</strong> Spamming, misleading advertising, and fraudulent registrations are strictly prohibited. We reserve the right to suspend accounts suspected of fraud.</p>
                      <p><strong>4. Payouts:</strong> Earnings are credited to your Agent Wallet instantly. Withdrawals are processed to your linked bank account.</p>
                      <p><strong>5. Compliance:</strong> You must adhere to all local Nigerian financial marketing regulations.</p>
                  </div>

                  {!canActivate && (
                    <div className="bg-amber-50 border-l-4 border-amber-500 p-5 rounded-r-lg mb-8">
                        <p className="text-amber-800 text-sm font-bold mb-1">Verification Required</p>
                        <p className="text-amber-700 text-sm">You must complete your identity verification in the Dashboard before you can accept this agreement.</p>
                    </div>
                  )}

                  <div className="flex items-center space-x-3 mb-8 p-5 bg-brand-50 rounded-xl border border-brand-100 transition-colors hover:border-brand-300">
                      <input 
                          type="checkbox" 
                          id="agree" 
                          checked={agreementChecked}
                          onChange={(e) => setAgreementChecked(e.target.checked)}
                          disabled={!canActivate}
                          className="w-5 h-5 text-brand-600 rounded focus:ring-brand-500 cursor-pointer disabled:opacity-50"
                      />
                      <label htmlFor="agree" className={`text-sm font-medium cursor-pointer select-none ${canActivate ? 'text-dark-800' : 'text-gray-400'}`}>
                          I have read and agree to the Agent Partnership Terms & Conditions
                      </label>
                  </div>

                  {canActivate ? (
                      <button 
                          onClick={handleActivateAgent}
                          disabled={!agreementChecked}
                          className={`w-full py-4 rounded-xl font-bold text-lg transition-all shadow-lg
                              ${agreementChecked 
                                  ? 'bg-brand-600 hover:bg-brand-500 text-white transform hover:-translate-y-1' 
                                  : 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'}`}
                      >
                          Activate Agent Account
                      </button>
                  ) : (
                      <button 
                          onClick={() => navigate('/dashboard')}
                          className="w-full bg-dark-900 hover:bg-dark-800 text-white py-4 rounded-xl font-bold text-lg transition shadow-lg"
                      >
                          Go to Verification
                      </button>
                  )}
              </div>
          </div>
      );
  }

  // 2. DASHBOARD
  if (!stats) return <div className="text-center py-20 text-gray-400">Loading Agent Data...</div>;

  const refLink = `${window.location.origin}/#/register?ref=${user.id}`;
  const copyLink = () => {
    navigator.clipboard.writeText(refLink);
    alert('Link copied!');
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 relative pb-12">
      
      {/* --- PAYOUT MODAL --- */}
      {showPayoutModal && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-dark-900/80 backdrop-blur-sm p-4">
              <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden transform transition-all scale-100">
                  <div className="bg-dark-900 p-6 flex justify-between items-center border-b border-gray-800">
                      <h3 className="text-white font-bold text-lg">Request Payout</h3>
                      <button onClick={() => { setShowPayoutModal(false); setIsMaintenance(false); }} className="text-gray-400 hover:text-white transition">✕</button>
                  </div>
                  
                  {isMaintenance ? (
                      <div className="p-10 flex flex-col items-center text-center">
                          <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center text-4xl mb-6">🚧</div>
                          <h3 className="text-xl font-bold text-dark-900 mb-2">System Maintenance</h3>
                          <p className="text-gray-500 mb-8 leading-relaxed text-sm">
                              Our banking gateway is currently undergoing scheduled maintenance. 
                              Please try your request again in 2-4 hours.
                          </p>
                          <button 
                              onClick={() => setShowPayoutModal(false)}
                              className="bg-dark-900 text-white font-bold py-3 px-8 rounded-xl hover:bg-dark-800 transition"
                          >
                              Close
                          </button>
                      </div>
                  ) : (
                      <form onSubmit={handleRequestPayout} className="p-8">
                          <div className="mb-6 bg-gray-50 p-4 rounded-xl border border-gray-100 text-center">
                              <p className="text-xs text-gray-400 font-bold uppercase tracking-wider mb-1">Available to Withdraw</p>
                              <p className="text-3xl font-bold text-brand-600">₦{stats.earned.toLocaleString('en-NG', { minimumFractionDigits: 2 })}</p>
                          </div>

                          {user.bankDetails ? (
                              <div className="bg-brand-50 border border-brand-100 p-4 rounded-xl mb-6 text-sm text-brand-900 flex items-center gap-3">
                                <div className="p-2 bg-white rounded-full text-brand-600 shadow-sm">🏦</div>
                                <div>
                                    <p className="font-bold text-xs uppercase text-brand-400">Destination</p>
                                    <p className="font-semibold">{user.bankDetails.bankName} •••• {user.bankDetails.accountNumber.slice(-4)}</p>
                                </div>
                              </div>
                          ) : (
                              <div className="bg-red-50 border border-red-100 p-4 rounded-xl mb-6 text-sm text-red-800">
                                No bank account linked. Please add one in Dashboard.
                              </div>
                          )}

                          <div className="mb-8">
                              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Amount (₦)</label>
                              <input 
                                  type="number" 
                                  value={payoutAmount}
                                  onChange={(e) => setPayoutAmount(Number(e.target.value))}
                                  max={stats.earned}
                                  min={100}
                                  className="w-full border border-gray-200 bg-white rounded-xl p-4 text-xl font-bold text-dark-900 focus:ring-2 focus:ring-brand-500 outline-none transition-all"
                                  placeholder="0.00"
                                  autoFocus
                              />
                          </div>

                          {payoutError && (
                              <div className="bg-red-50 border border-red-100 text-red-600 text-sm p-4 rounded-xl mb-6 flex items-start">
                                  <span className="mr-2">⚠️</span>
                                  {payoutError}
                              </div>
                          )}

                          <div className="flex gap-4">
                              <button 
                                  type="button" 
                                  onClick={() => setShowPayoutModal(false)}
                                  className="flex-1 py-4 text-gray-500 hover:bg-gray-50 rounded-xl font-bold transition"
                              >
                                  Cancel
                              </button>
                              <button 
                                  type="submit"
                                  disabled={!user.bankDetails || stats.earned <= 0}
                                  className="flex-1 bg-brand-600 hover:bg-brand-500 text-white py-4 rounded-xl font-bold shadow-lg disabled:bg-gray-200 disabled:shadow-none transition"
                              >
                                  Confirm
                              </button>
                          </div>
                      </form>
                  )}
              </div>
          </div>
      )}


      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 bg-white p-6 rounded-3xl shadow-soft border border-gray-100">
        <div>
            <h1 className="text-3xl font-extrabold text-dark-900 mb-1">Agent Dashboard</h1>
            <p className="text-gray-500">Overview of your partnership performance.</p>
        </div>
        <div className="w-full md:w-auto">
            <p className="text-xs text-gray-400 font-bold uppercase mb-2">Your Referral Link</p>
            <div className="flex bg-gray-50 p-1.5 rounded-xl border border-gray-200">
                <input 
                    readOnly 
                    value={refLink} 
                    className="flex-grow bg-transparent text-sm text-dark-700 outline-none px-3 w-full md:w-64 font-medium"
                />
                <button 
                    onClick={copyLink}
                    className="bg-dark-900 hover:bg-dark-800 text-white font-bold text-xs px-4 py-2 rounded-lg transition"
                >
                    Copy
                </button>
            </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid md:grid-cols-3 gap-6">
        {/* Balance Card - Dark Theme */}
        <div className="bg-dark-900 rounded-3xl p-8 text-white shadow-xl relative overflow-hidden group">
            <div className="absolute right-0 top-0 w-32 h-32 bg-brand-500 rounded-full filter blur-[60px] opacity-20 group-hover:opacity-30 transition-opacity"></div>
            <div className="relative z-10">
                <p className="text-gray-400 text-xs font-bold uppercase tracking-wider mb-2">Wallet Balance</p>
                <h2 className="text-4xl font-bold mb-8">₦{stats.earned.toLocaleString('en-NG', { minimumFractionDigits: 2 })}</h2>
                <button 
                    onClick={() => {
                        setPayoutAmount(Math.floor(stats.earned));
                        setShowPayoutModal(true);
                    }}
                    className="w-full bg-brand-600 hover:bg-brand-500 text-white text-sm font-bold py-3.5 rounded-xl transition shadow-glow transform active:scale-[0.98]"
                >
                    Request Payout
                </button>
            </div>
        </div>

        {/* Invited Card */}
        <div className="bg-white rounded-3xl p-8 shadow-soft border border-gray-100 flex flex-col justify-between group hover:border-brand-200 transition-colors">
             <div>
                <div className="flex justify-between items-start mb-4">
                    <p className="text-gray-400 text-xs font-bold uppercase tracking-wider">Total Referrals</p>
                    <div className="bg-blue-50 text-blue-600 w-10 h-10 rounded-lg flex items-center justify-center text-lg">👥</div>
                </div>
                <h2 className="text-4xl font-bold text-dark-900 group-hover:text-brand-600 transition-colors">{stats.invited}</h2>
             </div>
             <p className="text-sm text-gray-500 mt-4 pt-4 border-t border-gray-50">People registered using your unique link.</p>
        </div>

        {/* Commission Rate Card */}
        <div className="bg-white rounded-3xl p-8 shadow-soft border border-gray-100 flex flex-col justify-between hover:border-brand-200 transition-colors">
            <div>
                <div className="flex justify-between items-start mb-4">
                    <p className="text-gray-400 text-xs font-bold uppercase tracking-wider">Plan Status</p>
                    <div className="bg-brand-50 text-brand-600 w-10 h-10 rounded-lg flex items-center justify-center text-lg">⭐</div>
                </div>
                <h2 className="text-4xl font-bold text-dark-900">Standard</h2>
            </div>
             <div className="space-y-2 text-sm text-gray-600 mt-4 pt-4 border-t border-gray-50">
                <div className="flex justify-between"><span>Reg Bonus:</span> <span className="font-bold text-dark-900">₦150</span></div>
                <div className="flex justify-between"><span>Loan Comm:</span> <span className="font-bold text-dark-900">2.0%</span></div>
            </div>
        </div>
      </div>

      {/* Transactions Table */}
      <div className="bg-white rounded-3xl shadow-soft border border-gray-100 overflow-hidden">
        <div className="px-8 py-6 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
            <h3 className="font-bold text-dark-900">Transaction History</h3>
        </div>
        <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
                <thead className="text-xs text-gray-400 uppercase bg-gray-50 font-semibold">
                    <tr>
                        <th className="px-8 py-5">Date</th>
                        <th className="px-8 py-5">Event</th>
                        <th className="px-8 py-5">Source</th>
                        <th className="px-8 py-5 text-right">Amount</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                    {stats.transactions.length === 0 ? (
                        <tr>
                            <td colSpan={4} className="px-8 py-16 text-center text-gray-400">
                                <p>No earnings yet. Start sharing!</p>
                            </td>
                        </tr>
                    ) : (
                        stats.transactions.map((tx) => (
                            <tr key={tx.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-8 py-5">
                                    <div className="font-medium text-dark-800">{new Date(tx.date).toLocaleDateString()}</div>
                                    <div className="text-xs text-gray-400">{new Date(tx.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                                </td>
                                <td className="px-8 py-5">
                                    <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide
                                        ${tx.type === TransactionType.REGISTRATION_BONUS ? 'bg-blue-50 text-blue-700' : 
                                          tx.type === TransactionType.LOAN_COMMISSION ? 'bg-brand-50 text-brand-700' : 
                                          tx.type === TransactionType.PAYOUT ? 'bg-gray-100 text-gray-600' :
                                          'bg-purple-50 text-purple-700'}`}>
                                        {tx.type === TransactionType.REGISTRATION_BONUS ? 'Registration' : 
                                         tx.type === TransactionType.LOAN_COMMISSION ? 'Loan Commission' : 
                                         tx.type === TransactionType.PAYOUT ? 'Withdrawal' : 'Sub-Agent Bonus'}
                                    </span>
                                </td>
                                <td className="px-8 py-5 font-mono text-xs text-gray-500">
                                    {tx.type === TransactionType.PAYOUT ? 'SYSTEM' : `USER-${tx.sourceUserId?.substring(0,6)}`}
                                </td>
                                <td className="px-8 py-5 text-right">
                                    <span className={`font-bold text-base ${tx.type === TransactionType.PAYOUT ? 'text-gray-500' : 'text-brand-600'}`}>
                                        {tx.type === TransactionType.PAYOUT ? '-' : '+'}₦{tx.amount.toLocaleString()}
                                    </span>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
      </div>
    </div>
  );
};
