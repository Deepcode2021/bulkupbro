import { getCloudConfig } from '@/lib/fitness/cloudConfig';
import { normalizeHealthConnectRecord } from '@/lib/fitness/normalization';
import type { CloudUserSession, FitnessRecord } from '@/types/fitness';

interface SupabaseAuthPayload {
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
  expires_in?: number;
  user?: {
    id?: string;
    email?: string;
  };
  error_description?: string;
  msg?: string;
  message?: string;
}

function getHeaders(accessToken?: string): Record<string, string> {
  const { supabaseAnonKey } = getCloudConfig();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: supabaseAnonKey,
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
}

function parseSessionResponse(payload: SupabaseAuthPayload): CloudUserSession {
  if (
    !payload.access_token ||
    !payload.refresh_token ||
    !payload.user?.id ||
    !payload.user?.email
  ) {
    throw new Error(
      payload.error_description ||
        payload.msg ||
        payload.message ||
        'Authentication did not return an active session. If email confirmation is enabled in Supabase, please confirm your email first.'
    );
  }
  const nowSec = Math.floor(Date.now() / 1000);
  return {
    userId: payload.user.id,
    email: payload.user.email,
    accessToken: payload.access_token,
    refreshToken: payload.refresh_token,
    expiresAt: payload.expires_at ?? nowSec + (payload.expires_in ?? 3600),
  };
}

export async function supabaseSignIn(
  email: string,
  password: string
): Promise<CloudUserSession> {
  const { supabaseUrl } = getCloudConfig();
  const res = await fetch(
    `${supabaseUrl}/auth/v1/token?grant_type=password`,
    {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ email, password }),
    }
  );
  const json = (await res.json()) as SupabaseAuthPayload;
  if (!res.ok) {
    throw new Error(
      json.error_description || json.msg || json.message || 'Sign-in failed.'
    );
  }
  return parseSessionResponse(json);
}

export async function supabaseSignUp(
  email: string,
  password: string
): Promise<{ session: CloudUserSession | null; confirmationRequired: boolean }> {
  const { supabaseUrl } = getCloudConfig();
  const res = await fetch(`${supabaseUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: getHeaders(),
    body: JSON.stringify({ email, password }),
  });
  const json = (await res.json()) as SupabaseAuthPayload;
  if (!res.ok) {
    throw new Error(
      json.error_description || json.msg || json.message || 'Sign-up failed.'
    );
  }
  if (!json.access_token) {
    return { session: null, confirmationRequired: true };
  }
  return { session: parseSessionResponse(json), confirmationRequired: false };
}

export async function supabaseRefreshSession(
  refreshToken: string
): Promise<CloudUserSession> {
  const { supabaseUrl } = getCloudConfig();
  const res = await fetch(
    `${supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
    {
      method: 'POST',
      headers: getHeaders(),
      body: JSON.stringify({ refresh_token: refreshToken }),
    }
  );
  const json = (await res.json()) as SupabaseAuthPayload;
  if (!res.ok) {
    throw new Error('Cloud session expired. Please sign in again.');
  }
  return parseSessionResponse(json);
}

export async function supabaseVerifyUser(
  accessToken: string
): Promise<{ id: string; email: string } | null> {
  const { supabaseUrl } = getCloudConfig();
  if (!supabaseUrl) return null;

  const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: getHeaders(accessToken),
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: string; email?: string };
  if (!user.id) return null;
  return { id: user.id, email: user.email ?? '' };
}

export async function supabaseUpsertFitnessRecords(
  accessToken: string,
  userId: string,
  records: FitnessRecord[]
): Promise<FitnessRecord[]> {
  if (records.length === 0) return [];
  const { supabaseUrl } = getCloudConfig();
  const syncedAt = new Date().toISOString();

  const payload = records.map((rec) => ({
    user_id: userId,
    record_type: rec.record_type,
    value: rec.value,
    unit: rec.unit,
    start_time: rec.start_time,
    end_time: rec.end_time,
    source_app: rec.source_app,
    source_device: rec.source_device,
    external_record_id: rec.external_record_id,
    synced_at: syncedAt,
  }));

  const res = await fetch(
    `${supabaseUrl}/rest/v1/fitness_records?on_conflict=user_id,record_type,external_record_id`,
    {
      method: 'POST',
      headers: {
        ...getHeaders(accessToken),
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloud sync failed (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<Record<string, unknown>>;
  return rows
    .map((row) =>
      normalizeHealthConnectRecord(
        {
          record_type: String(row.record_type ?? ''),
          value: Number(row.value),
          unit: String(row.unit ?? ''),
          start_time: String(row.start_time ?? ''),
          end_time: String(row.end_time ?? ''),
          source_app: String(row.source_app ?? 'Health Connect'),
          source_device:
            typeof row.source_device === 'string' ? row.source_device : null,
          external_record_id: String(row.external_record_id ?? ''),
        },
        userId,
        typeof row.synced_at === 'string' ? row.synced_at : syncedAt
      )
    )
    .filter((item): item is FitnessRecord => item !== null);
}

export async function supabaseFetchFitnessRecords(
  accessToken: string,
  startTimeIso?: string,
  endTimeIso?: string
): Promise<FitnessRecord[]> {
  const { supabaseUrl } = getCloudConfig();
  const params = new URLSearchParams({
    select:
      'user_id,record_type,value,unit,start_time,end_time,source_app,source_device,external_record_id,synced_at',
    order: 'start_time.asc',
  });
  if (startTimeIso) {
    params.append('start_time', `gte.${startTimeIso}`);
  }
  if (endTimeIso) {
    params.append('end_time', `lte.${endTimeIso}`);
  }

  const res = await fetch(
    `${supabaseUrl}/rest/v1/fitness_records?${params.toString()}`,
    {
      method: 'GET',
      headers: getHeaders(accessToken),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to fetch fitness summary (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<Record<string, unknown>>;
  return rows
    .map((row) =>
      normalizeHealthConnectRecord(
        {
          record_type: String(row.record_type ?? ''),
          value: Number(row.value),
          unit: String(row.unit ?? ''),
          start_time: String(row.start_time ?? ''),
          end_time: String(row.end_time ?? ''),
          source_app: String(row.source_app ?? 'Health Connect'),
          source_device:
            typeof row.source_device === 'string' ? row.source_device : null,
          external_record_id: String(row.external_record_id ?? ''),
        },
        String(row.user_id ?? 'local'),
        typeof row.synced_at === 'string' ? row.synced_at : undefined
      )
    )
    .filter((item): item is FitnessRecord => item !== null);
}
