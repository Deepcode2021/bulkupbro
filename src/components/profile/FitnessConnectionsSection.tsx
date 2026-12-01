'use client';

import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cloud,
  CloudOff,
  Info,
  RefreshCw,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useFitness } from '@/context/FitnessContext';
import { formatLocalTimeFromUtc } from '@/lib/fitness/normalization';
import { FITNESS_TYPE_META } from '@/types/fitness';

export function FitnessConnectionsSection() {
  const {
    isCloudConfigured,
    fitnessData,
    detectedSources,
    cloudSession,
    isSyncing,
    syncFromCloud,
    retryCloudSync,
    toggleShowImportedData,
    clearImportedData,
    signInCloud,
    signUpCloud,
    signOutCloud,
  } = useFitness();

  const [clearFitnessOpen, setClearFitnessOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const handleCloudAuthSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setAuthError(null);
    if (!email.trim() || !password) {
      setAuthError('Enter your email and password.');
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'signin') {
        await signInCloud(email.trim(), password);
      } else {
        await signUpCloud(email.trim(), password);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const statusBadge = !isCloudConfigured
    ? 'Local-only mode'
    : cloudSession
      ? 'Cloud Sync Ready'
      : 'Sign in to Sync';

  return (
    <section
      id="fitness-connections"
      aria-labelledby="fitness-connections-heading"
      className="rounded-2xl border border-[#2A2E2A] bg-[#181A18] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#B7F36B]" />
            <h2
              id="fitness-connections-heading"
              className="text-base font-semibold tracking-tight text-[#F5F5F0]"
            >
              Fitness Sync &amp; Connections
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#969B94]">
            Receive Samsung Health &amp; Google Fit activity from an independent Android Health Connect sync companion.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
            isCloudConfigured && cloudSession
              ? 'border-[#B7F36B]/30 bg-[#B7F36B]/12 text-[#B7F36B]'
              : 'border-[#2A2E2A] bg-[#202320] text-[#969B94]'
          }`}
        >
          {isCloudConfigured ? (
            <Cloud className="h-3.5 w-3.5" />
          ) : (
            <CloudOff className="h-3.5 w-3.5" />
          )}
          {statusBadge}
        </span>
      </div>

      {/* Browser Architecture Clarification */}
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#2A2E2A] bg-[#101110]/70 px-3.5 py-3 text-xs leading-relaxed text-[#969B94]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#969B94]" />
        <span>
          Web browsers cannot read Android Health Connect directly. BulkLog remains a pure web app and reads fitness data uploaded via{' '}
          <code className="text-[#F5F5F0]">POST /api/fitness/sync</code> by an independent Android companion using your same cloud account.
        </span>
      </div>

      {/* Sync Status & Visibility */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3 text-xs">
          <span className="block text-[11px] text-[#969B94]">
            Last cloud sync
          </span>
          <span className="mt-1 block font-semibold text-[#F5F5F0]">
            {fitnessData.connection.lastSyncAt
              ? formatLocalTimeFromUtc(fitnessData.connection.lastSyncAt)
              : 'Not synced yet'}
          </span>
          <span className="mt-0.5 block text-[11px] text-[#969B94]">
            {detectedSources.length > 0
              ? `Sources: ${detectedSources.join(', ')}`
              : fitnessData.connection.lastSyncMessage ??
                'No companion uploads loaded yet'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3 text-xs">
          <div>
            <span className="block font-medium text-[#F5F5F0]">
              Show imported fitness data
            </span>
            <span className="mt-0.5 block text-[11px] text-[#969B94]">
              Display activity cards and charts on Today &amp; Progress
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={fitnessData.connection.showImportedData}
            onClick={toggleShowImportedData}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
              fitnessData.connection.showImportedData
                ? 'border-[#B7F36B]/50 bg-[#B7F36B]/25'
                : 'border-[#2A2E2A] bg-[#141614]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full transition-transform ${
                fitnessData.connection.showImportedData
                  ? 'translate-x-6 bg-[#B7F36B]'
                  : 'translate-x-1 bg-[#696E67]'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Supported Record Types */}
      <div className="mt-4">
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#969B94]">
          Supported Companion Data Types
        </h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {FITNESS_TYPE_META.map((item) => {
            const count = fitnessData.records.filter(
              (r) => r.record_type === item.key
            ).length;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <span className="block text-xs font-medium text-[#F5F5F0]">
                    {item.label}
                  </span>
                  <span className="block truncate text-[11px] text-[#969B94]">
                    {item.description}
                  </span>
                </div>
                <span className="shrink-0 rounded-md border border-[#2A2E2A] bg-[#181A18] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[#969B94]">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Cloud Sync (Supabase or Local-Only Mode) */}
      <div className="mt-5 rounded-xl border border-[#2A2E2A] bg-[#141614] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isCloudConfigured ? (
              <Cloud className="h-4 w-4 text-[#B7F36B]" />
            ) : (
              <CloudOff className="h-4 w-4 text-[#969B94]" />
            )}
            <h3 className="text-sm font-semibold text-[#F5F5F0]">
              Cloud Synchronization
            </h3>
          </div>
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
              isCloudConfigured
                ? 'bg-[#B7F36B]/15 text-[#B7F36B]'
                : 'bg-[#202320] text-[#969B94]'
            }`}
          >
            {isCloudConfigured ? 'Supabase Configured' : 'Local-only mode'}
          </span>
        </div>

        {!isCloudConfigured ? (
          <p className="mt-2 text-xs leading-relaxed text-[#969B94]">
            Running in <strong className="text-[#F5F5F0]">Local-only mode</strong>. Meal logs and manual weights stay in browser LocalStorage, and companion Health Connect uploads are disabled until{' '}
            <code className="text-[#F5F5F0]">NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
            <code className="text-[#F5F5F0]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are configured.
          </p>
        ) : cloudSession ? (
          <div className="mt-3 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[#F5F5F0]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#B7F36B]" />
                Signed in as <strong>{cloudSession.email}</strong>
              </span>
              <button
                type="button"
                onClick={signOutCloud}
                className="text-xs font-medium text-[#969B94] hover:text-[#F5F5F0]"
              >
                Sign out
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void syncFromCloud()}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#B7F36B] px-3.5 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                {isSyncing ? 'Syncing…' : 'Refresh Synced Data'}
              </button>

              {fitnessData.pendingSyncQueue.length > 0 ? (
                <button
                  type="button"
                  onClick={() => void retryCloudSync()}
                  disabled={isSyncing}
                  className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs font-medium text-[#F5F5F0] hover:bg-[#262A26]"
                >
                  Retry Upload ({fitnessData.pendingSyncQueue.length})
                </button>
              ) : null}
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-[#696E67]">
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              Sign in with this same account inside your Android Health Connect companion utility.
            </p>
          </div>
        ) : (
          <form onSubmit={handleCloudAuthSubmit} className="mt-3 space-y-2.5">
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3 py-2 text-xs text-[#F5F5F0] placeholder:text-[#696E67] focus:border-[#B7F36B] focus:outline-none"
              />
            </div>
            {authError ? (
              <p className="text-xs text-[#E06C65]">{authError}</p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setAuthMode((m) => (m === 'signin' ? 'signup' : 'signin'))
                }
                className="text-xs text-[#969B94] hover:text-[#F5F5F0]"
              >
                {authMode === 'signin'
                  ? 'Need an account? Sign up'
                  : 'Already have an account? Sign in'}
              </button>
              <button
                type="submit"
                disabled={authBusy}
                className="rounded-xl bg-[#B7F36B] px-3.5 py-1.5 text-xs font-semibold text-[#101110] hover:bg-[#C6F785] disabled:opacity-60"
              >
                {authBusy
                  ? 'Working…'
                  : authMode === 'signin'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Clear Imported Fitness Cache */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#2A2E2A] pt-4 text-xs">
        <span className="text-[#969B94]">
          {fitnessData.records.length} imported fitness{' '}
          {fitnessData.records.length === 1 ? 'record' : 'records'} cached locally
        </span>

        <button
          type="button"
          onClick={() => setClearFitnessOpen(true)}
          disabled={fitnessData.records.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E06C65]/30 bg-[#E06C65]/10 px-3 py-1.5 text-xs font-medium text-[#E06C65] transition-colors hover:bg-[#E06C65]/20 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear imported fitness data
        </button>
      </div>

      <ConfirmDialog
        open={clearFitnessOpen}
        onClose={() => setClearFitnessOpen(false)}
        onConfirm={clearImportedData}
        title="Clear cached fitness data?"
        description="This removes imported Health Connect steps, active calories, weights, and exercise records cached in this browser. Your manually logged meals and weights are untouched."
        confirmLabel="Clear fitness data"
        destructive
      />
    </section>
  );
}
