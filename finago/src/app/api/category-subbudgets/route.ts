import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/serverAuth';
import { CategorySubbudget, CategoryType } from '@/types/finance';

const VALID_CATEGORIES: CategoryType[] = [
  'food',
  'transport',
  'market',
  'bills',
  'installments',
  'other',
];

function isValidCompetencia(val: unknown): val is string {
  return typeof val === 'string' && /^\d{4}-\d{2}$/.test(val.trim());
}

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const { searchParams } = new URL(req.url);
  const competencia = searchParams.get('competencia');

  let query = db
      .from('finago_category_subbudgets')
      .select('*')
      .eq('user_id', user.id);

  if (competencia && isValidCompetencia(competencia)) {
    query = query.eq('competencia', competencia.trim());
  }

  const { data, error } = await query.order('category', { ascending: true });

  if (error) {
    return NextResponse.json({ subbudgets: [] });
  }

  const subbudgets: CategorySubbudget[] = (data || []).map((row) => ({
    id: row.id,
    competencia: row.competencia,
    category: row.category as CategoryType,
    limitAmount: Number(row.limit_amount),
    updatedAt: row.updated_at,
  }));

  return NextResponse.json({ subbudgets });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const body = await req.json();

  const competencia = String(body?.competencia || '').trim();
  const category = String(body?.category || '').trim() as CategoryType;
  const limitAmount = Number(body?.limitAmount);

  if (!isValidCompetencia(competencia)) {
    return NextResponse.json({ error: 'Competência inválida (use YYYY-MM).' }, { status: 400 });
  }
  if (!VALID_CATEGORIES.includes(category)) {
    return NextResponse.json({ error: 'Categoria inválida.' }, { status: 400 });
  }
  if (!Number.isFinite(limitAmount) || limitAmount <= 0 || limitAmount > 100000000) {
    return NextResponse.json({ error: 'Informe um valor de subteto maior que zero.' }, { status: 400 });
  }

  const roundedLimit = Number(limitAmount.toFixed(2));

  const { error } = await db
      .from('finago_category_subbudgets')
      .upsert(
          {
            user_id: user.id,
            competencia,
            category,
            limit_amount: roundedLimit,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,competencia,category' }
      );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: rows } = await db
      .from('finago_category_subbudgets')
      .select('*')
      .eq('user_id', user.id);

  const subbudgets: CategorySubbudget[] = (rows || []).map((row) => ({
    id: row.id,
    competencia: row.competencia,
    category: row.category as CategoryType,
    limitAmount: Number(row.limit_amount),
    updatedAt: row.updated_at,
  }));

  return NextResponse.json({ ok: true, subbudgets });
}

export async function DELETE(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });
  }

  const { user, db } = auth;
  const { searchParams } = new URL(req.url);
  const competencia = String(searchParams.get('competencia') || '').trim();
  const category = String(searchParams.get('category') || '').trim();

  if (!isValidCompetencia(competencia) || !VALID_CATEGORIES.includes(category as CategoryType)) {
    return NextResponse.json({ error: 'Competência e categoria são obrigatórias.' }, { status: 400 });
  }

  const { error } = await db
      .from('finago_category_subbudgets')
      .delete()
      .eq('user_id', user.id)
      .eq('competencia', competencia)
      .eq('category', category);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const { data: rows } = await db
      .from('finago_category_subbudgets')
      .select('*')
      .eq('user_id', user.id);

  const subbudgets: CategorySubbudget[] = (rows || []).map((row) => ({
    id: row.id,
    competencia: row.competencia,
    category: row.category as CategoryType,
    limitAmount: Number(row.limit_amount),
    updatedAt: row.updated_at,
  }));

  return NextResponse.json({ ok: true, subbudgets });
}
