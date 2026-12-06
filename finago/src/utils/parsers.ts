import { CategoryType, PaymentMethod, Transaction } from '@/types/finance';
import { getCurrentTimeBR, getTodayISO, hasInstallmentPattern } from '@/utils/financeHelpers';

export function formatBRL(value: number, showDecimals = true): string {
    return value.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: showDecimals ? 2 : 0,
        maximumFractionDigits: showDecimals ? 2 : 0,
    });
}

function guessCategoryFromDescription(title: string): CategoryType {
    if (hasInstallmentPattern(title)) return 'installments';

    const norm = title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '');

    if (/(ifood|rappi|restaurante|lanchonete|burger|pizza|cafe|acai|padaria)/.test(norm)) {
        return 'food';
    }
    if (/(uber|99|posto|gasolina|combustivel|estacionamento|pedagio)/.test(norm)) {
        return 'transport';
    }
    if (/(mercado|supermercado|atacadao|assai|carrefour|farmacia|drogaria)/.test(norm)) {
        return 'market';
    }
    if (/(energia|agua|internet|vivo|claro|tim|netflix|spotify|boleto|aluguel)/.test(norm)) {
        return 'bills';
    }
    return 'other';
}

export function parseBankStatement(content: string, fileName: string): Transaction[] {
    const results: Transaction[] = [];
    const lower = fileName.toLowerCase();

    if (lower.endsWith('.ofx') || content.includes('<STMTTRN>')) {
        const blocks = content.split('<STMTTRN>').slice(1);
        blocks.forEach((block, index) => {
            const amountMatch = block.match(/<TRNAMT>([-0-9.,]+)/);
            const dateMatch = block.match(/<DTPOSTED>(\d{8})/);
            const memoMatch = block.match(/<MEMO>([^\r\n<]+)/) || block.match(/<NAME>([^\r\n<]+)/);

            if (amountMatch) {
                const rawAmount = parseFloat(amountMatch[1].replace(',', '.'));
                if (rawAmount < 0) {
                    const title = memoMatch ? memoMatch[1].trim() : 'Lançamento OFX';
                    const rawDate = dateMatch ? dateMatch[1] : '';
                    const formattedDate =
                        rawDate.length === 8
                            ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
                            : getTodayISO();

                    const method: PaymentMethod = title.toLowerCase().includes('pix')
                        ? 'Pix'
                        : title.toLowerCase().includes('debito') || title.toLowerCase().includes('débito')
                            ? 'Débito'
                            : 'Crédito';

                    results.push({
                        id: `ofx-${Date.now()}-${index}`,
                        title,
                        amount: Math.abs(rawAmount),
                        method,
                        kind: 'expense',
                        category: guessCategoryFromDescription(title),
                        date: formattedDate,
                        time: getCurrentTimeBR(),
                    });
                }
            }
        });
        return results;
    }

    const lines = content
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);

    lines.forEach((line, index) => {
        if (index === 0 && /data|date|valor|amount|descri/i.test(line)) return;
        const sep = line.includes(';') ? ';' : ',';
        const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols.length < 2) return;

        let dateStr = getTodayISO();
        let title = 'Compra importada';
        let amount = 0;

        for (const col of cols) {
            if (/^\d{2}\/\d{2}\/\d{4}$/.test(col)) {
                const [d, m, y] = col.split('/');
                dateStr = `${y}-${m}-${d}`;
            } else if (/^\d{4}-\d{2}-\d{2}$/.test(col)) {
                dateStr = col;
            } else if (/^-?R?\$?\s*\d+[.,]\d{2}$/.test(col)) {
                const cleaned = col.replace(/[R$\s]/g, '').replace(/\./g, '').replace(',', '.');
                amount = Math.abs(parseFloat(cleaned));
            } else if (col.length > 2) {
                title = col;
            }
        }

        if (amount > 0) {
            const lowerTitle = title.toLowerCase();
            const method: PaymentMethod = lowerTitle.includes('pix')
                ? 'Pix'
                : lowerTitle.includes('debito') || lowerTitle.includes('débito')
                    ? 'Débito'
                    : 'Crédito';

            results.push({
                id: `csv-${Date.now()}-${index}`,
                title,
                amount,
                method,
                kind: 'expense',
                category: guessCategoryFromDescription(title),
                date: dateStr,
                time: getCurrentTimeBR(),
            });
        }
    });

    return results;
}