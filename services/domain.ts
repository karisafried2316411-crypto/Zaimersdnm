
import { supabase } from './supabase';
import { User, Loan, LoanStatus, IAuthManager, ILimitManager, ILoanProcessor, IReferralSystem, BankDetails } from '../types';
import { ReferralSystem } from './ReferralSystem';

// Helper to map DB user to App User
const mapUser = (dbUser: any): User => {
    return {
        id: dbUser.id,
        phone: dbUser.phone,
        email: dbUser.email,
        firstName: dbUser.first_name,
        lastName: dbUser.last_name,
        address: dbUser.address || '',
        creditLimit: dbUser.credit_limit,
        cookieFingerprint: dbUser.cookie_fingerprint,
        referrerId: dbUser.referrer_id,
        passwordHash: dbUser.password_hash,
        isAgent: dbUser.is_agent,
        isVerified: dbUser.is_verified,
        createdAt: new Date(dbUser.created_at).getTime(),
        bankDetails: (dbUser.bank_name && dbUser.account_number) ? {
            bankName: dbUser.bank_name,
            accountNumber: dbUser.account_number
        } : undefined
    };
};

// --- Limit Manager ---
class LimitManager implements ILimitManager {
  async activateLimit(user: User): Promise<User> {
    if (!user.address || user.address.length < 5) {
        throw new Error("Address is required before verification.");
    }

    // 50,000 NGN limit
    const updates = {
        credit_limit: 50000,
        is_verified: true
    };

    const { data, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', user.id)
        .select()
        .single();

    if (error) throw new Error(error.message);

    const updatedUser = mapUser(data);
    localStorage.setItem('mfo_session', JSON.stringify(updatedUser)); 
    return updatedUser;
  }
}

// --- Loan Processor ---
class LoanProcessor implements ILoanProcessor {
  private referralSystem: IReferralSystem;

  constructor(referralSystem: IReferralSystem) {
    this.referralSystem = referralSystem;
  }

  async createRequest(user: User, amount: number, term: number): Promise<Loan> {
    // 1. Check Limit (Re-fetch to be safe)
    const { data: dbUser, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();
    
    if (error || !dbUser) throw new Error("User not found or connection error");
    
    if (amount > dbUser.credit_limit) {
      throw new Error("Limit exceeded. Available: ₦" + dbUser.credit_limit.toLocaleString());
    }
    if (!dbUser.is_verified) {
       throw new Error("Verification required.");
    }

    // 2. Deduct Limit
    const newLimit = dbUser.credit_limit - amount;
    const { error: updateError } = await supabase
        .from('users')
        .update({ credit_limit: newLimit })
        .eq('id', user.id);
    
    if (updateError) throw new Error("Failed to update limit: " + updateError.message);
    
    user.creditLimit = newLimit;
    localStorage.setItem('mfo_session', JSON.stringify(user));

    // 3. Create Loan
    const loanData = {
      user_id: user.id,
      amount,
      term_days: term,
      status: LoanStatus.PENDING,
    };

    const { data: loan, error: loanError } = await supabase
        .from('loans')
        .insert(loanData)
        .select()
        .single();

    if (loanError) throw new Error("Failed to create loan: " + loanError.message);

    // 4. Trigger Referral (Non-blocking)
    try {
        await this.referralSystem.processLoanTaken(user.id, amount);
    } catch (err) {
        console.error("Referral processing error (non-fatal):", err);
    }

    return {
        id: loan.id,
        userId: loan.user_id,
        amount: loan.amount,
        termDays: loan.term_days,
        status: loan.status as LoanStatus,
        createdAt: new Date(loan.created_at).getTime(),
        updatedAt: new Date(loan.updated_at).getTime()
    };
  }

  async getLoan(userId: string): Promise<Loan | null> {
    const { data, error } = await supabase
        .from('loans')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1);

    if (error) {
        console.error(error);
        return null;
    }

    if (!data || data.length === 0) return null;
    const loan = data[0];

    return {
        id: loan.id,
        userId: loan.user_id,
        amount: loan.amount,
        termDays: loan.term_days,
        status: loan.status as LoanStatus,
        createdAt: new Date(loan.created_at).getTime(),
        updatedAt: new Date(loan.updated_at).getTime()
    };
  }

  async getHistory(userId: string): Promise<Loan[]> {
    const { data, error } = await supabase
        .from('loans')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

    if (error) return [];

    return data.map((l: any) => ({
        id: l.id,
        userId: l.user_id,
        amount: l.amount,
        termDays: l.term_days,
        status: l.status as LoanStatus,
        createdAt: new Date(l.created_at).getTime(),
        updatedAt: new Date(l.updated_at).getTime()
    }));
  }

  async checkStatus(loan: Loan): Promise<Loan> {
    const now = Date.now();
    const elapsedMs = now - loan.createdAt;
    const demoElapsedHours = elapsedMs / 1000; // 1 sec = 1 hour simulation

    let newStatus = loan.status;

    if (demoElapsedHours >= 48) {
      newStatus = LoanStatus.REJECTED;
    } else if (demoElapsedHours >= 24) {
      newStatus = LoanStatus.MODERATOR_CHECK;
    } else if (demoElapsedHours >= 12) {
      newStatus = LoanStatus.DEPARTMENT_REVIEW;
    }

    if (newStatus !== loan.status) {
      await supabase.from('loans').update({ status: newStatus }).eq('id', loan.id);
      loan.status = newStatus;
    }

    return loan;
  }
}

// --- Auth Manager ---
class AuthManager implements IAuthManager {
  private limitManager: ILimitManager;
  private referralSystem: IReferralSystem;

  constructor(limitManager: ILimitManager, referralSystem: IReferralSystem) {
    this.limitManager = limitManager;
    this.referralSystem = referralSystem;
  }

  async validatePhone(phone: string): Promise<boolean> {
    const regex = /^\+234\d{10}$/;
    return regex.test(phone);
  }

  async register(data: any): Promise<User> {
    if (!await this.validatePhone(data.phone)) {
      throw new Error("Invalid phone number. Use format +234XXXXXXXXXX");
    }
    
    // Check exist (Use maybeSingle to avoid 406/PGRST116 error logging)
    const { data: existing } = await supabase
        .from('users')
        .select('id')
        .eq('phone', data.phone)
        .maybeSingle();
        
    if (existing) throw new Error("User with this phone already exists.");

    // Validate Referrer UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const validReferrer = (data.referrerId && uuidRegex.test(data.referrerId)) ? data.referrerId : null;

    const newUserPayload = {
      phone: data.phone,
      email: data.email,
      first_name: data.firstName,
      last_name: data.lastName,
      password_hash: 'hashed_' + data.password, // Simple hash as requested
      credit_limit: 0,
      cookie_fingerprint: 'device_' + Date.now(),
      referrer_id: validReferrer,
      is_agent: false,
      is_verified: false,
      address: ''
    };

    const { data: user, error } = await supabase
        .from('users')
        .insert(newUserPayload)
        .select()
        .single();

    if (error) {
        console.error("Supabase Registration Error:", JSON.stringify(error));
        throw new Error("Registration failed: " + (error.message || "Unknown DB Error"));
    }

    // Process Referral safely - don't block registration if this fails
    if (user.referrer_id) {
      try {
        await this.referralSystem.processRegistration(user.id, user.referrer_id);
      } catch (refError) {
        console.warn("Referral processing failed (non-critical):", refError);
      }
    }

    const appUser = mapUser(user);
    localStorage.setItem('mfo_session', JSON.stringify(appUser));
    return appUser;
  }

  async login(phone: string, password?: string): Promise<User> {
    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('phone', phone)
        .maybeSingle();

    if (error) {
        throw new Error(error.message);
    }
    if (!user) throw new Error("User not found");

    if (password && user.password_hash !== 'hashed_' + password) {
        throw new Error("Invalid password");
    }

    const appUser = mapUser(user);
    localStorage.setItem('mfo_session', JSON.stringify(appUser));
    return appUser;
  }

  logout() {
    localStorage.removeItem('mfo_session');
  }

  async getCurrentUser(): Promise<User | null> {
    const session = localStorage.getItem('mfo_session');
    if (!session) return null;
    
    const localUser = JSON.parse(session);
    
    // Refresh from DB
    const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', localUser.id)
        .maybeSingle();
    
    if (error || !user) return null;
    
    const freshUser = mapUser(user);
    localStorage.setItem('mfo_session', JSON.stringify(freshUser));
    return freshUser;
  }

  async updateProfile(userId: string, data: Partial<User>): Promise<User> {
    const updates: any = {};
    if (data.address) updates.address = data.address;
    if (data.isAgent !== undefined) updates.is_agent = data.isAgent;
    if (data.bankDetails) {
        updates.bank_name = data.bankDetails.bankName;
        updates.account_number = data.bankDetails.accountNumber;
    }

    const { data: updated, error } = await supabase
        .from('users')
        .update(updates)
        .eq('id', userId)
        .select()
        .single();

    if (error) throw new Error(error.message);
    
    const appUser = mapUser(updated);
    localStorage.setItem('mfo_session', JSON.stringify(appUser));
    return appUser;
  }
}

// --- Container ---
const referralSystem = new ReferralSystem();
const limitManager = new LimitManager();
const loanProcessor = new LoanProcessor(referralSystem);
const authManager = new AuthManager(limitManager, referralSystem);

export const ServiceContainer = {
  auth: authManager,
  limit: limitManager,
  loan: loanProcessor,
  referral: referralSystem
};
