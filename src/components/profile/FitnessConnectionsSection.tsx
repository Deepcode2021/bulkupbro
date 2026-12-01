'use client';

import React, { useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cloud,
  CloudOff,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/Modal';
import { useFitness } from '@/context/FitnessContext';
import { formatLocalTimeFromUtc } from '@/lib/fitness/normalization';
import { FITNESS_TYPE_META, type FitnessPermissionStatus } from '@/types/fitness';

function permissionBadgeClass(status: FitnessPermissionStatus): string {
  switch (status) {
    case 'GRANTED':
      return 'bg-[#B7F36B]/15 text-[#B7F36B] border-[#B7F36B]/30';
    case 'DENIED':
      return 'bg-[#E06C65]/15 text-[#E06C65] border-[#E06C65]/30';
    case 'UNAVAILABLE':
    case 'UNKNOWN':
      return 'bg-[#202320] text-[#969B94] border-[#2A2E2A]';
  }
}

function permissionLabel(status: FitnessPermissionStatus): string {
  switch (status) {
    case 'GRANTED':
      return 'Granted';
    case 'DENIED':
      return 'Denied';
    case 'UNAVAILABLE':
      return 'Unavailable';
    case 'UNKNOWN':
      return 'Not requested';
  }
}

export function FitnessConnectionsSection() {
  const {
    isAndroidNative,
    isCloudConfigured,
    availability,
    fitnessData,
    cloudSession,
    isSyncing,
    openSettingsOrInstall,
    connectHealthConnect,
    disconnectHealthConnect,
    syncNow,
    retryCloudSync,
    pullCloudRecords,
    toggleEnabledType,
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

  const availabilityLabel = (() => {
    switch (availability.status) {
      case 'AVAILABLE':
        return 'Health Connect Available';
      case 'NOT_INSTALLED':
        return 'Health Connect Install / Update Needed';
      case 'NOT_SUPPORTED':
        return 'Health Connect Not Supported on Device';
      case 'UNAVAILABLE_IN_WEB':
        return 'Web Browser (Android App Required for Health Connect)';
    }
  })();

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
              Fitness Connections
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[#969B94]">
            Connect Samsung Health and Google Fit via Android Health Connect (foreground sync only).
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
            availability.status === 'AVAILABLE'
              ? 'border-[#B7F36B]/30 bg-[#B7F36B]/12 text-[#B7F36B]'
              : 'border-[#2A2E2A] bg-[#202320] text-[#969B94]'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          {availabilityLabel}
        </span>
      </div>

      {/* Action Buttons */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        {!fitnessData.connection.connected ? (
          <button
            type="button"
            onClick={() => void connectHealthConnect()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#B7F36B] px-4 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785]"
          >
            <Activity className="h-3.5 w-3.5" />
            Connect Health Connect
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 rounded-xl bg-[#B7F36B] px-4 py-2 text-xs font-semibold text-[#101110] transition-colors hover:bg-[#C6F785] disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              {isSyncing ? 'Syncing…' : 'Sync Now'}
            </button>

            <button
              type="button"
              onClick={() => void connectHealthConnect()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
            >
              Request / Update Permissions
            </button>

            <button
              type="button"
              onClick={disconnectHealthConnect}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2 text-xs font-medium text-[#969B94] transition-colors hover:bg-[#262A26] hover:text-[#F5F5F0]"
            >
              <Unlink className="h-3.5 w-3.5" />
              Disconnect
            </button>
          </>
        )}

        {isAndroidNative ? (
          <button
            type="button"
            onClick={() => void openSettingsOrInstall()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#969B94]" />
            {availability.status === 'NOT_INSTALLED'
              ? 'Install Health Connect'
              : 'Health Connect Settings'}
          </button>
        ) : null}

        {!isAndroidNative && isCloudConfigured && cloudSession ? (
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-2 text-xs font-medium text-[#F5F5F0] transition-colors hover:bg-[#262A26]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#B7F36B] ${isSyncing ? 'animate-spin' : ''}`}
            />
            Sync Cloud Data
          </button>
        ) : null}
      </div>

      {/* Sync Metadata & Visibility Toggle */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#2A2E2A] bg-[#202320] px-3.5 py-3 text-xs">
          <span className="block text-[11px] text-[#969B94]">
            Last successful synchronization
          </span>
          <span className="mt-1 block font-semibold text-[#F5F5F0]">
            {fitnessData.connection.lastSyncAt
              ? formatLocalTimeFromUtc(fitnessData.connection.lastSyncAt)
              : 'Never synced'}
          </span>
          {fitnessData.connection.lastSyncMessage ? (
            <span className="mt-0.5 block text-[11px] text-[#969B94]">
              {fitnessData.connection.lastSyncMessage}
            </span>
          ) : null}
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

      {/* Per-Type Permissions */}
      <div className="mt-4">
        <h3 className="mb-2 text-xs font-medium uppercase tracking-wider text-[#969B94]">
          Data Types &amp; Permissions
        </h3>
        <div className="space-y-2">
          {FITNESS_TYPE_META.map((item) => {
            const enabled = fitnessData.connection.enabledTypes[item.key];
            const permStatus = fitnessData.permissionStatus[item.key];
            return (
              <div
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2A2E2A] bg-[#202320] px-4 py-3"
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={() => toggleEnabledType(item.key)}
                    className="mt-0.5 h-4 w-4 rounded border-[#3A403A] bg-[#101110] accent-[#B7F36B]"
                  />
                  <div>
                    <span className="block text-sm font-medium text-[#F5F5F0]">
                      {item.label}
                    </span>
                    <span className="block text-[11px] text-[#969B94]">
                      {item.description}
                    </span>
                  </div>
                </label>

                <span
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${permissionBadgeClass(permStatus)}`}
                >
                  {permissionLabel(permStatus)}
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
            Running in <strong className="text-[#F5F5F0]">Local-only mode</strong>. Imported fitness data is stored only on this device/browser and will not sync between Android and web until <code className="text-[#F5F5F0]">NEXT_PUBLIC_SUPABASE_URL</code> and <code className="text-[#F5F5F0]">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> are configured.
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
                onClick={() => void retryCloudSync()}
                disabled={isSyncing}
                className="rounded-lg bg-[#202320] px-3 py-1.5 text-xs font-medium text-[#B7F36B] hover:bg-[#262A26]"
              >
                Push Pending ({fitnessData.pendingSyncQueue.length})
              </button>
              <button
                type="button"
                onClick={() => void pullCloudRecords()}
                disabled={isSyncing}
                className="rounded-lg bg-[#202320] px-3 py-1.5 text-xs font-medium text-[#F5F5F0] hover:bg-[#262A26]"
              >
                Pull From Cloud
              </button>
            </div>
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

      {/* Clear Imported Fitness Data */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#2A2E2A] pt-4 text-xs">
        <span className="text-[#969B94]">
          {fitnessData.records.length} imported fitness{' '}
          {fitnessData.records.length === 1 ? 'record' : 'records'} stored locally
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
        title="Clear imported fitness data?"
        description="This removes imported Health Connect steps, active calories, weights, and exercise records from this device. Your manually logged meals and weights are untouched."
        confirmLabel="Clear fitness data"
        destructive
      />
    </section>
  );
}
