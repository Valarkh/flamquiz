import { PrototypeError } from '../src/errors.js';
import { first, isRecord } from '../src/d1.js';
import { restoreData } from '../src/transfer.js';
import { exportProfileData } from '../v4/transfer.js';
import { getFamily, listFamilyMembers } from './families.js';

const FORMAT = 'flamquiz-local-v5-family';
const PROFILE_FORMAT = 'flamquiz-local-v4-profile';
const PROFILE_VERSION = 1;
const VERSION = 1;
const COLLECTIONS = [
  'quizzes', 'results', 'progress', 'rewards', 'quotas', 'reservations',
  'generationRequests', 'documentOperations', 'events', 'v3State', 'v3Results', 'v3Rewards'
];

function validateNestedData(data, profileId) {
  if (!isRecord(data) || data.format !== 'flamquiz-local-v0' || data.version !== 1 ||
    !Array.isArray(data.profiles) ||
    data.profiles.some((entry) => !isRecord(entry) || entry.id !== profileId)) {
    throw new PrototypeError('invalid_family_export', 422);
  }
  if (new Set(data.profiles.map((entry) => entry.id)).size !== data.profiles.length) {
    throw new PrototypeError('invalid_family_export', 422);
  }
  for (const collection of COLLECTIONS) {
    if (data[collection] === undefined) continue;
    if (!Array.isArray(data[collection]) ||
      data[collection].some((entry) => !isRecord(entry) || entry.profileId !== profileId)) {
      throw new PrototypeError('invalid_family_export', 422);
    }
  }
}

export async function exportFamilyData(db, familyId, adultId) {
  await getFamily(db, familyId, adultId);
  const family = await first(db, 'SELECT * FROM v5_families WHERE id = ?', [familyId]);
  const members = await listFamilyMembers(db, familyId, adultId);
  const children = await Promise.all(members.map(async (profile) => ({
    profile,
    envelope: await exportProfileData(db, profile.id, profile)
  })));
  return {
    format: FORMAT,
    version: VERSION,
    family: {
      id: family.id,
      name: family.name,
      ownerAdultId: family.owner_adult_id
    },
    children
  };
}

export async function restoreFamilyData(db, adultId, envelope) {
  if (!isRecord(envelope) || envelope.format !== FORMAT || envelope.version !== VERSION ||
    !isRecord(envelope.family) || typeof envelope.family.id !== 'string' ||
    !Array.isArray(envelope.children)) {
    throw new PrototypeError('invalid_family_export', 422);
  }
  await getFamily(db, envelope.family.id, adultId);
  if (envelope.family.ownerAdultId !== adultId) {
    throw new PrototypeError('invalid_family_export', 422);
  }
  if (envelope.children.length === 0) throw new PrototypeError('invalid_family_export', 422);
  let merged = null;
  const seenProfiles = new Set();
  for (const child of envelope.children) {
    if (!isRecord(child) || !isRecord(child.profile) || typeof child.profile.id !== 'string' ||
      !isRecord(child.envelope) || child.envelope.format !== PROFILE_FORMAT ||
      child.envelope.version !== PROFILE_VERSION || child.envelope.profileId !== child.profile.id ||
      seenProfiles.has(child.profile.id)) {
      throw new PrototypeError('invalid_family_export', 422);
    }
    seenProfiles.add(child.profile.id);
    const member = await first(
      db,
      'SELECT 1 AS present FROM v5_family_members WHERE family_id = ? AND profile_id = ?',
      [envelope.family.id, child.profile.id]
    );
    if (!member) throw new PrototypeError('invalid_family_export', 422);
    const data = child.envelope.data;
    validateNestedData(data, child.profile.id);
    if (!merged) {
      merged = { ...data, profiles: [] };
      for (const collection of COLLECTIONS) merged[collection] = [];
    }
    merged.profiles.push(...data.profiles);
    for (const collection of COLLECTIONS) {
      if (Array.isArray(data[collection])) merged[collection].push(...data[collection]);
    }
  }
  const restored = await restoreData(db, merged);
  return { ...restored, familyId: envelope.family.id };
}
