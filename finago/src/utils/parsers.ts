import { Transaction } from '@/types/finance';

export function formatBRL(value: number, showDecimals = true): string {
    return value.toLocaleString('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        minimumFractionDigits: showDecimals ? 2 : 0,
        maximumFractionDigits: showDecimals ? 2 : 0,
    });
}

// Importador de CSV (data,descricao,valor) ou OFX para o Finago
export function parseBankStatement(content: string, fileName: string): Transaction[] {
    const results: Transaction[] = [];
    const today = new Date().toISOString().split('T')[0];

    if (fileName.toLowerCase().endsWith('.ofx')) {
        const blocks = content.split('<STMTTRN>');
        blocks.slice(1).forEach((block, index) => {
            const amountMatch = block.match(/<TRNAMT>([-0-9.,]+)/);
            const memoMatch = block.match(/<MEMO>([^\r\n<]+)/);
            const dateMatch = block.match(/<DTPOSTED>(\d{8})/);

            if (amountMatch && memoMatch) {
                const rawAmount = parseFloat(amountMatch[1].replace(',', '.'));
                if (rawAmount < 0) {
                    const title = memoMatch[1].trim();
                    const isInvoice = /pag(amento)?\s*fatura/i.test(title);
                    const isTransfer = /transf(erencia|erência)?\s*(mesma|propria|própria)/i.test(title);

                    const rawDate = dateMatch ? dateMatch[1] : '';
                    const formattedDate =
                        rawDate.length === 8
                            ? `${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`
                            : today;

                    results.push({
                        id: `finago-ofx-${Date.now()}-${index}`,
                        title,
                        amount: Math.abs(rawAmount),
                        method: 'Débito',
                        kind: isInvoice ? 'invoice_payment' : isTransfer ? 'transfer' : 'expense',
                        category: 'other',
                        date: formattedDate,
                        time: '12:00',
                    });
                }
            }
        });
        return results;
    }

    const lines = content.split(/\r?\n/).filter(Boolean);
    lines.forEach((line, idx) => {
        if (idx === 0 && /data|descri/i.test(line)) return;
        const sep = line.includes(';') ? ';' : ',';
        const cols = line.split(sep).map((c) => c.replace(/^"|"$/g, '').trim());
        if (cols.length >= 3) {
            const title = cols[1];
            const num = parseFloat(cols[2].replace(/\./g, '').replace(',', '.'));
            if (!isNaN(num) && num !== 0) {
                const amount = Math.abs(num);
                const isInvoice = /pag(amento)?\s*fatura/i.test(title);
                const isTransfer = /transf(erencia|erência)?\s*(mesma|propria|própria)/i.test(title);

                results.push({
                    id: `finago-csv-${Date.now()}-${idx}`,
                    title,
                    amount,
                    method: 'Cartão',
                    kind: isInvoice ? 'invoice_payment' : isTransfer ? 'transfer' : 'expense',
                    category: 'other',
                    date: today,
                    time: '12:00',
                });
            }
        }
    });

    return results;
}