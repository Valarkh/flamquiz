export type Provider = 'email' | 'google';
export type ReauthenticationAction = 'link' | 'unlink';

export interface IdentityProof {
  provider: Provider;
  subject: string;
  email: string;
  emailVerified: boolean;
}

export interface ReauthenticationProof {
  verified: boolean;
  at: string;
  method: Provider;
}

export interface AuthenticationResult {
  accountId?: string;
  identity: IdentityProof;
  reauthentication: ReauthenticationProof;
}

export interface ServerReauthenticationProof {
  proofId: string;
  accountId: string;
  sessionId: string;
  method: Provider;
  action: ReauthenticationAction;
  issuedAt: string;
  expiresAt: string;
  authentic: true;
  verified: true;
  consumed: boolean;
  consumedAt?: string;
}

export interface PublicReauthenticationProof {
  proofId: string;
  method: Provider;
  action: ReauthenticationAction;
  issuedAt: string;
  expiresAt: string;
}

export interface ParentAccount {
  accountId: string;
  familyId: string;
  email: string;
  emailVerified: boolean;
  status: 'active' | 'disabled';
}

export interface IdentityLink {
  accountId: string;
  provider: Provider;
  subject: string;
  email: string;
  emailVerified: boolean;
  verifiedAt: string;
}

export interface Family {
  familyId: string;
  ownerAccountId: string;
  name: string;
}

export interface ChildProfile {
  profileId: string;
  familyId: string;
  displayName: string;
}

export interface ServerSnapshot {
  source: 'server';
  revision: string;
  family: Family;
  profiles: ChildProfile[];
  data: unknown;
}

export interface SessionHandle {
  token: string;
  sessionId: string;
  accountId: string;
  deviceId: string;
  method: Provider;
  status: 'active' | 'revoked' | 'expired';
}

export interface EmailPasswordPort {
  authenticate(input: { email: string; password: string; deviceId: string }): Promise<AuthenticationResult>;
}

export interface OAuthServerGateway {
  exchange(input: unknown): Promise<unknown>;
}

export interface PkceProvider {
  create(): {
    state: string;
    nonce: string;
    codeVerifier: string;
    codeChallenge: string;
    method: 'S256';
  };
}

export interface OAuthPort {
  createAuthorizationRequest(input: { deviceId: string }): Promise<unknown>;
  completeSignIn(input: { callbackUrl: string; expected: unknown }): Promise<AuthenticationResult>;
}

export interface SessionPort {
  create(input: { accountId: string; deviceId: string; method: Provider }): Promise<SessionHandle>;
  resolve(token: string): Promise<SessionHandle | null>;
  revoke(token: string): Promise<void>;
  revokeForAccount(accountId: string, sessionId: string): Promise<boolean>;
}

export interface IdentityRepository {
  getAccount(accountId: string): Promise<ParentAccount | null>;
  findIdentity(provider: Provider, subject: string): Promise<IdentityLink | null>;
  getIdentities(accountId: string): Promise<IdentityLink[]>;
  linkIdentity(link: IdentityLink): Promise<void>;
  unlinkIdentity(accountId: string, provider: Provider): Promise<void>;
}

export interface FamilyDirectory {
  restore(accountId: string): Promise<ServerSnapshot>;
  readProfile(accountId: string, profileId: string): Promise<ChildProfile>;
}

export interface RecoveryPort {
  request(input: { email: string }): Promise<unknown>;
  complete(input: { proof: string; newCredential: unknown; deviceId: string }): Promise<AuthenticationResult>;
}

export interface ReauthenticationPort {
  issue(input: {
    accountId: string;
    sessionId: string;
    method: Provider;
    action: ReauthenticationAction;
    credential: unknown;
    issuedAt: string;
  }): Promise<ServerReauthenticationProof>;
  consume(input: {
    proofId: string;
    accountId: string;
    sessionId: string;
    method: Provider;
    action: ReauthenticationAction;
    now: string;
  }): Promise<ServerReauthenticationProof>;
}

export interface ClockPort {
  now(): string;
}
