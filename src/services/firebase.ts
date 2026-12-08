import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  setLogLevel,
  doc,
  getDocFromServer,
  Firestore,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

// Suppress noisy internal @firebase/firestore WebChannel probe errors while keeping app-level error handling intact
setLogLevel("silent");

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const appCoil =
  getApps().find((a) => a.name === "tmt-coil-app") ||
  initializeApp(firebaseConfig, "tmt-coil-app");
export const appForklift =
  getApps().find((a) => a.name === "tmt-forklift-app") ||
  initializeApp(firebaseConfig, "tmt-forklift-app");

function initDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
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
          localCache: persistentLocalCache(),
          experimentalAutoDetectLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

function initCoilDb(): Firestore {
  try {
    return initializeFirestore(
      appCoil,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        appCoil,
        {
          localCache: persistentLocalCache(),
          experimentalAutoDetectLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(appCoil, firebaseConfig.firestoreDatabaseId);
    }
  }
}

function initForkliftDb(): Firestore {
  try {
    return initializeFirestore(
      appForklift,
      {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        appForklift,
        {
          localCache: persistentLocalCache(),
          experimentalAutoDetectLongPolling: true,
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(appForklift, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = initDb();
export const dbCoil = initCoilDb();
export const dbForklift = initForkliftDb();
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

  // Ignore transient network/offline/timeout/quota states so app continues operating smoothly with cache fallback
  const lowerMsg = errMsg.toLowerCase();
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


