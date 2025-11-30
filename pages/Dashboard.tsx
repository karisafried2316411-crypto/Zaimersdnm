
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ServiceContainer } from '../services/domain';
import { Loan, LoanStatus, BankDetails, User } from '../types';
import { LoanCalculator } from '../components/LoanCalculator';
import { supabase } from '../services/supabase';

const DOCUMENT_OPTIONS = [
  { value: 'nin', label: 'National Identity Number (NIN)' },
  { value: 'bvn', label: 'Bank Verification Number (BVN)' },
  { value: 'pvc', label: "Permanent Voter's Card (PVC)" },
  { value: 'dl', label: "Driver's License" },
  { value: 'passport', label: 'International Passport' },
];

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [activeLoan, setActiveLoan] = useState<Loan | null>(null);
  const [loanHistory, setLoanHistory] = useState<Loan[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  
  // Navigation State
  const [activeTab, setActiveTab] = useState<'overview' | 'profile' | 'bank' | 'history'>('overview');
  
  // Profile Update State
  const [addressInput, setAddressInput] = useState('');
  
  // Bank Update State
  const [bankForm, setBankForm] = useState<BankDetails>({
    bankName: '',
    accountNumber: '',
  });

  // Verification State
  const [isVerifying, setIsVerifying] = useState(false);
  const [docType, setDocType] = useState('nin'); 
  const [idFront, setIdFront] = useState<File | null>(null);
  const [idBack, setIdBack] = useState<File | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);

  // Initial Data Load
  useEffect(() => {
    const init = async () => {
        try {
            const u = await ServiceContainer.auth.getCurrentUser();
            if (!u) {
                navigate('/login');
                return;
            }
            setUser(u);
            setAddressInput(u.address);
            setBankForm({
                bankName: u.bankDetails?.bankName || '',
                accountNumber: u.bankDetails?.accountNumber || ''
            });

            const loan = await ServiceContainer.loan.getLoan(u.id);
            if (loan) {
                const updatedLoan = await ServiceContainer.loan.checkStatus(loan);
                setActiveLoan(updatedLoan);
            }
            const history = await ServiceContainer.loan.getHistory(u.id);
            setLoanHistory(history);
        } catch (e) {
            console.error(e);
            navigate('/login');
        }
    };
    init();
  }, [navigate, refreshTrigger]);

  // Periodic Refresh
  useEffect(() => {
    const interval = setInterval(async () => {
        setRefreshTrigger(prev => prev + 1);
    }, 15000); 
    return () => clearInterval(interval);
  }, []);

  const handleApply = async (amount: number, term: number) => {
    try {
      if (user) {
        const newLoan = await ServiceContainer.loan.createRequest(user, amount, term);
        setActiveLoan(newLoan);
        const freshUser = await ServiceContainer.auth.getCurrentUser();
        setUser(freshUser);
      }
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (addressInput.length < 5) {
        alert("Please enter a valid full address");
        return;
    }
    try {
        const updated = await ServiceContainer.auth.updateProfile(user.id, { address: addressInput });
        setUser(updated);
        // Prompt user to go to bank or verify
        if (!updated.bankDetails) {
            setActiveTab('bank');
        } else {
            setActiveTab('overview');
        }
    } catch (e: any) {
        alert(e.message);
    }
  };

  const handleUpdateBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!user) return;
    try {
        const updated = await ServiceContainer.auth.updateProfile(user.id, { bankDetails: bankForm });
        setUser(updated);
        alert("Bank details saved!");
        setActiveTab('overview');
    } catch (e: any) {
        alert(e.message);
    }
  };

  // --- IMAGE COMPRESSION LOGIC ---
  const compressImage = async (file: File): Promise<Blob> => {
      return new Promise((resolve, reject) => {
          const maxWidth = 1600; // Increased resolution
          const maxHeight = 1600;
          const reader = new FileReader();
          reader.readAsDataURL(file);
          reader.onload = (event) => {
              const img = new Image();
              img.src = event.target?.result as string;
              img.onload = () => {
                  let width = img.width;
                  let height = img.height;

                  if (width > height) {
                      if (width > maxWidth) {
                          height *= maxWidth / width;
                          width = maxWidth;
                      }
                  } else {
                      if (height > maxHeight) {
                          width *= maxHeight / height;
                          height = maxHeight;
                      }
                  }

                  const canvas = document.createElement('canvas');
                  canvas.width = width;
                  canvas.height = height;
                  const ctx = canvas.getContext('2d');
                  ctx?.drawImage(img, 0, 0, width, height);

                  canvas.toBlob((blob) => {
                      if (blob) resolve(blob);
                      else reject(new Error("Compression failed"));
                  }, 'image/jpeg', 0.85); // High quality JPEG
              };
          };
          reader.onerror = (error) => reject(error);
      });
  };

  const uploadFile = async (file: File, type: string) => {
      try {
        const compressedBlob = await compressImage(file);
        const fileExt = 'jpg';
        const fileName = `${user?.id}/${type}_${Date.now()}.${fileExt}`;

        const { error } = await supabase.storage
            .from('documents')
            .upload(fileName, compressedBlob, {
                contentType: 'image/jpeg',
                upsert: true
            });

        if (error) throw error;
        return true;
      } catch (err: any) {
          console.error("Upload error:", err);
          throw new Error(`Failed to upload ${type}: ${err.message}`);
      }
  };

  const handleVerifyDocuments = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!user) return;
    
    if (!idFront || !idBack || !selfie) {
        alert("Please upload Front, Back, and Selfie to proceed.");
        return;
    }

    setIsVerifying(true);
    
    try {
        // Parallel uploads
        await Promise.all([
            uploadFile(idFront, 'id_front'),
            uploadFile(idBack, 'id_back'),
            uploadFile(selfie, 'selfie')
        ]);

        const updatedUser = await ServiceContainer.limit.activateLimit(user);
        setUser({...updatedUser});
        alert("Verification Successful! Your credit limit has been increased.");
    } catch (err: any) {
        alert("Verification failed: " + err.message);
    } finally {
        setIsVerifying(false);
    }
  };

  const handleFileChange = (setter: React.Dispatch<React.SetStateAction<File | null>>) => (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          setter(e.target.files[0]);
      }
  };

  if (!user) return null;

  // View Helpers
  const isProfileComplete = !!user.address && user.address.length > 0;
  const isBankComplete = !!user.bankDetails;
  const canVerify = isProfileComplete && isBankComplete;
  
  const isVerified = user.isVerified || user.creditLimit > 0 || loanHistory.length > 0;
  const displayLimit = user.creditLimit;

  return (
    <div className="flex flex-col lg:flex-row gap-8 max-w-7xl mx-auto pb-10">
      
      {/* SIDEBAR */}
      <div className="lg:w-80 flex-shrink-0">
        <div className="bg-dark-900 rounded-3xl shadow-soft overflow-hidden sticky top-24">
            <div className="p-8 flex flex-col items-center border-b border-gray-800">
                <div className="w-24 h-24 bg-gradient-to-br from-brand-500 to-brand-700 rounded-full flex items-center justify-center text-3xl font-bold text-white mb-4 ring-4 ring-brand-500/20 shadow-glow">
                    {user.firstName[0]}{user.lastName[0]}
                </div>
                <h2 className="font-bold text-white text-xl">{user.firstName} {user.lastName}</h2>
                <div className="flex items-center mt-2 space-x-2">
                    <span className={`h-2 w-2 rounded-full ${isVerified ? 'bg-brand-500' : 'bg-amber-500'}`}></span>
                    <p className="text-gray-400 text-sm">{isVerified ? 'Verified Account' : 'Verification Pending'}</p>
                </div>
            </div>
            
            <div className="grid grid-cols-2 border-b border-gray-800 divide-x divide-gray-800">
                <div className="p-4 text-center">
                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider mb-1">Limit</p>
                    <p className="font-bold text-white text-lg">₦{user.creditLimit > 1000 ? (user.creditLimit / 1000) + 'k' : 0}</p>
                </div>
                <div className="p-4 text-center">
                    <p className="text-[10px] text-gray-500 uppercase font-bold tracking-wider mb-1">Status</p>
                    <p className={`font-bold text-lg ${isVerified ? 'text-brand-400' : 'text-amber-400'}`}>
                        {isVerified ? 'Active' : 'Basic'}
                    </p>
                </div>
            </div>

            <nav className="p-4 space-y-1">
                {[
                    { id: 'overview', label: 'Overview', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
                    { id: 'profile', label: 'My Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
                    { id: 'bank', label: 'Bank Settings', icon: 'M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z' },
                    { id: 'history', label: 'Loan History', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
                ].map((item) => (
                    <button 
                        key={item.id}
                        onClick={() => setActiveTab(item.id as any)}
                        className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200
                            ${activeTab === item.id 
                                ? 'bg-brand-600/10 text-brand-400' 
                                : 'text-gray-400 hover:bg-gray-800 hover:text-white'}`}
                    >
                         <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} /></svg>
                        <span>{item.label}</span>
                    </button>
                ))}
            </nav>
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <div className="flex-grow">
        
        {/* --- TAB: OVERVIEW --- */}
        {activeTab === 'overview' && (
            <div className="space-y-8 animate-fade-in">
                {/* Limit Banner */}
                <div className="relative overflow-hidden bg-dark-900 rounded-3xl p-8 lg:p-10 shadow-xl border border-gray-800">
                     <div className="absolute top-0 right-0 w-64 h-64 bg-brand-600 rounded-full filter blur-[100px] opacity-20 -translate-y-1/2 translate-x-1/3"></div>
                    <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
                        <div>
                             <p className="text-gray-400 text-sm font-medium uppercase tracking-wider mb-2">Total Available Credit</p>
                             <h1 className="text-5xl md:text-6xl font-bold text-white tracking-tight">₦{displayLimit.toLocaleString()}</h1>
                        </div>
                        
                        {!isVerified && (
                            <button 
                                onClick={() => {
                                    if(!isProfileComplete) setActiveTab('profile');
                                    else if(!isBankComplete) setActiveTab('bank');
                                }} 
                                className="bg-brand-600 hover:bg-brand-500 text-white px-8 py-3 rounded-xl font-bold text-sm shadow-glow transition-all hover:-translate-y-1"
                            >
                                Complete Verification
                            </button>
                        )}
                    </div>
                </div>

                {/* Status Cards */}
                <div className="grid md:grid-cols-3 gap-5">
                     <div className={`p-5 rounded-2xl border transition-all ${isProfileComplete ? 'bg-white border-brand-200 shadow-sm' : 'bg-white border-red-100 shadow-sm'}`}>
                        <div className="flex justify-between items-start mb-4">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isProfileComplete ? 'bg-brand-100 text-brand-600' : 'bg-red-50 text-red-500'}`}>
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
                            </div>
                            {isProfileComplete ? <span className="text-brand-600 text-xl">✓</span> : <span className="text-red-500 text-xl">!</span>}
                        </div>
                        <h3 className="font-bold text-dark-800">Profile Address</h3>
                        <p className="text-xs text-gray-500 mt-1">{isProfileComplete ? 'Address registered' : 'Action required'}</p>
                     </div>
                     
                     <div className={`p-5 rounded-2xl border transition-all ${isBankComplete ? 'bg-white border-brand-200 shadow-sm' : 'bg-white border-amber-100 shadow-sm'}`}>
                        <div className="flex justify-between items-start mb-4">
                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isBankComplete ? 'bg-brand-100 text-brand-600' : 'bg-amber-50 text-amber-500'}`}>
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" /></svg>
                            </div>
                            {isBankComplete ? <span className="text-brand-600 text-xl">✓</span> : <span className="text-amber-500 text-xl">!</span>}
                        </div>
                        <h3 className="font-bold text-dark-800">Bank Details</h3>
                        <p className="text-xs text-gray-500 mt-1">{isBankComplete ? 'Account linked' : 'Add bank account'}</p>
                     </div>

                     <div className={`p-5 rounded-2xl border transition-all ${isVerified ? 'bg-white border-brand-200 shadow-sm' : 'bg-white border-blue-100 shadow-sm'}`}>
                        <div className="flex justify-between items-start mb-4">
                             <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isVerified ? 'bg-brand-100 text-brand-600' : 'bg-blue-50 text-blue-500'}`}>
                                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                            {isVerified ? <span className="text-brand-600 text-xl">✓</span> : <span className="text-blue-500 text-xl">!</span>}
                        </div>
                        <h3 className="font-bold text-dark-800">ID Verification</h3>
                        <p className="text-xs text-gray-500 mt-1">{isVerified ? 'Identity confirmed' : 'Upload documents'}</p>
                     </div>
                </div>

                {/* Logic States */}
                {!canVerify && (
                     <div className="bg-white rounded-2xl shadow-soft border border-gray-100 p-10 text-center">
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">📝</div>
                        <h3 className="text-xl font-bold text-dark-900 mb-2">Complete your setup</h3>
                        <p className="text-gray-500 mb-8 max-w-md mx-auto">To ensure the security of our platform and access loans, please finish your profile configuration.</p>
                        <div className="flex justify-center gap-4">
                            {!isProfileComplete && <button onClick={() => setActiveTab('profile')} className="px-6 py-2 bg-dark-800 text-white rounded-lg hover:bg-dark-700 transition">Update Address</button>}
                            {!isBankComplete && <button onClick={() => setActiveTab('bank')} className="px-6 py-2 bg-dark-800 text-white rounded-lg hover:bg-dark-700 transition">Add Bank</button>}
                        </div>
                     </div>
                )}

                {canVerify && !isVerified && (
                    <div className="bg-white rounded-2xl shadow-soft border border-gray-100 overflow-hidden">
                        <div className="bg-gradient-to-r from-dark-900 to-dark-800 p-6 text-white">
                            <h3 className="text-xl font-bold">Identity Verification</h3>
                            <p className="text-gray-400 text-sm">Mandatory for all borrowers in compliance with Nigerian regulations.</p>
                        </div>

                        <div className="p-8">
                            {isVerifying ? (
                                <div className="flex flex-col items-center justify-center py-16">
                                    <div className="relative">
                                        <div className="w-20 h-20 border-4 border-gray-100 rounded-full"></div>
                                        <div className="w-20 h-20 border-4 border-brand-500 border-t-transparent rounded-full animate-spin absolute top-0 left-0"></div>
                                    </div>
                                    <p className="font-bold text-dark-800 mt-6 text-lg">Verifying Documents</p>
                                    <p className="text-gray-500 text-sm">Uploading and analyzing securely...</p>
                                </div>
                            ) : (
                                <form onSubmit={handleVerifyDocuments} className="space-y-8">
                                    <div>
                                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Document Type</label>
                                        <div className="relative">
                                            <select 
                                                value={docType}
                                                onChange={(e) => {
                                                    setDocType(e.target.value);
                                                    setIdFront(null);
                                                    setIdBack(null);
                                                }}
                                                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 appearance-none focus:outline-none focus:ring-2 focus:ring-brand-500"
                                            >
                                                {DOCUMENT_OPTIONS.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                                ))}
                                            </select>
                                            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-500">
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid md:grid-cols-3 gap-6">
                                        {/* File Inputs */}
                                        {[
                                            { label: 'Document Front', file: idFront, set: setIdFront, icon: '🪪' },
                                            { label: 'Document Back', file: idBack, set: setIdBack, icon: '🔄' },
                                            { label: 'Your Selfie', file: selfie, set: setSelfie, icon: '📸' }
                                        ].map((item, idx) => (
                                            <div key={idx} className={`relative group border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer overflow-hidden
                                                ${item.file ? 'border-brand-500 bg-brand-50' : 'border-gray-300 hover:border-brand-400 hover:bg-gray-50'}`}>
                                                <input type="file" onChange={handleFileChange(item.set)} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" accept="image/*" />
                                                <div className="text-4xl mb-3 transform group-hover:scale-110 transition-transform">{item.file ? '✅' : item.icon}</div>
                                                <p className="font-bold text-sm text-dark-800">{item.label}</p>
                                                <p className="text-xs text-gray-500 mt-1 truncate px-2">{item.file ? item.file.name : 'Tap to upload'}</p>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="bg-blue-50 p-4 rounded-xl flex items-start gap-4 text-sm text-blue-800 border border-blue-100">
                                        <span className="text-xl">💡</span>
                                        <p className="leading-relaxed">Ensure all corners of your document are visible. Your selfie must be well-lit and match the photo on your ID card.</p>
                                    </div>

                                    <button type="submit" className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold py-4 rounded-xl shadow-lg transition-all transform hover:-translate-y-0.5">
                                        Submit Verification
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                )}

                {isVerified && (
                     <>
                        {activeLoan && activeLoan.status !== LoanStatus.APPROVED && activeLoan.status !== LoanStatus.REJECTED ? (
                             <div className="bg-white rounded-2xl shadow-soft border border-gray-100 p-8 relative overflow-hidden">
                                <div className="absolute top-0 left-0 w-1 h-full bg-brand-500"></div>
                                <h3 className="text-lg font-bold text-dark-900 mb-6 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-brand-500 animate-pulse"></span>
                                    Active Application
                                </h3>
                                
                                <div className="space-y-6">
                                    <div className="flex justify-between text-sm font-bold text-gray-500 uppercase tracking-wide">
                                        <span>Progress</span>
                                        <span className="text-brand-600">{activeLoan.status.replace('_', ' ')}</span>
                                    </div>
                                    <div className="w-full bg-gray-100 h-4 rounded-full overflow-hidden shadow-inner">
                                        <div className={`h-full bg-brand-500 transition-all duration-1000 ease-out ${
                                            activeLoan.status === LoanStatus.PENDING ? 'w-1/4' :
                                            activeLoan.status === LoanStatus.DEPARTMENT_REVIEW ? 'w-2/4' :
                                            activeLoan.status === LoanStatus.MODERATOR_CHECK ? 'w-3/4' : 'w-full'
                                        }`}></div>
                                    </div>
                                    <div className="bg-brand-50 p-4 rounded-lg text-brand-800 text-sm font-medium text-center">
                                        {activeLoan.status === LoanStatus.PENDING ? 'Your application has been received.' :
                                         activeLoan.status === LoanStatus.DEPARTMENT_REVIEW ? 'Risk department is analyzing your data.' :
                                         'Final moderator check in progress.'}
                                    </div>
                                </div>
                            </div>
                        ) : activeLoan && activeLoan.status === LoanStatus.REJECTED ? (
                             <div className="bg-white rounded-2xl shadow-soft border border-red-100 p-8 border-l-4 border-l-red-500">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="bg-red-100 p-2 rounded-full text-red-600">✕</div>
                                    <h3 className="text-red-700 font-bold text-lg">Loan Rejected</h3>
                                </div>
                                <p className="text-gray-600 ml-11 mb-4">Reason: Incorrect Address specified during validation.</p>
                                <button onClick={() => setActiveLoan(null)} className="ml-11 bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 text-sm font-semibold transition">Dismiss & Try Again</button>
                            </div>
                        ) : (
                            <LoanCalculator maxAmount={user.creditLimit > 0 ? user.creditLimit : 50000} onApply={handleApply} disabled={user.creditLimit === 0} />
                        )}
                    </>
                )}
            </div>
        )}

        {/* --- TAB: PROFILE --- */}
        {activeTab === 'profile' && (
             <div className="bg-white rounded-2xl shadow-soft border border-gray-100 p-8 lg:p-10">
                <h2 className="text-2xl font-bold text-dark-900 mb-8 border-b border-gray-100 pb-4">Personal Details</h2>
                <form onSubmit={handleUpdateProfile}>
                    <div className="grid md:grid-cols-2 gap-6 mb-6">
                        {['firstName', 'lastName', 'email', 'phone'].map((field) => (
                             <div key={field}>
                                <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">{field.replace(/([A-Z])/g, ' $1')}</label>
                                <input disabled value={(user as any)[field]} className="w-full bg-gray-50 border border-gray-200 rounded-xl p-3.5 text-gray-500 font-medium cursor-not-allowed" />
                            </div>
                        ))}
                    </div>
                    
                    <div className="mb-8">
                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-1.5">Residential Address</label>
                        <textarea 
                            value={addressInput} 
                            onChange={(e) => setAddressInput(e.target.value)}
                            className="w-full bg-white border border-gray-300 rounded-xl p-4 focus:ring-2 focus:ring-brand-500 focus:border-transparent outline-none transition-all"
                            rows={4}
                            placeholder="Enter your full home address including state and LGA"
                        />
                    </div>

                    <div className="flex justify-end">
                        <button type="submit" className="bg-dark-900 hover:bg-dark-800 text-white px-8 py-3 rounded-xl font-bold transition shadow-lg">
                            Save Changes
                        </button>
                    </div>
                </form>
             </div>
        )}

        {/* --- TAB: BANK --- */}
        {activeTab === 'bank' && (
             <div className="bg-white rounded-2xl shadow-soft border border-gray-100 p-8 lg:p-10">
                <h2 className="text-2xl font-bold text-dark-900 mb-2">Bank Account</h2>
                <p className="text-gray-500 mb-8 text-sm">Securely link your bank account for instant disbursements.</p>

                <form onSubmit={handleUpdateBank} className="max-w-xl">
                    <div className="space-y-6">
                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Bank Name</label>
                            <div className="relative">
                                <select 
                                    value={bankForm.bankName}
                                    onChange={(e) => setBankForm({...bankForm, bankName: e.target.value})}
                                    className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 appearance-none focus:bg-white focus:ring-2 focus:ring-brand-500 outline-none transition-all"
                                    required
                                >
                                    <option value="">Select Bank</option>
                                    {['Access Bank', 'GTBank', 'Zenith Bank', 'UBA', 'First Bank', 'OPay', 'PalmPay', 'Kuda'].map(b => (
                                        <option key={b} value={b}>{b}</option>
                                    ))}
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-gray-500">
                                    <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" /></svg>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Account Number</label>
                            <input 
                                type="text"
                                maxLength={10}
                                value={bankForm.accountNumber}
                                onChange={(e) => setBankForm({...bankForm, accountNumber: e.target.value})}
                                className="w-full bg-gray-50 border border-gray-200 rounded-xl p-4 focus:bg-white focus:ring-2 focus:ring-brand-500 outline-none transition-all font-mono text-lg tracking-widest"
                                placeholder="0123456789"
                                required
                            />
                        </div>

                        <button type="submit" className="w-full bg-brand-600 hover:bg-brand-500 text-white font-bold py-4 rounded-xl shadow-lg mt-4 transition-all">
                            Save Bank Details
                        </button>
                    </div>
                </form>
             </div>
        )}

        {/* --- TAB: HISTORY --- */}
        {activeTab === 'history' && (
             <div className="bg-white rounded-2xl shadow-soft border border-gray-100 overflow-hidden">
                <div className="p-8 border-b border-gray-100">
                    <h2 className="text-xl font-bold text-dark-900">Loan History</h2>
                </div>
                {loanHistory.length === 0 ? (
                    <div className="p-16 text-center text-gray-400">
                        <div className="text-4xl mb-3">📂</div>
                        <p>No transactions found.</p>
                    </div>
                ) : (
                    <table className="w-full text-left text-sm text-gray-600">
                        <thead className="bg-gray-50 text-gray-400 font-bold uppercase text-xs tracking-wider">
                            <tr>
                                <th className="p-5 pl-8">Date</th>
                                <th className="p-5">Amount</th>
                                <th className="p-5">Status</th>
                                <th className="p-5">Term</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {loanHistory.map(l => (
                                <tr key={l.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="p-5 pl-8 font-medium">{new Date(l.createdAt).toLocaleDateString()}</td>
                                    <td className="p-5 font-bold text-dark-900">₦{l.amount.toLocaleString()}</td>
                                    <td className="p-5">
                                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide
                                            ${l.status === LoanStatus.APPROVED ? 'bg-brand-100 text-brand-700' : 
                                              l.status === LoanStatus.REJECTED ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {l.status}
                                        </span>
                                    </td>
                                    <td className="p-5 text-gray-500">{l.termDays} Days</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
             </div>
        )}
      </div>
    </div>
  );
};
