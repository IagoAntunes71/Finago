export type PaymentMethod = 'Crédito' | 'Pix' | 'Débito' | 'Dinheiro';

export type TransactionKind =
    | 'expense'         // Entra no orçamento mensal do Finago
    | 'invoice_payment' // Quitação de fatura: registrada separadamente sem distorcer o total
    | 'transfer'        // Transferência entre contas próprias: fora do total de despesas
    | 'income';         // Entrada externa efetivada (ex: Pix recebido de terceiros)

export type CategoryType =
    | 'food'
    | 'transport'
    | 'market'
    | 'bills'
    | 'installments'
    | 'other';

export interface Transaction {
    id: string;
    title: string;
    amount: number;
    method: PaymentMethod;
    kind: TransactionKind;
    category: CategoryType;
    date: string; // YYYY-MM-DD
    time: string; // HH:mm
    bankName?: string;
    itemId?: string;
    accountType?: 'CHECKING' | 'CREDIT' | 'SAVINGS' | 'OTHER';
    isFutureForecast?: boolean;
    billId?: string;
    billDueMonth?: string; // YYYY-MM
}

export interface CategoryRule {
    id: string;
    keyword: string;
    category: CategoryType;
    createdAt?: string;
}

export interface CategorySubbudget {
    id?: string;
    competencia: string; // YYYY-MM
    category: CategoryType;
    limitAmount: number;
    updatedAt?: string;
}

export interface RecurringSubscription {
    key: string;
    title: string;
    estimatedAmount: number;
    category: CategoryType;
    method: PaymentMethod;
    monthsCount: number;
    lastDate: string;
    chargedThisMonth: boolean;
    isConfirmedMultiMonth: boolean;
    latestTx: Transaction;
}

export interface BudgetConfig {
    userName: string;
    monthlyBudget: number;
    invoiceDueDate: string; // Ex: "5/12"
    initialInvoiceAmount: number;
    avatarUrl?: string;
    showCashflowMetrics?: boolean;
    budgetHistory?: Record<string, number>; // chave YYYY-MM -> teto daquela competência
}

export interface PastPaidBillSummary {
    billId: string;
    dueDateISO: string;
    dueDateShort: string;
    dueMonth: string; // YYYY-MM
    originalAmount: number;
    paidAmount: number;
    status: 'QUITADA' | 'PARCIALMENTE_PAGA' | 'PENDENTE_CONFIRMACAO';
    paymentConfirmed: boolean;
}

export interface BankCreditCard {
    invoiceUnavailable?: boolean;
    invoiceEstimated?: boolean;
    accountId: string;
    name: string;
    balance: number;
    openBillAmount?: number | null;
    openBillId?: string | null;
    openCycleAmount?: number | null;
    nextOpenBillAmount?: number | null;
    nextDueDate?: string | null;
    nextCycleAmount?: number | null;
    manualOpenAmount?: number | null;
    rawBillsCount?: number;
    rawTxCount?: number;
    creditLimit: number | null;
    availableCreditLimit: number | null;
    dueDate: string | null;
    closeDate: string | null;
    brand: string | null;
    level: string | null;
    pastPaidBills?: PastPaidBillSummary[];
    historyCoverageStartISO?: string | null;
    historyCoverageEndISO?: string | null;
    historyTruncated?: boolean;
}

export interface BankConnection {
    item_id: string;
    connector_name: string;
    status: string;
    last_sync_at: string | null;
    credit_cards?: BankCreditCard[];
    history_coverage?: {
        oldestTxDate?: string | null;
        newestTxDate?: string | null;
        totalFetched?: number;
        truncated?: boolean;
    } | null;
}
