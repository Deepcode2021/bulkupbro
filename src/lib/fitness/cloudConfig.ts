export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
  fitnessApiUrl: string;
}

export function getCloudConfig(): CloudConfig {
  return {
    supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, ''),
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
    fitnessApiUrl: (process.env.NEXT_PUBLIC_FITNESS_API_URL ?? '').replace(/\/+$/, ''),
  };
}

export function isCloudSyncConfigured(): boolean {
  const cfg = getCloudConfig();
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
}
