import {
    BankConnection,
    BudgetConfig,
    CategoryType,
    PaymentMethod,
    RecurringSubscription,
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
    invoiceUnavailable?: boolean;
    invoiceEstimated?: boolean;
    creditLimit: number | null;
    availableLimit: number | null;
    dueDate: string;
    closeDate: string | null;
    rawBillsCount?: number;
    rawTxCount?: number;
    isManualOpenValue?: boolean;
    isClosedBillPaid?: boolean;
    paidAmount?: number;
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

export function normalizeForMatch(text?: string | null): string {
    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

export function extractRuleKeyword(title?: string | null): string {
    let cleaned = normalizeForMatch(title);
    if (!cleaned) return '';

    cleaned = cleaned
        .replace(
            /^(compra\s+no\s+(debito|credito)\s*\|\s*|pix\s+(enviado|recebido)\s+(para|de)\s+|pagamento\s+(de\s+)?|pag\*\s*|pg\s*\*\s*|zp\s*\*\s*|mp\s*\*\s*|mercpago\s*\*\s*|ifd\s*\*\s*|dl\s*\*\s*|ebn\s*\*\s*)/i,
            ''
        )
        .replace(/(?<![\d/])\d{1,2}\/\d{1,2}(?![\d/])/g, ' ')
        .replace(/\b[a-z]{0,3}\d{4,}\b/g, ' ')
        .replace(/[^a-z0-9\s.*-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const words = cleaned.split(' ').filter((w) => w.length >= 2);
    if (words.length === 0) return normalizeForMatch(title).slice(0, 24);
    return words.slice(0, 2).join(' ');
}

export function matchUserCategoryRule(
    title: string,
    rules: Array<{ keyword: string; category: CategoryType }>
): CategoryType | null {
    if (!rules || rules.length === 0) return null;
    const normTitle = normalizeForMatch(title);
    if (!normTitle) return null;

    const sorted = [...rules].sort(
        (a, b) => normalizeForMatch(b.keyword).length - normalizeForMatch(a.keyword).length
    );

    for (const rule of sorted) {
        const kw = normalizeForMatch(rule.keyword);
        if (kw.length >= 2 && normTitle.includes(kw)) {
            return rule.category;
        }
    }
    return null;
}

export function normalizePaymentMethod(raw?: string | null): PaymentMethod {
    const norm = normalizeForMatch(raw);
    if (norm === 'cartao' || norm === 'credito') return 'Crédito';
    if (norm === 'pix') return 'Pix';
    if (norm === 'debito') return 'Débito';
    if (norm === 'dinheiro') return 'Dinheiro';
    return 'Crédito';
}

export function hasInstallmentPattern(text?: string | null): boolean {
    const clean = String(text || '').trim();
    if (!clean) return false;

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
    const norm = normalizeForMatch(clean);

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
    return normalizePaymentMethod(method) === 'Crédito';
}

const KNOWN_SUBSCRIPTION_KEYWORDS = [
    'netflix',
    'spotify',
    'youtube',
    'amazon prime',
    'prime video',
    'disney',
    'hbo',
    'max ',
    'globoplay',
    'apple.com/bill',
    'icloud',
    'google one',
    'chatgpt',
    'openai',
    'smart fit',
    'bluefit',
    'totalpass',
    'wellhub',
    'gympass',
    'academia',
    'internet',
    'vivo',
    'claro',
    'tim ',
    'aluguel',
    'condominio',
    'plano de saude',
    'unimed',
    'seguro',
    'meli+',
    'meli mais',
];

export function detectRecurringSubscriptions(
    allTransactions: Transaction[],
    currentMonthPrefix: string
): RecurringSubscription[] {
    const expenses = allTransactions.filter(
        (t) =>
            t.kind === 'expense' &&
            t.category !== 'installments' &&
            !hasInstallmentPattern(t.title)
    );

    const groups = new Map<string, Transaction[]>();

    for (const tx of expenses) {
        const key = extractRuleKeyword(tx.title);
        if (!key || key.length < 3) continue;
        const list = groups.get(key) || [];
        list.push(tx);
        groups.set(key, list);
    }

    const detected: RecurringSubscription[] = [];

    for (const [key, txs] of groups.entries()) {
        const sorted = [...txs].sort((a, b) => b.date.localeCompare(a.date));
        const latest = sorted[0];
        const distinctMonths = new Set(sorted.map((t) => t.date.slice(0, 7)));

        const amounts = sorted.map((t) => Number(t.amount));
        const avgAmount = amounts.reduce((s, v) => s + v, 0) / amounts.length;
        const maxDeviation = Math.max(...amounts.map((v) => Math.abs(v - avgAmount)));

        const isConsistentAmount = maxDeviation <= Math.max(15, avgAmount * 0.25);

        const isKnownService = KNOWN_SUBSCRIPTION_KEYWORDS.some((kw) =>
            normalizeForMatch(latest.title).includes(kw)
        );

        const chargedThisMonth = currentMonthPrefix
            ? sorted.some((t) => t.date.startsWith(currentMonthPrefix))
            : true;

        const isConfirmedMultiMonth = distinctMonths.size >= 2 && isConsistentAmount;

        if (
            isConfirmedMultiMonth ||
            (chargedThisMonth && (isKnownService || latest.category === 'bills'))
        ) {
            const currentMonthTx = currentMonthPrefix
                ? sorted.find((t) => t.date.startsWith(currentMonthPrefix))
                : undefined;

            detected.push({
                key,
                title: latest.title,
                estimatedAmount: Number((currentMonthTx ? currentMonthTx.amount : avgAmount).toFixed(2)),
                category: latest.category,
                method: normalizePaymentMethod(latest.method),
                monthsCount: distinctMonths.size,
                lastDate: latest.date,
                chargedThisMonth,
                isConfirmedMultiMonth,
                latestTx: currentMonthTx || latest,
            });
        }
    }

    return detected.sort((a, b) => {
        if (a.isConfirmedMultiMonth !== b.isConfirmedMultiMonth) {
            return a.isConfirmedMultiMonth ? -1 : 1;
        }
        return b.estimatedAmount - a.estimatedAmount;
    });
}

function parseShortCloseDateToISO(
    closeDate: string | null | undefined,
    todayISO: string
): string | null {
    if (!closeDate || !todayISO) return null;
    const parts = closeDate.split('/');
    if (parts.length !== 2) return null;
    const day = Number(parts[0]);
    const month = Number(parts[1]);
    if (!day || !month) return null;

    const [curYearStr, curMonthStr] = todayISO.split('-');
    let year = Number(curYearStr);
    if (Number(curMonthStr) === 1 && month === 12) {
        year -= 1;
    }
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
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

    const quitacaoTransactions = monthTransactions.filter(
        (t) => t.kind === 'invoice_payment'
    );
    const totalQuitacao = quitacaoTransactions.reduce((sum, t) => sum + t.amount, 0);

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

                const allCardTxs = txPool.filter((t) => {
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

                const cardQuitacoes = quitacaoTransactions.filter((t) => {
                    const txBank = normalizeBankDisplayName(t.bankName);
                    if (txBank && txBank.toLowerCase() === cardBankName.toLowerCase()) {
                        return true;
                    }
                    if (cards.length === 1 && t.itemId === conn.item_id) {
                        return true;
                    }
                    return normalizeForMatch(t.title).includes(normalizeForMatch(cardBankName));
                });
                const paidForThisCard = Number(
                    cardQuitacoes.reduce((sum, t) => sum + t.amount, 0).toFixed(2)
                );

                const computedCycleCharges = allCardTxs.reduce((sum, t) => sum + t.amount, 0);

                const officialMonthBill =
                    card.openBillAmount != null
                        ? Number(card.openBillAmount)
                        : null;

                const nextOfficialBill =
                    card.nextOpenBillAmount != null
                        ? Number(card.nextOpenBillAmount)
                        : null;

                const nextCycleCharges = Math.max(0, Number(card.nextCycleAmount ?? 0));

                const openCycleMonthAmount = Math.max(0, card.openCycleAmount ?? computedCycleCharges);

                const manualAmount =
                    card.manualOpenAmount != null && Number(card.manualOpenAmount) > 0
                        ? Number(card.manualOpenAmount)
                        : null;

                let invoiceAmount = 0;
                let isManualOpenValue = false;
                let isClosedBillPaid = false;
                let resolvedDueDate = card.dueDate || 'Em aberto';
                let displayedCardTxs = allCardTxs;

                if (officialMonthBill !== null) {
                    const remainingClosedBill = Math.max(
                        0,
                        Number((officialMonthBill - paidForThisCard).toFixed(2))
                    );

                    if (paidForThisCard > 0 && remainingClosedBill === 0) {
                        // Fatura fechada quitada: vira automaticamente para a nova fatura em aberto
                        isClosedBillPaid = true;
                        resolvedDueDate = card.nextDueDate || 'Em aberto';

                        const closeISO = parseShortCloseDateToISO(card.closeDate, dateInfo.todayISO);
                        if (closeISO) {
                            displayedCardTxs = allCardTxs.filter((t) => t.date >= closeISO);
                        }

                        if (nextOfficialBill !== null) {
                            invoiceAmount = nextOfficialBill;
                        } else if (nextCycleCharges > 0) {
                            invoiceAmount = nextCycleCharges;
                        } else if (manualAmount !== null) {
                            invoiceAmount = manualAmount;
                            isManualOpenValue = true;
                        } else {
                            invoiceAmount = 0;
                        }
                    } else {
                        invoiceAmount = remainingClosedBill;
                    }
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
                    invoiceUnavailable: card.invoiceUnavailable && !isManualOpenValue,
                    invoiceEstimated: !isManualOpenValue && (isClosedBillPaid ? nextOfficialBill === null : card.invoiceEstimated),
                    creditLimit:
                        card.creditLimit != null && card.creditLimit > 0 ? Number(card.creditLimit) : null,
                    availableLimit:
                        card.availableCreditLimit != null ? Number(card.availableCreditLimit) : null,
                    dueDate: resolvedDueDate,
                    closeDate: card.closeDate || null,
                    rawBillsCount: card.rawBillsCount,
                    rawTxCount: card.rawTxCount,
                    isManualOpenValue,
                    isClosedBillPaid,
                    paidAmount: paidForThisCard,
                    cardTransactions: displayedCardTxs,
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
            const connQuitacoes = quitacaoTransactions.filter(
                (t) =>
                    t.itemId === conn.item_id ||
                    normalizeBankDisplayName(t.bankName) === displayConnName ||
                    normalizeForMatch(t.title).includes(normalizeForMatch(displayConnName))
            );
            const charges = connTxs.reduce((sum, t) => sum + t.amount, 0);
            const paidForConn = connQuitacoes.reduce((sum, t) => sum + t.amount, 0);

            bankInvoices.push({
                cardKey: conn.item_id,
                itemId: conn.item_id,
                accountId: conn.item_id,
                bankName: displayConnName,
                viaAggregator: null,
                color,
                invoiceAmount: Math.max(0, Number((charges - paidForConn).toFixed(2))),
                creditLimit: null,
                availableLimit: null,
                dueDate: config.invoiceDueDate,
                closeDate: null,
                paidAmount: paidForConn,
                cardTransactions: connTxs,
            });
        }
    }

    // Card "Quitação": apenas informativo abaixo, NÃO entra na contagem do total consolidado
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
    const fallbackInvoice = Math.max(0, config.initialInvoiceAmount + cardCharges - totalQuitacao);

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

    const recurringSubscriptions = detectRecurringSubscriptions(
        transactions,
        dateInfo.monthPrefix
    );
    const totalFixedMonthly = recurringSubscriptions.reduce(
        (sum, item) => sum + item.estimatedAmount,
        0
    );
    const fixedShareOfBudget =
        config.monthlyBudget > 0
            ? Math.min(100, (totalFixedMonthly / config.monthlyBudget) * 100)
            : 0;
    const freeAfterFixed = Math.max(0, config.monthlyBudget - totalFixedMonthly);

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
        recurringSubscriptions,
        totalFixedMonthly,
        fixedShareOfBudget,
        freeAfterFixed,
    };
}