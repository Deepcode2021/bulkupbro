import { NextRequest, NextResponse } from 'next/server';
import { isCloudSyncConfigured } from '@/lib/fitness/cloudConfig';
import {
  mergeNormalizedFitnessRecords,
  normalizeHealthConnectRecord,
} from '@/lib/fitness/normalization';
import {
  supabaseUpsertFitnessRecords,
  supabaseVerifyUser,
} from '@/lib/fitness/supabaseRest';
import type { FitnessRecord, RawHealthConnectRecord } from '@/types/fitness';

function extractBearerToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (!header || !header.toLowerCase().startsWith('bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

export async function POST(request: NextRequest) {
  if (!isCloudSyncConfigured()) {
    return NextResponse.json(
      {
        error:
          'Cloud synchronization is not configured. BulkLog is running in local-only mode.',
      },
      { status: 503 }
    );
  }

  const token = extractBearerToken(request);
  if (!token) {
    return NextResponse.json(
      { error: 'Missing Bearer authentication token.' },
      { status: 401 }
    );
  }

  const user = await supabaseVerifyUser(token);
  if (!user) {
    return NextResponse.json(
      { error: 'Invalid or expired authentication token.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const rawList =
    typeof body === 'object' &&
    body !== null &&
    'records' in body &&
    Array.isArray((body as { records: unknown }).records)
      ? (body as { records: unknown[] }).records
      : null;

  if (!rawList) {
    return NextResponse.json(
      { error: 'Expected { records: [...] } payload.' },
      { status: 400 }
    );
  }

  const nowIso = new Date().toISOString();
  const normalized: FitnessRecord[] = [];
  for (const item of rawList) {
    if (typeof item !== 'object' || item === null) continue;
    const raw = item as Partial<RawHealthConnectRecord>;
    const rec = normalizeHealthConnectRecord(
      {
        record_type: String(raw.record_type ?? ''),
        value: Number(raw.value),
        unit: String(raw.unit ?? ''),
        start_time: String(raw.start_time ?? ''),
        end_time: String(raw.end_time ?? raw.start_time ?? ''),
        source_app: String(raw.source_app ?? 'Health Connect'),
        source_device:
          typeof raw.source_device === 'string' ? raw.source_device : null,
        external_record_id: String(raw.external_record_id ?? ''),
      },
      user.id,
      nowIso
    );
    if (rec) normalized.push(rec);
  }

  const deduplicated = mergeNormalizedFitnessRecords([], normalized);
  if (deduplicated.length === 0) {
    return NextResponse.json({
      syncedCount: 0,
      syncedAt: nowIso,
      records: [],
    });
  }

  try {
    const saved = await supabaseUpsertFitnessRecords(
      token,
      user.id,
      deduplicated
    );
    return NextResponse.json({
      syncedCount: saved.length,
      syncedAt: nowIso,
      records: saved,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to synchronize fitness records.',
      },
      { status: 502 }
    );
  }
}
