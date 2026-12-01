import { Capacitor, registerPlugin } from '@capacitor/core';
import type {
  FitnessPermissionStatus,
  FitnessRecordType,
  HealthConnectAvailabilityStatus,
  RawHealthConnectRecord,
} from '@/types/fitness';

export interface AvailabilityResponse {
  status: HealthConnectAvailabilityStatus;
  sdkStatusCode: number;
  providerPackageName: string;
  androidSdkInt?: number;
}

export interface PermissionResultResponse {
  availability: HealthConnectAvailabilityStatus;
  grantedPermissions: string[];
  statusByType: Record<FitnessRecordType, FitnessPermissionStatus>;
  allRequestedGranted: boolean;
}

export interface ReadFitnessDataOptions {
  types: FitnessRecordType[];
  startTimeIso: string;
  endTimeIso: string;
}

export interface ReadFitnessDataResponse {
  records: RawHealthConnectRecord[];
  warnings: string[];
  revokedTypes: FitnessRecordType[];
  syncedAt: string;
}

export interface HealthConnectPluginContract {
  checkAvailability(): Promise<AvailabilityResponse>;
  openHealthConnectSettings(): Promise<{ opened: boolean }>;
  getPermissionStatus(options?: {
    types?: FitnessRecordType[];
  }): Promise<PermissionResultResponse>;
  requestPermissions(options?: {
    types?: FitnessRecordType[];
  }): Promise<PermissionResultResponse>;
  readFitnessData(
    options: ReadFitnessDataOptions
  ): Promise<ReadFitnessDataResponse>;
}

const NativeHealthConnect = registerPlugin<HealthConnectPluginContract>(
  'HealthConnect'
);

export function isAndroidNativeRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function checkHealthConnectAvailability(): Promise<AvailabilityResponse> {
  if (!isAndroidNativeRuntime()) {
    return {
      status: 'UNAVAILABLE_IN_WEB',
      sdkStatusCode: -1,
      providerPackageName: 'com.google.android.apps.healthdata',
    };
  }
  return NativeHealthConnect.checkAvailability();
}

export async function openHealthConnectSettings(): Promise<{ opened: boolean }> {
  if (!isAndroidNativeRuntime()) {
    return { opened: false };
  }
  return NativeHealthConnect.openHealthConnectSettings();
}

export async function getHealthConnectPermissionStatus(
  types?: FitnessRecordType[]
): Promise<PermissionResultResponse> {
  if (!isAndroidNativeRuntime()) {
    return {
      availability: 'UNAVAILABLE_IN_WEB',
      grantedPermissions: [],
      statusByType: {
        steps: 'UNAVAILABLE',
        active_calories: 'UNAVAILABLE',
        weight: 'UNAVAILABLE',
        exercise: 'UNAVAILABLE',
      },
      allRequestedGranted: false,
    };
  }
  return NativeHealthConnect.getPermissionStatus(types ? { types } : undefined);
}

export async function requestHealthConnectPermissions(
  types: FitnessRecordType[]
): Promise<PermissionResultResponse> {
  if (!isAndroidNativeRuntime()) {
    throw new Error(
      'Health Connect permissions can only be requested inside the BulkLog Android app.'
    );
  }
  return NativeHealthConnect.requestPermissions({ types });
}

export async function readHealthConnectData(
  options: ReadFitnessDataOptions
): Promise<ReadFitnessDataResponse> {
  if (!isAndroidNativeRuntime()) {
    throw new Error(
      'Health Connect data can only be read inside the BulkLog Android app.'
    );
  }
  return NativeHealthConnect.readFitnessData(options);
}
