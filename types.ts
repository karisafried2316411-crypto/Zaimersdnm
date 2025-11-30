
export enum LoanStatus {
  PENDING = 'pending',
  DEPARTMENT_REVIEW = 'department_review',
  MODERATOR_CHECK = 'moderator_check',
  REJECTED = 'rejected',
  APPROVED = 'approved'
}

export enum TransactionType {
  REGISTRATION_BONUS = 'registration_bonus',
  LOAN_COMMISSION = 'loan_commission',
  SUB_AGENT_BONUS = 'sub_agent_bonus',
  PAYOUT = 'payout'
}

export interface BankDetails {
  bankName: string;
  accountNumber: string;
}

export interface User {
  id: string;
  phone: string;
  email: string;
  firstName: string;
  lastName: string;
  address: string;
  bankDetails?: BankDetails;
  creditLimit: number;
  cookieFingerprint: string;
  referrerId?: string;
  passwordHash: string;
  isAgent?: boolean;
  isVerified: boolean; // Permanent flag for cookie/ID check
  createdAt: number; // Stored as ISO string or timestamp in DB, converted to number in frontend logic if needed
}

export interface Loan {
  id: string;
  userId: string;
  amount: number;
  termDays: number;
  status: LoanStatus;
  createdAt: number;
  updatedAt: number;
}

export interface Wallet {
  userId: string;
  balance: number;
  payoutAttempts: number;
}

export interface Transaction {
  id: string;
  userId: string;
  type: TransactionType;
  amount: number;
  sourceUserId?: string;
  date: string;
  status?: 'completed' | 'pending';
}

export interface IAuthManager {
  register(data: Partial<User>): Promise<User>;
  login(phone: string, password?: string): Promise<User>;
  logout(): void;
  getCurrentUser(): Promise<User | null>;
  updateProfile(userId: string, data: Partial<User>): Promise<User>;
}

export interface ILimitManager {
  activateLimit(user: User): Promise<User>;
}

export interface ILoanProcessor {
  createRequest(user: User, amount: number, term: number): Promise<Loan>;
  getLoan(userId: string): Promise<Loan | null>;
  checkStatus(loan: Loan): Promise<Loan>;
  getHistory(userId: string): Promise<Loan[]>;
}

export interface IReferralSystem {
  processRegistration(newUserId: string, referrerId: string): Promise<void>;
  processLoanTaken(borrowerId: string, loanAmount: number): Promise<void>;
  getStats(userId: string): Promise<{ invited: number; earned: number; transactions: Transaction[] }>;
  requestPayout(userId: string, amount: number): Promise<Transaction>;
}
