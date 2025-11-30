
import { supabase } from './supabase';
import { IReferralSystem, TransactionType, Transaction, Wallet } from '../types';

export class ReferralSystem implements IReferralSystem {
  
  private async getOrCreateWallet(userId: string): Promise<Wallet> {
    // Try find
    const { data, error } = await supabase
        .from('wallets')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
    
    if (data) {
        return {
            userId: data.user_id,
            balance: data.balance,
            payoutAttempts: data.payout_attempts
        };
    }

    // Create
    const { data: newData, error: createError } = await supabase
        .from('wallets')
        .insert({ 
            user_id: userId, 
            balance: 0, 
            payout_attempts: 0 
        })
        .select()
        .single();
    
    if (createError) throw new Error("Wallet creation failed: " + createError.message);

    return {
        userId: newData.user_id,
        balance: newData.balance,
        payoutAttempts: newData.payout_attempts
    };
  }

  private async addTransaction(userId: string, amount: number, type: TransactionType, sourceId?: string): Promise<Transaction> {
    const wallet = await this.getOrCreateWallet(userId);
    const { data: wData } = await supabase.from('wallets').select('id').eq('user_id', userId).single();

    // Calculate new balance
    let newBalance = wallet.balance;
    if (type === TransactionType.PAYOUT) {
        newBalance -= amount;
    } else {
        newBalance += amount;
    }

    // Update Wallet
    await supabase.from('wallets').update({ balance: newBalance }).eq('id', wData.id);

    // Insert Transaction
    const txData = {
      user_id: userId,
      amount,
      type,
      source_user_id: sourceId || null,
      status: 'completed',
      date: new Date().toISOString()
    };

    const { data, error } = await supabase.from('transactions').insert(txData).select().single();

    if (error) throw new Error("Transaction failed: " + error.message);

    return {
        id: data.id,
        userId: data.user_id,
        amount: data.amount,
        type: data.type as TransactionType,
        sourceUserId: data.source_user_id,
        date: data.date,
        status: data.status
    };
  }

  async processRegistration(newUserId: string, referrerId: string): Promise<void> {
    if (!referrerId) return;
    if (newUserId === referrerId) return;

    // Direct Registration Bonus: 150 NGN
    try {
        await this.addTransaction(referrerId, 150, TransactionType.REGISTRATION_BONUS, newUserId);
    } catch (e) {
        console.error("Failed to process registration bonus:", e);
        // Do not throw; we don't want to break the user flow
    }
  }

  async processLoanTaken(borrowerId: string, loanAmount: number): Promise<void> {
    // Get borrower to find referrer
    const { data: borrower } = await supabase.from('users').select('referrer_id').eq('id', borrowerId).maybeSingle();
    
    if (!borrower || !borrower.referrer_id) return;

    const referrerId = borrower.referrer_id;
    const directCommission = loanAmount * 0.02; // 2%

    try {
        // 1. Pay Direct Referrer
        await this.addTransaction(referrerId, directCommission, TransactionType.LOAN_COMMISSION, borrowerId);

        // 2. MLM: Level 2
        const { data: referrer } = await supabase.from('users').select('referrer_id').eq('id', referrerId).maybeSingle();
        
        if (referrer && referrer.referrer_id) {
            const subAgentId = referrer.referrer_id;
            const subCommission = directCommission * 0.05; // 5% of Referrer's income
            
            if (subCommission > 1) {
                await this.addTransaction(subAgentId, subCommission, TransactionType.SUB_AGENT_BONUS, referrerId);
            }
        }
    } catch (e) {
        console.error("Failed to process loan commission:", e);
    }
  }

  async requestPayout(userId: string, amount: number): Promise<Transaction> {
      const wallet = await this.getOrCreateWallet(userId);
      const { data: user } = await supabase.from('users').select('*').eq('id', userId).single();

      if (!user) throw new Error("User not found.");
      if (!user.bank_name || !user.account_number) throw new Error("Please add your bank details in Dashboard > Bank Settings first.");
      
      if (amount <= 0) throw new Error("Invalid amount.");
      if (wallet.balance < amount) throw new Error("Insufficient balance.");

      // --- 7-DAY RULE CHECK ---
      const { data: myReferrals } = await supabase
        .from('users')
        .select('created_at')
        .eq('referrer_id', userId)
        .order('created_at', { ascending: true });

      if (!myReferrals || myReferrals.length === 0) {
          throw new Error("You cannot withdraw funds until you have at least one active referral.");
      }

      const firstReferralDate = new Date(myReferrals[0].created_at).getTime();
      const now = Date.now();
      const diffMs = now - firstReferralDate;
      const diffDays = diffMs / (1000 * 60 * 60 * 24);

      if (diffDays < 7) {
          const daysLeft = Math.ceil(7 - diffDays);
          throw new Error(`Security Hold: Payouts are enabled 7 days after your first client registration. Please wait ${daysLeft} more day(s).`);
      }

      // --- SIMULATION LOGIC ---
      const { data: wData } = await supabase.from('wallets').select('id').eq('user_id', userId).single();
      const newAttempts = (wallet.payoutAttempts || 0) + 1;
      await supabase.from('wallets').update({ payout_attempts: newAttempts }).eq('id', wData.id);

      if (newAttempts <= 2) {
          throw new Error("Bank Transfer Failed: The destination bank rejected the transaction due to mismatched account details. Please verify your bank settings.");
      } else {
          throw new Error("MAINTENANCE_MODE");
      }
      
      // Unreachable
      return this.addTransaction(userId, amount, TransactionType.PAYOUT);
  }

  async getStats(userId: string) {
    const { count } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true })
        .eq('referrer_id', userId);
        
    const wallet = await this.getOrCreateWallet(userId);
    const { data: txs } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: false });

    const mappedTxs = (txs || []).map((t: any) => ({
        id: t.id,
        userId: t.user_id,
        amount: t.amount,
        type: t.type as TransactionType,
        sourceUserId: t.source_user_id,
        date: t.date,
        status: t.status
    }));
    
    return {
      invited: count || 0,
      earned: wallet.balance,
      transactions: mappedTxs
    };
  }
}
