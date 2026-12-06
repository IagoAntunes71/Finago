'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, Mail, User, ShieldCheck, ArrowRight } from 'lucide-react';
import { getSupabaseBrowser } from '@/lib/supabase';
import { SPRING_SNAPPY } from './VisualPrimitives';

export function AuthScreen({ onAuthenticated }: { onAuthenticated: () => void }) {
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setErrorMsg(null);
        setLoading(true);

        try {
            const supabase = getSupabaseBrowser();
            const cleanEmail = email.toLowerCase().trim();

            if (mode === 'register') {
                const regRes = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        name: name.trim(),
                        email: cleanEmail,
                        password,
                    }),
                });

                const regData = await regRes.json();
                if (!regRes.ok) {
                    setErrorMsg(regData.error || 'Não foi possível criar sua conta.');
                    setLoading(false);
                    return;
                }
            }

            const { error: signInError } = await supabase.auth.signInWithPassword({
                email: cleanEmail,
                password,
            });

            if (signInError) {
                setErrorMsg(
                    signInError.message.toLowerCase().includes('invalid')
                        ? 'E-mail ou senha incorretos.'
                        : signInError.message
                );
                setLoading(false);
                return;
            }

            onAuthenticated();
        } catch (err) {
            setErrorMsg(err instanceof Error ? err.message : 'Erro ao conectar.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[#0B0E0C] px-5 py-10 text-[#F5F7F5]">
            <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SPRING_SNAPPY}
                className="rounded-[28px] border border-white/[0.09] bg-[#131815] p-6 shadow-[0_24px_70px_rgba(0,0,0,0.75)]"
            >
                <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/25 bg-[#22C55E]/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#22C55E]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
            FINAGO
          </span>

                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#9CA8A0]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#22C55E]" />
            Acesso privado
          </span>
                </div>

                <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#F5F7F5]">
                    {mode === 'login' ? 'Entrar na sua conta' : 'Criar seu perfil'}
                </h1>
                <p className="mt-1 text-xs leading-relaxed text-[#9CA8A0]">
                    {mode === 'login'
                        ? 'Seus gastos, faturas e conexões bancárias ficam protegidos no seu perfil.'
                        : 'Defina seu e-mail e sua senha agora. Cada usuário vê apenas os próprios dados.'}
                </p>

                {/* Seletor Entrar / Criar conta */}
                <div className="mt-5 grid grid-cols-2 rounded-2xl border border-white/[0.08] bg-[#0F1411] p-1">
                    <button
                        type="button"
                        onClick={() => {
                            setMode('login');
                            setErrorMsg(null);
                        }}
                        className={`rounded-xl py-2 text-xs font-bold transition ${
                            mode === 'login'
                                ? 'bg-[#22C55E] text-[#0B0E0C]'
                                : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                        }`}
                    >
                        Entrar
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setMode('register');
                            setErrorMsg(null);
                        }}
                        className={`rounded-xl py-2 text-xs font-bold transition ${
                            mode === 'register'
                                ? 'bg-[#22C55E] text-[#0B0E0C]'
                                : 'text-[#9CA8A0] hover:text-[#F5F7F5]'
                        }`}
                    >
                        Criar conta
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
                    {mode === 'register' && (
                        <div>
                            <label className="block text-[11px] font-semibold text-[#9CA8A0]">Seu nome</label>
                            <div className="relative mt-1">
                                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7771]" />
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="Ex: Iago"
                                    className="w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] py-3 pl-10 pr-3.5 text-sm font-medium text-[#F5F7F5] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label className="block text-[11px] font-semibold text-[#9CA8A0]">E-mail</label>
                        <div className="relative mt-1">
                            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7771]" />
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="seuemail@exemplo.com"
                                className="w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] py-3 pl-10 pr-3.5 text-sm font-medium text-[#F5F7F5] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                            {mode === 'register' ? 'Defina sua senha' : 'Senha'}
                        </label>
                        <div className="relative mt-1">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7771]" />
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Mínimo 6 caracteres"
                                className="w-full rounded-2xl border border-white/[0.09] bg-[#1A211D] py-3 pl-10 pr-3.5 text-sm font-medium text-[#F5F7F5] placeholder-[#6E7771] outline-none focus:border-[#22C55E]"
                            />
                        </div>
                    </div>

                    {errorMsg && (
                        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
                            {errorMsg}
                        </div>
                    )}

                    <motion.button
                        whileTap={{ scale: 0.97 }}
                        type="submit"
                        disabled={loading}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#22C55E] py-3.5 text-sm font-bold text-[#0B0E0C] shadow-[0_8px_24px_-6px_rgba(34,197,94,0.45)] transition hover:bg-[#16A34A] disabled:opacity-60"
                    >
                        {loading
                            ? 'Autenticando...'
                            : mode === 'login'
                                ? 'Entrar no Finago'
                                : 'Criar conta e entrar'}
                        <ArrowRight className="h-4 w-4" strokeWidth={2.2} />
                    </motion.button>
                </form>
            </motion.div>
        </div>
    );
}