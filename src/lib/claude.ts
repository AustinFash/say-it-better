/** The parts of the claude.ai page runtime this app uses. All are absent when it runs elsewhere. */
export interface SampleOptions { cache?: boolean }
export interface Sample {
  (input: string, opts?: SampleOptions): Promise<{ text: string }>;
  json(input: string, opts?: SampleOptions): Promise<unknown>;
}
export interface Dictation {
  start(): Promise<unknown>;
  stop(): Promise<unknown>;
  onPartial(cb: (e: { text: string }) => void): unknown;
  onFinal(cb: (e: { text: string }) => void): unknown;
  onState(cb: (e: { state: string; reason?: string }) => void): unknown;
}
export interface Snapshot {
  metadata?: { fromCache?: boolean };
  docs: { id: string; data(): unknown }[];
}
export interface Db {
  doc(path: string): { set(value: unknown): Promise<unknown>; delete(): Promise<unknown> };
  collection(path: string): Query;
}
export interface Query {
  orderBy(field: string, dir?: 'asc' | 'desc'): Query;
  limit(n: number): Query;
  onSnapshot(next: (s: Snapshot) => void, error?: (e: unknown) => void): unknown;
}
export interface User { id(): Promise<string | null> }

interface Capabilities { sample: Sample; dictation: Dictation; db: Db; user: User }

declare global {
  interface Window {
    claude?: {
      use?: (name: string) => Promise<unknown>;
      hot?: { data?: unknown; ready?: (cb: (data: unknown) => void) => void; snapshot?: (cb: () => unknown) => void };
    };
  }
}

export async function use<K extends keyof Capabilities>(name: K): Promise<Capabilities[K] | null> {
  try {
    return ((await window.claude?.use?.(name)) as Capabilities[K] | null | undefined) ?? null;
  } catch {
    return null;
  }
}

export const codeOf = (e: unknown): string =>
  typeof e === 'object' && e !== null && 'code' in e ? String((e as { code: unknown }).code) : '';
