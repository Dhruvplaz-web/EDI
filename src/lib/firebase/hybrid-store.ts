import { adminDb } from '@/lib/firebase/server';
import type { WhereFilterOp } from 'firebase-admin/firestore';

/**
 * Determines whether live/emulator Firestore Admin SDK persistence should be executed.
 * Avoids real GCP network calls during offline Vitest unit/integration runs unless
 * a Firebase Emulator is explicitly targeted.
 */
export function shouldUseFirestore(): boolean {
  if (!adminDb) return false;
  if (process.env.FIRESTORE_EMULATOR_HOST) return true;
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return false;
  return Boolean(process.env.FIREBASE_PROJECT_ID);
}

/**
 * Normalizes Firestore document IDs by stripping slashes that break path resolution.
 */
export function safeDocId(...parts: string[]): string {
  return parts.map((p) => p.replace(/[^a-zA-Z0-9_.:@-]/g, '_')).join('__');
}

export async function fsGetDoc<T>(collectionName: string, docId: string): Promise<T | null> {
  if (!shouldUseFirestore() || !adminDb) return null;
  try {
    const snap = await adminDb.collection(collectionName).doc(docId).get();
    if (!snap.exists) return null;
    return snap.data() as T;
  } catch (err) {
    console.warn(`[HybridStore] fsGetDoc(${collectionName}/${docId}) fallback:`, err instanceof Error ? err.message : err);
    return null;
  }
}

export async function fsSetDoc<T extends Record<string, unknown>>(
  collectionName: string,
  docId: string,
  data: T,
  merge: boolean = true
): Promise<boolean> {
  if (!shouldUseFirestore() || !adminDb) return false;
  try {
    // Strip undefined values since Firestore rejects undefined fields unless ignoreUndefinedProperties is set
    const sanitized = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
    await adminDb.collection(collectionName).doc(docId).set(sanitized, { merge });
    return true;
  } catch (err) {
    console.warn(`[HybridStore] fsSetDoc(${collectionName}/${docId}) fallback:`, err instanceof Error ? err.message : err);
    return false;
  }
}

export async function fsDeleteDoc(collectionName: string, docId: string): Promise<boolean> {
  if (!shouldUseFirestore() || !adminDb) return false;
  try {
    await adminDb.collection(collectionName).doc(docId).delete();
    return true;
  } catch (err) {
    console.warn(`[HybridStore] fsDeleteDoc(${collectionName}/${docId}) fallback:`, err instanceof Error ? err.message : err);
    return false;
  }
}

export async function fsQuery<T>(
  collectionName: string,
  filters: Array<[string, WhereFilterOp, unknown]> = [],
  options?: { orderByField?: string; direction?: 'asc' | 'desc'; limitCount?: number }
): Promise<T[]> {
  if (!shouldUseFirestore() || !adminDb) return [];
  try {
    let q: FirebaseFirestore.Query = adminDb.collection(collectionName);
    for (const [field, op, value] of filters) {
      q = q.where(field, op, value);
    }
    if (options?.orderByField) {
      q = q.orderBy(options.orderByField, options.direction || 'desc');
    }
    if (options?.limitCount) {
      q = q.limit(options.limitCount);
    }
    const snap = await q.get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T);
  } catch (err) {
    console.warn(`[HybridStore] fsQuery(${collectionName}) fallback:`, err instanceof Error ? err.message : err);
    return [];
  }
}
