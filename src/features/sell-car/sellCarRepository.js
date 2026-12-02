const DATABASE = 'trustcar-sell-car-demo'
let databasePromise

function database() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DATABASE, 1)
      request.onupgradeneeded = () => {
        request.result.createObjectStore('workspaces')
        request.result.createObjectStore('requests', { keyPath: 'reference' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    }).catch((error) => {
      databasePromise = undefined
      throw error
    })
  }
  return databasePromise
}

async function transact(name, mode, run) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(name, mode)
    let result
    transaction.oncomplete = () => resolve(result)
    transaction.onabort = () => reject(transaction.error)
    run(transaction.objectStore(name), (value) => { result = value })
  })
}

export function readWorkspace(owner) {
  return transact('workspaces', 'readonly', (store, setResult) => {
    const request = store.get(owner)
    request.onsuccess = () => setResult(request.result)
  })
}

export function saveWorkspace(owner, patch) {
  return transact('workspaces', 'readwrite', (store) => {
    const request = store.get(owner)
    request.onsuccess = () => store.put({ ...request.result, ...patch }, owner)
  })
}

export async function sendReference(owner, assessmentId, phone, desiredPrice) {
  const input = new TextEncoder().encode(JSON.stringify([owner, assessmentId, phone, desiredPrice]))
  const hash = await crypto.subtle.digest('SHA-256', input)
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function submitSellRequest(reference, payload, interrupt) {
  const { record, created } = await transact('requests', 'readwrite', (store, setResult) => {
    const lookup = store.get(reference)
    lookup.onsuccess = () => {
      if (lookup.result) {
        setResult({ record: lookup.result, created: false })
        return
      }
      const record = {
        ...payload,
        reference,
        code: `BX-${reference.slice(0, 14).toUpperCase()}`,
        receivedAt: new Date().toISOString(),
      }
      store.add(record)
      setResult({ record, created: true })
    }
  })

  if (created && interrupt) throw new Error('RECEIPT_INTERRUPTED')
  return { code: record.code, receivedAt: record.receivedAt }
}

export function listLocalSellRequests() {
  return transact('requests', 'readonly', (store, setResult) => {
    const request = store.getAll()
    request.onsuccess = () => setResult(request.result)
  })
}
