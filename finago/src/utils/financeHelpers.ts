import {
    BankConnection,
    BudgetConfig,
    CategoryType,
    PaymentMethod,
    Transaction,
} from '@/types/finance';

export const BANK_ACCENT_COLORS = ['#22C55E', '#38BDF8', '#F59E0B', '#F472B6'];

export const DEFAULT_CONFIG: BudgetConfig = {
    userName: 'Iago',
    monthlyBudget: 2000,
    invoiceDueDate: '5/12',
    initialInvoiceAmount: 0,
};

export interface DateInfo {
    todayISO: string;
    monthPrefix: string;
    monthLabel: string;
    lastDayLabel: string;
    remainingDays: number;
    dayOfMonth: number;
    lastDayOfMonth: number;
    formattedHeaderDate: string;
    greeting: string;
}

export interface BankInvoiceSummary {
    cardKey: string;
    itemId: string;
    accountId: string;
    bankName: string;
    viaAggregator: string | null;
    color: string;
    invoiceAmount: number;
    creditLimit: number | null;
    availableLimit: number | null;
    dueDate: string;
    closeDate: string | null;
    rawBillsCount?: number;
    rawTxCount?: number;
    isManualOpenValue?: boolean;
    isQuitacaoCard?: boolean;
    cardTransactions: Transaction[];
}

export const CATEGORY_META: Record<
    CategoryType,
    {
        label: string;
        shortLabel: string;
        hex: string;
        badgeBg: string;
        badgeText: string;
        badgeBorder: string;
    }
> = {
    food: {
        label: 'Alimentação',
        shortLabel: 'Alimentação',
        hex: '#F97316',
        badgeBg: 'bg-orange-500/12',
        badgeText: 'text-orange-400',
        badgeBorder: 'border-orange-500/20',
    },
    market: {
        label: 'Mercado & Farmácia',
        shortLabel: 'Mercado',
        hex: '#22C55E',
        badgeBg: 'bg-emerald-500/12',
        badgeText: 'text-emerald-400',
        badgeBorder: 'border-emerald-500/20',
    },
    bills: {
        label: 'Contas & Assinaturas',
        shortLabel: 'Contas',
        hex: '#A78BFA',
        badgeBg: 'bg-violet-500/12',
        badgeText: 'text-violet-400',
        badgeBorder: 'border-violet-500/20',
    },
    transport: {
        label: 'Transporte',
        shortLabel: 'Transporte',
        hex: '#38BDF8',
        badgeBg: 'bg-sky-500/12',
        badgeText: 'text-sky-400',
        badgeBorder: 'border-sky-500/20',
    },
    installments: {
        label: 'Parcelas',
        shortLabel: 'Parcelas',
        hex: '#F59E0B',
        badgeBg: 'bg-amber-500/12',
        badgeText: 'text-amber-400',
        badgeBorder: 'border-amber-500/20',
    },
    other: {
        label: 'Outros & Produtos',
        shortLabel: 'Outros',
        hex: '#94A3B8',
        badgeBg: 'bg-slate-400/10',
        badgeText: 'text-slate-300',
        badgeBorder: 'border-white/10',
    },
};

export const INITIAL_DATE_INFO: DateInfo = {
    todayISO: '',
    monthPrefix: '',
    monthLabel: '',
    lastDayLabel: '--/--',
    remainingDays: 1,
    dayOfMonth: 1,
    lastDayOfMonth: 30,
    formattedHeaderDate: '',
    greeting: 'Olá',
};

export function normalizePaymentMethod(raw?: string | null): PaymentMethod {
    const clean = String(raw || '').trim();
    const norm = clean
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    if (norm === 'cartao' || norm === 'credito') return 'Crédito';
    if (norm === 'pix') return 'Pix';
    if (norm === 'debito') return 'Débito';
    if (norm === 'dinheiro') return 'Dinheiro';
    return 'Crédito';
}

export function hasInstallmentPattern(text?: string | null): boolean {
    const clean = String(text || '').trim();
    if (!clean) return false;

    // Identifica padrões de parcela como 4/10, 02/06, 1/12 (ignorando datas DD/MM/AAAA)
    const regex = /(?<![\d/])(\d{1,2})\/(\d{1,2})(?![\d/])/g;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(clean)) !== null) {
        const current = Number(match[1]);
        const total = Number(match[2]);
        if (current >= 1 && total >= 2 && total <= 48 && current <= total) {
            return true;
        }
    }
    return false;
}

export function normalizeBankDisplayName(rawName?: string | null): string {
    const clean = String(rawName || '').trim();
    if (!clean) return '';
    const norm = clean
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    if (
        norm === 'gold' ||
        norm === 'cartao gold' ||
        norm.includes('nubank') ||
        norm.includes('nu pagamentos') ||
        norm.includes('ultravioleta') ||
        norm.includes('roxinho')
    ) {
        return 'Nubank';
    }
    if (norm.includes('mercado pago') || norm.includes('mercadopago')) {
        return 'Mercado Pago';
    }
    if (norm.includes('neon')) {
        return 'Neon';
    }
    return clean;
}

export function getBankAccentColor(bankName: string, fallbackIndex = 0): string {
    const norm = normalizeBankDisplayName(bankName).toLowerCase();
    if (norm === 'nubank') return '#9333EA';
    if (norm === 'mercado pago') return '#009EE3';
    if (norm === 'neon') return '#00E5FF';
    if (norm === 'quitação' || norm === 'quitacao') return '#22C55E';
    return BANK_ACCENT_COLORS[fallbackIndex % BANK_ACCENT_COLORS.length];
}

export function getTodayISO(): string {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
    }).format(new Date());
}

export function getCurrentTimeBR(): string {
    return new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    }).format(new Date());
}

export function getBrazilDateInfo(now = new Date()): DateInfo {
    const todayISO = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
    }).format(now);

    const [yearStr, monthStr, dayStr] = todayISO.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr);
    const day = Number(dayStr);

    const lastDayOfMonth = new Date(year, month, 0).getDate();
    const remainingDays = Math.max(1, lastDayOfMonth - day + 1);

    const weekday = now.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'long',
    });
    const dayAndMonth = now.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: 'numeric',
        month: 'long',
    });
    const monthName = now.toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        month: 'long',
    });

    const formattedHeaderDate = `${weekday.charAt(0).toUpperCase() + weekday.slice(1)}, ${dayAndMonth}`;
    const monthLabel = monthName.charAt(0).toUpperCase() + monthName.slice(1);

    const hourPart = new Intl.DateTimeFormat('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: 'numeric',
        hourCycle: 'h23',
    })
        .formatToParts(now)
        .find((p) => p.type === 'hour')?.value;

    const hourBR = Number(hourPart ?? now.getHours());

    let greeting = 'Boa noite';
    if (hourBR >= 5 && hourBR < 12) {
        greeting = 'Bom dia';
    } else if (hourBR >= 12 && hourBR < 18) {
        greeting = 'Boa tarde';
    }

    return {
        todayISO,
        monthPrefix: `${yearStr}-${monthStr}`,
        monthLabel,
        lastDayLabel: `${lastDayOfMonth}/${monthStr}`,
        remainingDays,
        dayOfMonth: day,
        lastDayOfMonth,
        formattedHeaderDate,
        greeting,
    };
}

function isCreditMethod(method?: string | null): boolean {
    const normalized = normalizePaymentMethod(method);
    return normalized === 'Crédito';
}

export function computeFinanceMetrics(
    transactions: Transaction[],
    config: BudgetConfig,
    dateInfo: DateInfo,
    connections: BankConnection[]
) {
    const monthTransactions = dateInfo.monthPrefix
        ? transactions.filter((t) => t.date.startsWith(dateInfo.monthPrefix))
        : transactions;

    const monthExpenses = monthTransactions.filter((t) => t.kind === 'expense');
    const totalSpent = monthExpenses.reduce((acc, t) => acc + t.amount, 0);

    const remainingBudget = config.monthlyBudget - totalSpent;
    const dailyAllowance = Math.max(0, remainingBudget / dateInfo.remainingDays);
    const progressPercent =
        config.monthlyBudget > 0
            ? Math.min(100, Math.max(0, (totalSpent / config.monthlyBudget) * 100))
            : 0;

    const idealPacePercent = Math.min(
        100,
        Math.max(4, (dateInfo.dayOfMonth / Math.max(1, dateInfo.lastDayOfMonth)) * 100)
    );
    const isOverPace = progressPercent > idealPacePercent + 3;

    const todayExpenses = monthExpenses.filter((t) => t.date === dateInfo.todayISO);
    const spentToday = todayExpenses.reduce((acc, t) => acc + t.amount, 0);

    const sparklineValues: number[] = [];
    if (dateInfo.todayISO) {
        const baseTime = new Date(`${dateInfo.todayISO}T12:00:00Z`).getTime();
        for (let i = 6; i >= 0; i--) {
            const dStr = new Date(baseTime - i * 86400000).toISOString().slice(0, 10);
            const dayTotal = monthExpenses
                .filter((t) => t.date === dStr)
                .reduce((sum, t) => sum + t.amount, 0);
            sparklineValues.push(dayTotal);
        }
    } else {
        sparklineValues.push(0, 0, 0, 0, 0, 0, 0);
    }

    const recentCycleCutoffISO = dateInfo.todayISO
        ? new Date(new Date(`${dateInfo.todayISO}T12:00:00Z`).getTime() - 32 * 86400000)
            .toISOString()
            .slice(0, 10)
        : '';

    const bankInvoices: BankInvoiceSummary[] = [];
    let colorIdx = 0;

    for (const conn of connections) {
        const cards = Array.isArray(conn.credit_cards) ? conn.credit_cards : [];
        const isAggregator =
            conn.connector_name.toLowerCase().replace(/\s+/g, '') === 'meupluggy';

        if (cards.length > 0) {
            for (const card of cards) {
                const cardBankName = normalizeBankDisplayName(card.name || conn.connector_name);
                const color = getBankAccentColor(cardBankName, colorIdx);
                colorIdx += 1;

                const isOpenUnclosed = !card.dueDate || card.dueDate === 'Em aberto';
                const txPool = isOpenUnclosed
                    ? transactions.filter((t) => !recentCycleCutoffISO || t.date >= recentCycleCutoffISO)
                    : monthTransactions;

                const cardTxs = txPool.filter((t) => {
                    if (t.kind !== 'expense' || !isCreditMethod(t.method)) return false;
                    const txBank = normalizeBankDisplayName(t.bankName);
                    if (txBank && txBank.toLowerCase() === cardBankName.toLowerCase()) {
                        return true;
                    }
                    if (cards.length === 1 && t.itemId === conn.item_id) {
                        return true;
                    }
                    return false;
                });

                const computedCycleCharges = cardTxs.reduce((sum, t) => sum + t.amount, 0);

                const officialMonthBill =
                    card.openBillAmount != null && Number(card.openBillAmount) > 0
                        ? Number(card.openBillAmount)
                        : null;

                const openCycleMonthAmount = Math.max(
                    0,
                    Number(card.openCycleAmount ?? 0),
                    computedCycleCharges
                );

                const manualAmount =
                    card.manualOpenAmount != null && Number(card.manualOpenAmount) > 0
                        ? Number(card.manualOpenAmount)
                        : null;

                let invoiceAmount = 0;
                let isManualOpenValue = false;

                if (officialMonthBill !== null) {
                    invoiceAmount = officialMonthBill;
                } else if (openCycleMonthAmount > 0) {
                    invoiceAmount = openCycleMonthAmount;
                } else if (manualAmount !== null) {
                    invoiceAmount = manualAmount;
                    isManualOpenValue = true;
                }

                bankInvoices.push({
                    cardKey: `${conn.item_id}-${card.accountId}`,
                    itemId: conn.item_id,
                    accountId: card.accountId,
                    bankName: cardBankName,
                    viaAggregator: isAggregator ? conn.connector_name : null,
                    color,
                    invoiceAmount,
                    creditLimit:
                        card.creditLimit != null && card.creditLimit > 0 ? Number(card.creditLimit) : null,
                    availableLimit:
                        card.availableCreditLimit != null ? Number(card.availableCreditLimit) : null,
                    dueDate: card.dueDate || 'Em aberto',
                    closeDate: card.closeDate || null,
                    rawBillsCount: card.rawBillsCount,
                    rawTxCount: card.rawTxCount,
                    isManualOpenValue,
                    cardTransactions: cardTxs,
                });
            }
        } else {
            const displayConnName = normalizeBankDisplayName(conn.connector_name);
            const color = getBankAccentColor(displayConnName, colorIdx);
            colorIdx += 1;

            const connTxs = monthTransactions.filter(
                (t) =>
                    (t.itemId === conn.item_id ||
                        normalizeBankDisplayName(t.bankName) === displayConnName) &&
                    t.kind === 'expense' &&
                    isCreditMethod(t.method)
            );
            const charges = connTxs.reduce((sum, t) => sum + t.amount, 0);

            bankInvoices.push({
                cardKey: conn.item_id,
                itemId: conn.item_id,
                accountId: conn.item_id,
                bankName: displayConnName,
                viaAggregator: null,
                color,
                invoiceAmount: charges,
                creditLimit: null,
                availableLimit: null,
                dueDate: config.invoiceDueDate,
                closeDate: null,
                cardTransactions: connTxs,
            });
        }
    }

    // Card "Quitação": apenas informativo abaixo, NÃO entra na contagem do total consolidado
    const quitacaoTransactions = monthTransactions.filter(
        (t) => t.kind === 'invoice_payment'
    );
    const totalQuitacao = quitacaoTransactions.reduce((sum, t) => sum + t.amount, 0);

    if (quitacaoTransactions.length > 0 || totalQuitacao > 0) {
        bankInvoices.push({
            cardKey: 'quitacao-faturas',
            itemId: 'quitacao-faturas',
            accountId: 'quitacao-faturas',
            bankName: 'Quitação',
            viaAggregator: null,
            color: '#22C55E',
            invoiceAmount: totalQuitacao,
            creditLimit: null,
            availableLimit: null,
            dueDate: config.invoiceDueDate,
            closeDate: null,
            isQuitacaoCard: true,
            cardTransactions: quitacaoTransactions,
        });
    }

    const bankCardsOnly = bankInvoices.filter((b) => !b.isQuitacaoCard);
    const totalCardsGross = bankCardsOnly.reduce((sum, b) => sum + b.invoiceAmount, 0);

    const cardCharges = monthExpenses
        .filter((t) => isCreditMethod(t.method))
        .reduce((acc, t) => acc + t.amount, 0);
    const fallbackInvoice = Math.max(0, config.initialInvoiceAmount + cardCharges);

    const currentInvoice = bankCardsOnly.length > 0 ? totalCardsGross : fallbackInvoice;

    const invoiceShareOfBudget =
        config.monthlyBudget > 0 ? Math.min(100, (currentInvoice / config.monthlyBudget) * 100) : 0;

    const activeBanksCount = Math.max(connections.length, bankCardsOnly.length);

    const categoryTotals: Record<CategoryType, number> = {
        food: 0,
        market: 0,
        bills: 0,
        transport: 0,
        installments: 0,
        other: 0,
    };

    for (const tx of monthExpenses) {
        const cat: CategoryType = CATEGORY_META[tx.category] ? tx.category : 'other';
        categoryTotals[cat] += tx.amount;
    }

    const categoryBreakdown = (Object.keys(CATEGORY_META) as CategoryType[])
        .map((cat) => {
            const amount = categoryTotals[cat];
            const shareOfSpent = totalSpent > 0 ? (amount / totalSpent) * 100 : 0;
            const shareOfBudget = config.monthlyBudget > 0 ? (amount / config.monthlyBudget) * 100 : 0;
            return {
                category: cat,
                ...CATEGORY_META[cat],
                amount,
                shareOfSpent,
                shareOfBudget,
            };
        })
        .sort((a, b) => b.amount - a.amount);

    return {
        monthTransactions,
        monthExpenses,
        totalSpent,
        remainingBudget,
        dailyAllowance,
        progressPercent,
        idealPacePercent,
        isOverPace,
        todayExpenses,
        spentToday,
        sparklineValues,
        currentInvoice,
        totalQuitacao,
        invoiceShareOfBudget,
        bankInvoices,
        bankCardsOnly,
        activeBanksCount,
        categoryBreakdown,
    };
}