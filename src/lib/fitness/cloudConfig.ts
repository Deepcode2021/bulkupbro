export interface CloudConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export function getCloudConfig(): CloudConfig {
  return {
    supabaseUrl: (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, ''),
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  };
}

export function isCloudSyncConfigured(): boolean {
  const cfg = getCloudConfig();
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
}
