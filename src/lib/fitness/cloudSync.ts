import { isCloudSyncConfigured } from '@/lib/fitness/cloudConfig';
import { supabaseRefreshSession } from '@/lib/fitness/supabaseRest';
import type { CloudUserSession, FitnessRecord } from '@/types/fitness';

export interface CloudSyncUploadResult {
  syncedRecords: FitnessRecord[];
  session: CloudUserSession;
  syncedAt: string;
}

async function ensureFreshSession(
  session: CloudUserSession
): Promise<CloudUserSession> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (session.expiresAt > nowSec + 60) {
    return session;
  }
  return supabaseRefreshSession(session.refreshToken);
}

export async function uploadFitnessRecordsToCloud(
  session: CloudUserSession,
  records: FitnessRecord[]
): Promise<CloudSyncUploadResult> {
  if (!isCloudSyncConfigured()) {
    throw new Error('Cloud sync is not configured (local-only mode).');
  }

  const freshSession = await ensureFreshSession(session);
  if (records.length === 0) {
    return {
      syncedRecords: [],
      session: freshSession,
      syncedAt: new Date().toISOString(),
    };
  }

  const res = await fetch('/api/fitness/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${freshSession.accessToken}`,
    },
    body: JSON.stringify({ records }),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      errBody.error || `API sync failed with HTTP ${res.status}.`
    );
  }

  const json = (await res.json()) as {
    records?: FitnessRecord[];
    syncedAt?: string;
  };

  return {
    syncedRecords: json.records ?? records,
    session: freshSession,
    syncedAt: json.syncedAt ?? new Date().toISOString(),
  };
}

export async function fetchCloudFitnessRecords(
  session: CloudUserSession,
  startTimeIso?: string,
  endTimeIso?: string
): Promise<{ records: FitnessRecord[]; session: CloudUserSession }> {
  if (!isCloudSyncConfigured()) {
    throw new Error('Cloud sync is not configured (local-only mode).');
  }

  const freshSession = await ensureFreshSession(session);
  const params = new URLSearchParams();
  if (startTimeIso) params.set('startTimeIso', startTimeIso);
  if (endTimeIso) params.set('endTimeIso', endTimeIso);
  const query = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(`/api/fitness/summary${query}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${freshSession.accessToken}`,
    },
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      errBody.error || `Failed to load cloud summary (${res.status}).`
    );
  }

  const json = (await res.json()) as { records?: FitnessRecord[] };
  return {
    records: json.records ?? [],
    session: freshSession,
  };
}
