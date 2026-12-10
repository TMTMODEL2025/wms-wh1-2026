import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentSingleTabManager,
  setLogLevel,
  doc,
  getDocFromServer,
  Firestore,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import { pruneStaleLocalStorageCaches } from "../utils/asyncStorageCache";

// Suppress noisy internal @firebase/firestore WebChannel probe errors while keeping app-level error handling intact
setLogLevel("silent");

// Clean orphaned firestore_targets_* / stale date caches from localStorage before Firestore boots
pruneStaleLocalStorageCaches({ removeOrphanFirestoreKeys: true });

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

function initDb(): Firestore {
  try {
    // Use IndexedDB-only single-tab cache (forceOwnership: true) so Firestore NEVER writes
    // firestore_targets_* into the 5 MB window.localStorage (which caused QuotaExceededError -> ID: b815).
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentSingleTabManager({ forceOwnership: true }),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          localCache: memoryLocalCache(),
          experimentalAutoDetectLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = initDb();
// Share a single Firebase App, Firestore instance, persistent IndexedDB cache, and WebChannel across all modules
export const appCoil = app;
export const appForklift = app;
export const dbCoil = db;
export const dbForklift = db;
export const auth = getAuth(app);

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errMsg = error instanceof Error ? error.message : String(error);
  const errCode = (error as { code?: string })?.code || "";

  // Recover cleanly from browser storage quota or transient Firestore client state issues
  const lowerMsg = errMsg.toLowerCase();
  if (
    lowerMsg.includes("quotaexceedederror") ||
    errMsg.includes("INTERNAL ASSERTION FAILED") ||
    errCode === "failed-precondition"
  ) {
    pruneStaleLocalStorageCaches({ removeOrphanFirestoreKeys: true, aggressive: true });
    console.warn("Firestore local cache/storage state recovered:", errMsg);
    return;
  }

  // Ignore transient network/offline/timeout/quota states so app continues operating smoothly with cache fallback
  if (
    errCode === "unavailable" ||
    errCode === "resource-exhausted" ||
    errCode === "deadline-exceeded" ||
    errCode === "aborted" ||
    errMsg.includes("code=unavailable") ||
    errMsg.includes("resource-exhausted") ||
    errMsg.includes("RESOURCE_EXHAUSTED") ||
    errMsg.includes("DEADLINE_EXCEEDED") ||
    errMsg.includes("Quota limit exceeded") ||
    errMsg.includes("the client is offline") ||
    errMsg.includes("Could not reach Cloud Firestore backend") ||
    lowerMsg.includes("timeout") ||
    lowerMsg.includes("timed out")
  ) {
    console.warn("Firestore transient offline/timeout/quota state:", errMsg);
    return;
  }

  const errInfo: FirestoreErrorInfo = {
    error: errMsg,
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Initial connection test (runs once per browser session to avoid redundant read quota on page refresh)
async function testConnection() {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      if (window.sessionStorage.getItem("tmt_firestore_conn_tested") === "1") {
        return;
      }
      window.sessionStorage.setItem("tmt_firestore_conn_tested", "1");
    }
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.warn("Please check your Firebase configuration or network connection.");
    }
  }
}
testConnection();


