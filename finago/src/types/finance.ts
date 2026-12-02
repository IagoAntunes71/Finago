export type PaymentMethod = 'Cartão' | 'Pix' | 'Débito' | 'Dinheiro';

export type TransactionKind =
    | 'expense'         // Entra no orçamento mensal do Finago
    | 'invoice_payment' // Quitação de fatura: abate a fatura, sem duplicar no orçamento
    | 'transfer';       // Transferência entre contas próprias: fora do total de despesas

export type CategoryType = 'food' | 'transport' | 'market' | 'bills' | 'other';

export interface Transaction {
    id: string;
    title: string;
    amount: number;
    method: PaymentMethod;
    kind: TransactionKind;
    category: CategoryType;
    date: string; // YYYY-MM-DD
    time: string; // HH:mm
}

export interface BudgetConfig {
    userName: string;
    monthlyBudget: number;
    invoiceDueDate: string; // Ex: "5/12"
    initialInvoiceAmount: number;
}