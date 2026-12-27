import { PrototypeError } from '../src/errors.js';
import { isRecord } from '../src/d1.js';
import { exportData, restoreData } from '../src/transfer.js';

const FORMAT = 'flamquiz-local-v4-profile';
const VERSION = 1;
const COLLECTIONS = [
  'quizzes',
  'results',
  'progress',
  'rewards',
  'quotas',
  'reservations',
  'generationRequests',
  'documentOperations',
  'events',
  'v3State',
  'v3Results',
  'v3Rewards'
];

export async function exportProfileData(db, profileId, profile) {
  const data = await exportData(db);
  const filtered = {
    ...data,
    profiles: data.profiles.filter((entry) => entry.id === profileId)
  };
  for (const collection of COLLECTIONS) {
    if (Array.isArray(data[collection])) {
      filtered[collection] = data[collection].filter((entry) => entry.profileId === profileId);
    }
  }
  return {
    format: FORMAT,
    version: VERSION,
    profileId,
    profile: profile ? {
      id: profile.id,
      displayName: profile.displayName,
      pseudonym: profile.pseudonym,
      avatar: profile.avatar,
      className: profile.className
    } : undefined,
    data: filtered
  };
}

export async function restoreProfileData(db, profileId, envelope) {
  if (!isRecord(envelope) || envelope.format !== FORMAT || envelope.version !== VERSION || envelope.profileId !== profileId) {
    throw new PrototypeError('invalid_profile_export', 422);
  }
  const data = envelope.data;
  if (!isRecord(data) || !Array.isArray(data.profiles) || data.profiles.some((entry) => !isRecord(entry) || entry.id !== profileId)) {
    throw new PrototypeError('invalid_profile_export', 422);
  }
  for (const collection of COLLECTIONS) {
    if (data[collection] === undefined) continue;
    if (!Array.isArray(data[collection]) || data[collection].some((entry) => !isRecord(entry) || entry.profileId !== profileId)) {
      throw new PrototypeError('invalid_profile_export', 422);
    }
  }
  return await restoreData(db, data);
}
