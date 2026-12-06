'use client';

import React, { useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    User,
    Landmark,
    Wallet,
    Upload,
    SlidersHorizontal,
    RefreshCw,
    ChevronRight,
    Settings2,
    Trash2,
    Camera,
    LogOut,
    Repeat,
    Copy,
    Zap,
} from 'lucide-react';
import { BankConnection, BudgetConfig, CategoryRule } from '@/types/finance';
import { formatBRL } from '@/utils/parsers';
import {
    CATEGORY_META,
    getBankAccentColor,
    normalizeBankDisplayName,
} from '@/utils/financeHelpers';
import { SPRING_GENTLE, SPRING_SNAPPY } from './VisualPrimitives';

function compressImageToDataUrl(file: File, maxSize = 256): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = maxSize;
                canvas.height = maxSize;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(String(reader.result));
                    return;
                }
                const minSide = Math.min(img.width, img.height);
                const sx = (img.width - minSide) / 2;
                const sy = (img.height - minSide) / 2;
                ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
                resolve(canvas.toDataURL('image/jpeg', 0.85));
            };
            img.onerror = () => reject(new Error('Falha ao carregar imagem'));
            img.src = String(reader.result);
        };
        reader.onerror = () => reject(new Error('Falha ao ler arquivo'));
        reader.readAsDataURL(file);
    });
}

export function ProfileTab({
                               userEmail,
                               config,
                               setConfig,
                               connections,
                               categoryRules,
                               activeBanksCount,
                               profileSection,
                               setProfileSection,
                               savingConfig,
                               syncingBanks,
                               onSaveConfig,
                               onUpdateAvatar,
                               onOpenPluggyConnect,
                               onSyncAllBanks,
                               onRemoveConnection,
                               onDeleteCategoryRule,
                               onCopyWebhookUrl,
                               onFileImport,
                               onSyncCloud,
                               onSignOut,
                           }: {
    userEmail: string;
    config: BudgetConfig;
    setConfig: React.Dispatch<React.SetStateAction<BudgetConfig>>;
    connections: BankConnection[];
    categoryRules: CategoryRule[];
    activeBanksCount: number;
    profileSection: 'menu' | 'banks' | 'rules' | 'limits' | 'account';
    setProfileSection: (sec: 'menu' | 'banks' | 'rules' | 'limits' | 'account') => void;
    savingConfig: boolean;
    syncingBanks: boolean;
    onSaveConfig: (e: React.FormEvent) => void;
    onUpdateAvatar: (avatarUrl: string | undefined) => void;
    onOpenPluggyConnect: (existingItemId?: string) => void;
    onSyncAllBanks: (specificItem?: { itemId: string; connectorName?: string }) => void;
    onRemoveConnection: (itemId: string, name: string) => void;
    onDeleteCategoryRule: (id: string, keyword: string) => void;
    onCopyWebhookUrl: () => void;
    onFileImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
    onSyncCloud: () => void;
    onSignOut: () => void;
}) {
    const importInputRef = useRef<HTMLInputElement | null>(null);
    const avatarInputRef = useRef<HTMLInputElement | null>(null);

    async function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await compressImageToDataUrl(file, 256);
            onUpdateAvatar(compressed);
        } catch {
            // Ignora arquivo inválido
        }
        e.target.value = '';
    }

    return (
        <motion.div
            key="tab-perfil"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_GENTLE}
            className="space-y-4"
        >
            <div className="overflow-hidden rounded-[30px] border border-white/[0.08] bg-[#131815] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
                {/* CABEÇALHO COM AVATAR SELECIONÁVEL E ONDAS CURVAS */}
                <div className="relative bg-gradient-to-b from-[#19221C] to-[#131815] pt-5">
                    <div className="flex items-center justify-between px-5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/25 bg-[#22C55E]/10 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#22C55E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
              FINAGO
            </span>

                        <motion.button
                            whileTap={{ scale: 0.92 }}
                            onClick={() => onSyncAllBanks()}
                            disabled={syncingBanks}
                            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-[#131815]/90 text-[#9CA8A0] transition hover:border-[#22C55E]/40 hover:text-[#22C55E]"
                            aria-label="Sincronizar bancos"
                        >
                            <RefreshCw
                                className={`h-4 w-4 ${syncingBanks ? 'animate-spin text-[#22C55E]' : ''}`}
                            />
                        </motion.button>
                    </div>

                    <div className="mt-4 flex flex-col items-center px-5 text-center">
                        <div className="relative">
                            <button
                                type="button"
                                onClick={() => avatarInputRef.current?.click()}
                                className="group relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#22C55E]/45 bg-gradient-to-br from-[#233328] via-[#17211B] to-[#0E1310] text-3xl font-bold text-[#F5F7F5] shadow-[0_12px_32px_rgba(34,197,94,0.2)] transition hover:border-[#22C55E]"
                                aria-label="Selecionar foto de perfil"
                            >
                                {config.avatarUrl ? (
                                    <img
                                        src={config.avatarUrl}
                                        alt={config.userName}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    config.userName.charAt(0).toUpperCase()
                                )}
                            </button>

                            <motion.button
                                whileTap={{ scale: 0.9 }}
                                type="button"
                                onClick={() => avatarInputRef.current?.click()}
                                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#1E2621] text-[#F5F7F5] shadow-lg transition hover:border-[#22C55E] hover:text-[#22C55E]"
                                aria-label="Alterar foto de perfil"
                            >
                                <Camera className="h-3.5 w-3.5" strokeWidth={2} />
                            </motion.button>

                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarChange}
                                className="hidden"
                            />
                        </div>

                        <h2 className="mt-3.5 text-xl font-bold tracking-tight text-[#F5F7F5]">
                            {config.userName}
                        </h2>
                        <p className="mt-0.5 font-mono text-[11px] text-[#9CA8A0]">
                            {userEmail}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#6E7771]">
                            Teto {formatBRL(config.monthlyBudget, false)} · {activeBanksCount}{' '}
                            {activeBanksCount === 1 ? 'banco ativo' : 'bancos ativos'}
                        </p>
                    </div>

                    {/* Ondas Curvas Duplas */}
                    <div className="relative mt-4 h-16 w-full overflow-hidden">
                        <svg viewBox="0 0 400 72" preserveAspectRatio="none" className="h-full w-full">
                            <defs>
                                <linearGradient id="finagoWave1" x1="0" y1="0" x2="1" y2="0">
                                    <stop offset="0%" stopColor="#16A34A" stopOpacity="0.85" />
                                    <stop offset="50%" stopColor="#22C55E" stopOpacity="0.95" />
                                    <stop offset="100%" stopColor="#10B981" stopOpacity="0.8" />
                                </linearGradient>
                                <linearGradient id="finagoWave2" x1="1" y1="0" x2="0" y2="0">
                                    <stop offset="0%" stopColor="#22C55E" stopOpacity="0.55" />
                                    <stop offset="100%" stopColor="#059669" stopOpacity="0.45" />
                                </linearGradient>
                            </defs>
                            <path
                                d="M0,12 C125,68 275,58 400,6 L400,72 L0,72 Z"
                                fill="url(#finagoWave2)"
                            />
                            <path
                                d="M0,4 C110,64 290,64 400,14 L400,72 L0,72 Z"
                                fill="url(#finagoWave1)"
                            />
                            <path
                                d="M0,46 C135,66 265,36 400,52 L400,72 L0,72 Z"
                                fill="#131815"
                            />
                        </svg>
                    </div>
                </div>

                {/* LISTA DE MENU VERTICAL */}
                <div className="divide-y divide-white/[0.05] px-2 pb-2">
                    {/* 1. Meu Perfil & Foto */}
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'account' ? 'menu' : 'account')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'account'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                            <div className="flex items-center gap-3.5">
                                <User className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                                <span className="text-sm font-medium">Meu Perfil</span>
                            </div>
                            <ChevronRight
                                className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                    profileSection === 'account' ? 'rotate-90 text-[#22C55E]' : ''
                                }`}
                            />
                        </button>

                        <AnimatePresence>
                            {profileSection === 'account' && (
                                <motion.form
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={SPRING_SNAPPY}
                                    onSubmit={onSaveConfig}
                                    className="overflow-hidden px-4 pb-4 pt-2"
                                >
                                    <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <button
                                                type="button"
                                                onClick={() => avatarInputRef.current?.click()}
                                                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#131815] px-3 py-2 text-xs font-semibold text-[#F5F7F5] transition hover:border-[#22C55E]/40 hover:text-[#22C55E]"
                                            >
                                                <Camera className="h-3.5 w-3.5 text-[#22C55E]" />
                                                {config.avatarUrl ? 'Trocar foto' : 'Escolher foto'}
                                            </button>

                                            {config.avatarUrl && (
                                                <button
                                                    type="button"
                                                    onClick={() => onUpdateAvatar(undefined)}
                                                    className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-2.5 py-2 text-[11px] font-semibold text-rose-400 hover:bg-rose-500/20"
                                                >
                                                    Remover foto
                                                </button>
                                            )}
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                                Seu nome
                                            </label>
                                            <input
                                                type="text"
                                                value={config.userName}
                                                onChange={(e) => setConfig({ ...config, userName: e.target.value })}
                                                placeholder="Como você quer ser chamado"
                                                className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2.5 text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                            />
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={savingConfig}
                                            className="w-full rounded-xl bg-[#22C55E] py-2.5 text-xs font-bold text-[#0B0E0C] transition hover:bg-[#16A34A] disabled:opacity-60"
                                        >
                                            {savingConfig ? 'Salvando...' : 'Salvar perfil'}
                                        </button>
                                    </div>
                                </motion.form>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* 2. Bancos Conectados & Webhook */}
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'banks' ? 'menu' : 'banks')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'banks'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                            <div className="flex items-center gap-3.5">
                                <Landmark className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                                <span className="text-sm font-medium">Bancos Conectados</span>
                            </div>

                            <div className="flex items-center gap-2">
                <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#22C55E] px-1.5 font-mono text-[11px] font-bold text-[#0B0E0C]">
                  {connections.length}
                </span>
                                <ChevronRight
                                    className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                        profileSection === 'banks' ? 'rotate-90 text-[#22C55E]' : ''
                                    }`}
                                />
                            </div>
                        </button>

                        <AnimatePresence>
                            {profileSection === 'banks' && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={SPRING_SNAPPY}
                                    className="overflow-hidden px-4 pb-4 pt-2"
                                >
                                    <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                        <div className="flex items-center justify-between">
                                            <p className="text-[11px] leading-relaxed text-[#9CA8A0]">
                                                Sincronização automática ativa via Webhook Pluggy.
                                            </p>

                                            {connections.length > 0 && (
                                                <button
                                                    type="button"
                                                    onClick={() => onSyncAllBanks()}
                                                    disabled={syncingBanks}
                                                    className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1 text-[10.5px] font-semibold text-[#22C55E] disabled:opacity-60"
                                                >
                                                    <RefreshCw
                                                        className={`h-3 w-3 ${syncingBanks ? 'animate-spin' : ''}`}
                                                    />
                                                    Atualizar
                                                </button>
                                            )}
                                        </div>

                                        {connections.length > 0 && (
                                            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#131815]">
                                                {connections.map((conn, idx) => (
                                                    <div
                                                        key={conn.item_id}
                                                        className="flex items-center justify-between px-3 py-2.5"
                                                    >
                                                        <div className="flex min-w-0 items-center gap-2.5 pr-2">
                              <span
                                  className="h-2 w-2 shrink-0 rounded-full"
                                  style={{
                                      backgroundColor: getBankAccentColor(conn.connector_name, idx),
                                  }}
                              />
                                                            <div className="min-w-0">
                                                                <p className="truncate text-xs font-bold text-[#F5F7F5]">
                                                                    {conn.connector_name}
                                                                </p>
                                                                <p className="truncate text-[10.5px] text-[#9CA8A0]">
                                                                    {Array.isArray(conn.credit_cards) && conn.credit_cards.length > 0
                                                                        ? conn.credit_cards
                                                                            .map((c) => normalizeBankDisplayName(c.name))
                                                                            .join(', ')
                                                                        : conn.status === 'UPDATED'
                                                                            ? 'Conectado'
                                                                            : conn.status}
                                                                </p>
                                                            </div>
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => onOpenPluggyConnect(conn.item_id)}
                                                                disabled={syncingBanks}
                                                                className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10.5px] font-semibold text-[#9CA8A0] transition hover:border-[#22C55E]/40 hover:text-[#22C55E]"
                                                            >
                                                                <Settings2 className="h-3 w-3" />
                                                                Gerenciar
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    onSyncAllBanks({
                                                                        itemId: conn.item_id,
                                                                        connectorName: conn.connector_name,
                                                                    })
                                                                }
                                                                disabled={syncingBanks}
                                                                className="rounded-lg p-1.5 text-[#9CA8A0] hover:bg-white/[0.06] hover:text-[#22C55E]"
                                                                aria-label="Sincronizar banco"
                                                            >
                                                                <RefreshCw
                                                                    className={`h-3.5 w-3.5 ${syncingBanks ? 'animate-spin' : ''}`}
                                                                />
                                                            </button>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    onRemoveConnection(conn.item_id, conn.connector_name)
                                                                }
                                                                className="rounded-lg p-1.5 text-[#6E7771] hover:bg-rose-500/10 hover:text-rose-400"
                                                                aria-label="Remover banco"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => onOpenPluggyConnect()}
                                            disabled={syncingBanks}
                                            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#22C55E]/40 bg-[#22C55E]/10 py-2.5 text-xs font-semibold text-[#22C55E] transition hover:bg-[#22C55E]/15 disabled:opacity-60"
                                        >
                                            <Landmark className="h-3.5 w-3.5" />
                                            {syncingBanks
                                                ? 'Preparando conexão...'
                                                : '+ Conectar banco via Open Finance'}
                                        </button>

                                        <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-[#131815] px-3 py-2">
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] text-[#9CA8A0]">
                        <Zap className="h-3 w-3 text-[#22C55E]" />
                        URL Webhook Pluggy
                      </span>
                                            <button
                                                type="button"
                                                onClick={onCopyWebhookUrl}
                                                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#38BDF8] hover:underline"
                                            >
                                                <Copy className="h-3 w-3" />
                                                Copiar URL
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* 3. Regras de Categoria Aprendidas */}
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'rules' ? 'menu' : 'rules')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'rules'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                            <div className="flex items-center gap-3.5">
                                <Repeat className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                                <span className="text-sm font-medium">Regras de Categoria</span>
                            </div>

                            <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[#9CA8A0]">
                  {categoryRules.length}
                </span>
                                <ChevronRight
                                    className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                        profileSection === 'rules' ? 'rotate-90 text-[#22C55E]' : ''
                                    }`}
                                />
                            </div>
                        </button>

                        <AnimatePresence>
                            {profileSection === 'rules' && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={SPRING_SNAPPY}
                                    className="overflow-hidden px-4 pb-4 pt-2"
                                >
                                    <div className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                        <p className="text-[11px] leading-relaxed text-[#9CA8A0]">
                                            Toque em qualquer gasto e marque &ldquo;Aplicar sempre para descrições
                                            parecidas&rdquo; para criar regras automáticas.
                                        </p>

                                        {categoryRules.length === 0 ? (
                                            <p className="py-2 text-center text-xs text-[#6E7771]">
                                                Nenhuma regra personalizada salva ainda.
                                            </p>
                                        ) : (
                                            <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-[#131815]">
                                                {categoryRules.map((rule) => {
                                                    const meta = CATEGORY_META[rule.category] || CATEGORY_META.other;
                                                    return (
                                                        <div
                                                            key={rule.id}
                                                            className="flex items-center justify-between px-3 py-2"
                                                        >
                                                            <div className="min-w-0 pr-2">
                                                                <p className="truncate font-mono text-xs font-semibold text-[#F5F7F5]">
                                                                    &ldquo;{rule.keyword}&rdquo;
                                                                </p>
                                                                <p className="text-[10.5px] text-[#9CA8A0]">
                                                                    Vai para <strong style={{ color: meta.hex }}>{meta.label}</strong>
                                                                </p>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() => onDeleteCategoryRule(rule.id, rule.keyword)}
                                                                className="rounded-lg p-1.5 text-[#6E7771] hover:bg-rose-500/10 hover:text-rose-400"
                                                                aria-label="Remover regra"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* 4. Limite & Fatura + Opção de Entradas, Saídas e Saldo */}
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                setProfileSection(profileSection === 'limits' ? 'menu' : 'limits')
                            }
                            className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left transition-colors ${
                                profileSection === 'limits'
                                    ? 'bg-[#22C55E]/[0.08] text-[#F5F7F5]'
                                    : 'text-[#D7DDD9] hover:bg-white/[0.03]'
                            }`}
                        >
                            <div className="flex items-center gap-3.5">
                                <Wallet className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                                <span className="text-sm font-medium">Limite & Fatura</span>
                            </div>
                            <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-[#9CA8A0]">
                  {formatBRL(config.monthlyBudget, false)}
                </span>
                                <ChevronRight
                                    className={`h-4 w-4 text-[#6E7771] transition-transform ${
                                        profileSection === 'limits' ? 'rotate-90 text-[#22C55E]' : ''
                                    }`}
                                />
                            </div>
                        </button>

                        <AnimatePresence>
                            {profileSection === 'limits' && (
                                <motion.form
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    exit={{ height: 0, opacity: 0 }}
                                    transition={SPRING_SNAPPY}
                                    onSubmit={onSaveConfig}
                                    className="overflow-hidden px-4 pb-4 pt-2"
                                >
                                    <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#1A211D] p-3.5">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                                Limite máximo de gastos no mês (R$)
                                            </label>
                                            <input
                                                type="number"
                                                value={config.monthlyBudget}
                                                onChange={(e) =>
                                                    setConfig({
                                                        ...config,
                                                        monthlyBudget: Number(e.target.value) || 0,
                                                    })
                                                }
                                                placeholder="Ex: 1600"
                                                className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2.5 font-mono text-sm font-semibold tabular-nums text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-semibold text-[#9CA8A0]">
                                                Dia de vencimento padrão da fatura
                                            </label>
                                            <input
                                                type="text"
                                                value={config.invoiceDueDate}
                                                onChange={(e) =>
                                                    setConfig({ ...config, invoiceDueDate: e.target.value })
                                                }
                                                placeholder="Ex: 5/12"
                                                className="mt-1 w-full rounded-xl border border-white/[0.09] bg-[#131815] px-3 py-2.5 font-mono text-sm font-medium text-[#F4F6F4] outline-none focus:border-[#22C55E]"
                                            />
                                        </div>

                                        <label className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#131815] p-3">
                                            <div>
                                                <p className="text-xs font-semibold text-[#F5F7F5]">
                                                    Exibir Entradas, Saídas e Saldo do mês
                                                </p>
                                                <p className="mt-0.5 text-[10.5px] text-[#9CA8A0]">
                                                    Mostra os movimentos efetivados de conta corrente ao lado do teto
                                                </p>
                                            </div>
                                            <input
                                                type="checkbox"
                                                checked={Boolean(config.showCashflowMetrics)}
                                                onChange={(e) =>
                                                    setConfig({
                                                        ...config,
                                                        showCashflowMetrics: e.target.checked,
                                                    })
                                                }
                                                className="mt-0.5 h-4 w-4 accent-[#22C55E]"
                                            />
                                        </label>

                                        <button
                                            type="submit"
                                            disabled={savingConfig}
                                            className="w-full rounded-xl bg-[#22C55E] py-2.5 text-xs font-bold text-[#0B0E0C] transition hover:bg-[#16A34A] disabled:opacity-60"
                                        >
                                            {savingConfig ? 'Salvando...' : 'Salvar limite na nuvem'}
                                        </button>
                                    </div>
                                </motion.form>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* 5. Importar Extrato */}
                    <button
                        type="button"
                        onClick={() => importInputRef.current?.click()}
                        className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[#D7DDD9] transition-colors hover:bg-white/[0.03]"
                    >
                        <div className="flex items-center gap-3.5">
                            <Upload className="h-[18px] w-[18px] text-[#9CA8A0]" strokeWidth={1.7} />
                            <span className="text-sm font-medium">Importar Extrato (CSV / OFX)</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6E7771]" />
                    </button>

                    <input
                        ref={importInputRef}
                        type="file"
                        accept=".csv,.ofx"
                        onChange={onFileImport}
                        className="hidden"
                    />

                    {/* 6. Sincronizar Nuvem */}
                    <button
                        type="button"
                        onClick={onSyncCloud}
                        className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[#D7DDD9] transition-colors hover:bg-white/[0.03]"
                    >
                        <div className="flex items-center gap-3.5">
                            <SlidersHorizontal
                                className="h-[18px] w-[18px] text-[#9CA8A0]"
                                strokeWidth={1.7}
                            />
                            <span className="text-sm font-medium">Sincronizar Dados na Nuvem</span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-[#6E7771]" />
                    </button>
                </div>

                {/* SAIR DA CONTA */}
                <div className="border-t border-white/[0.07] px-4 py-3.5">
                    <button
                        type="button"
                        onClick={onSignOut}
                        className="flex w-full items-center justify-center gap-2 rounded-xl py-1.5 text-xs font-semibold text-rose-400 transition hover:bg-rose-500/10"
                    >
                        <LogOut className="h-3.5 w-3.5" />
                        Sair da conta
                    </button>
                </div>
            </div>
        </motion.div>
    );
}
