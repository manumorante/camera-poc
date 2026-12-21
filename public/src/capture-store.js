const DATABASE_NAME = 'camera-poc';
const STORE_NAME = 'captures';
const CAPTURE_KEY = 'latest';

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function accessCapture(mode, operation) {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, mode);
      const request = operation(transaction.objectStore(STORE_NAME));
      transaction.oncomplete = () => resolve(request.result ?? null);
      transaction.onabort = () => reject(transaction.error ?? new Error('Almacenamiento interrumpido.'));
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export function saveCapture(capture) {
  return accessCapture('readwrite', (store) => store.put(capture, CAPTURE_KEY));
}

/** Returns { file: File, width, height, capturedAt } or null for a future analyzer. */
export function loadCapture() {
  return accessCapture('readonly', (store) => store.get(CAPTURE_KEY));
}
