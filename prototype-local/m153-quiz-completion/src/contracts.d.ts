export interface Scope {
  familyId: string;
  profileId: string;
}

export interface LocalScope extends Scope {
  installationId: string;
}

export interface Principal extends Scope {
  accountId: string;
  sessionId: string;
  deviceId: string;
}

export interface Answer {
  questionId: string;
  choiceId: string;
}

export interface BusinessPayload extends Scope {
  attemptId: string;
  quizId: string;
  quizVersion: string;
  answers: Answer[];
}

export interface CompletionInput {
  operationId: string;
  attemptId: string;
  quizId: string;
  quizVersion: string;
  answers: Answer[];
  profileId?: string;
  familyId?: string;
  sessionToken?: string;
  baseRevision?: number;
}

export interface HashPort {
  sha256(text: string): Promise<string>;
}

export interface ClockPort {
  now(): string;
}

export interface IdPort {
  create(prefix: string): string;
}

export interface AuthorizationPort {
  authorize(input: { sessionToken: string; profileId: string }): Promise<Principal>;
}

export interface QuizCatalogPort {
  getQuiz(input: Scope & { quizId: string }): Promise<unknown | null>;
}

export interface ServerTransaction {
  state: ServerState;
  failPoint?(name: string): void;
}

export interface ServerTransactionPort {
  transaction<T>(scope: Scope, callback: (tx: ServerTransaction) => Promise<T>): Promise<T>;
  read<T>(scope: Scope, callback: (tx: ServerTransaction) => Promise<T>): Promise<T>;
}

export interface LocalTransaction {
  state: LocalState;
  failPoint?(name: string): void;
}

export interface LocalTransactionPort {
  atomic: true;
  transaction<T>(scope: LocalScope, callback: (tx: LocalTransaction) => Promise<T> | T): Promise<T>;
  read<T>(scope: LocalScope, callback: (tx: LocalTransaction) => Promise<T> | T): Promise<T>;
}

export interface ServerGateway {
  restore(input: { sessionToken: string; profileId: string }): Promise<ServerSnapshot>;
  send(input: CompletionInput): Promise<ServerResponse>;
}

export interface HistoryEntry extends Scope {
  attemptId: string;
  operationId: string;
  quizId: string;
  quizVersion: string;
  chapterId: string;
  status: 'completed' | 'incomplete';
  earnedPoints: number;
  maxScore: number;
  percent: number;
  payloadHash: string;
  revision?: number;
  createdAt?: string;
}

export interface RewardEvent extends Scope {
  eventKey: string;
  attemptId: string;
  operationId: string;
  quizId: string;
  stars: number;
  revision: number;
  createdAt: string;
}

export interface Projection {
  completedQuizIds: string[];
  bestPercentByQuiz: Record<string, number>;
  chapterAverages: Record<string, number>;
  starsTotal: number;
}

export interface ServerState extends Scope {
  revision: number;
  operations: Record<string, unknown>;
  attempts: Record<string, unknown>;
  receipts: Record<string, Receipt>;
  conflicts: unknown[];
  history: HistoryEntry[];
  rewardEvents: RewardEvent[];
  projection: Projection;
}

export interface Receipt extends Scope {
  operationId: string;
  attemptId: string;
  payloadHash: string;
  operationFingerprint: string;
  revision: number;
  status: 'applied';
}

export interface SnapshotData extends Scope {
  history: HistoryEntry[];
  rewardEvents: RewardEvent[];
  projection: Projection;
  conflicts: unknown[];
}

export interface ServerSnapshot extends Scope {
  source: 'server';
  revision: number;
  data: SnapshotData;
  payloadHash: string;
}

export interface ServerResponse {
  ok: boolean;
  duplicate?: boolean;
  duplicateAttempt?: boolean;
  receipt?: Receipt;
  snapshot: ServerSnapshot;
  code?: string;
  retryable?: boolean;
  conflictId?: string;
}

export interface OutboxOperation {
  operationId: string;
  attemptId: string;
  business: BusinessPayload;
  payloadHash: string;
  operationFingerprint: string;
  baseRevision: number;
  originalBaseRevision: number;
  sequence: number;
  status: 'pending' | 'revision-conflict' | 'conflict' | 'rejected';
  conflictCode?: string;
  conflictId?: string;
  conflicts: unknown[];
}

export interface LocalState {
  outbox: OutboxOperation[];
  receipts: Record<string, unknown>;
  cache: ServerSnapshot | null;
  conflicts: unknown[];
  quarantine: unknown[];
  nextSequence: number;
}
