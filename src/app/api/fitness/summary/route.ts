import { NextRequest, NextResponse } from 'next/server';
import { isCloudSyncConfigured } from '@/lib/fitness/cloudConfig';
import {
  buildFitnessDailySummaries,
  normalizeUtcTimestamp,
} from '@/lib/fitness/normalization';
import {
  supabaseFetchFitnessRecords,
  supabaseVerifyUser,
} from '@/lib/fitness/supabaseRest';

function extractBearerToken(request: NextRequest): string | null {
  const header = request.headers.get('authorization');
  if (!header || !header.toLowerCase().startsWith('bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

export async function GET(request: NextRequest) {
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

  const { searchParams } = new URL(request.url);
  const startRaw = searchParams.get('startTimeIso');
  const endRaw = searchParams.get('endTimeIso');
  const startIso = startRaw ? normalizeUtcTimestamp(startRaw) ?? undefined : undefined;
  const endIso = endRaw ? normalizeUtcTimestamp(endRaw) ?? undefined : undefined;

  try {
    const records = await supabaseFetchFitnessRecords(token, startIso, endIso);
    const summaries = buildFitnessDailySummaries(records);
    return NextResponse.json({
      records,
      summaries,
      retrievedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to retrieve fitness summaries.',
      },
      { status: 502 }
    );
  }
}
