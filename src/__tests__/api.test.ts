// The server client (src/lib/api.ts) against a pretend server: registration, a forgotten key
// (401), batches of 50, and "Delete my data". No network is used.

import type { WakeRecord } from "@/lib/types"

const BASE = "https://api.test"

type Call = { path: string; method: string; token: string | null; body: { wakeUps?: unknown[] } | null }

// A tiny pretend server that behaves like server/src/app.ts.
function fakeServer() {
  const calls: Call[] = []
  const tokens = new Set<string>()
  let phones = 0
  const reply = (status: number, body: unknown = null) =>
    ({ status, ok: status >= 200 && status < 300, json: async () => body }) as Response

  const fetchMock = jest.fn(async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET"
    const headers = (init.headers ?? {}) as Record<string, string>
    const token = headers.Authorization?.replace("Bearer ", "") ?? null
    const body = typeof init.body === "string" ? JSON.parse(init.body) : null
    const path = url.replace(BASE, "")
    calls.push({ path, method, token, body })

    if (method === "POST" && path === "/api/devices") {
      phones++
      const fresh = `token-${phones}-abcdefghijklmnopqrstuvwxyz`
      tokens.add(fresh)
      return reply(201, { deviceId: `phone-${phones}`, token: fresh })
    }
    if (!token || !tokens.has(token)) return reply(401, { error: "Unknown key" })
    if (method === "PUT" && path === "/api/wakeups") return reply(200, { saved: body.wakeUps.length, rejected: [] })
    if (method === "DELETE" && path === "/api/me") {
      tokens.delete(token)
      return reply(204)
    }
    if (method === "GET" && path === "/api/stats") return reply(200, { mornings: 1 })
    return reply(404)
  })
  return { calls, tokens, fetchMock, puts: () => calls.filter((c) => c.method === "PUT") }
}

const record = (i: number, extra: Partial<WakeRecord> = {}): WakeRecord => ({
  alarmId: "a1",
  finishedAt: new Date(Date.UTC(2026, 10, 1, 6, i)).toISOString(),
  seconds: 60 + i,
  ...extra,
})

let api: typeof import("@/lib/api")
let storage: typeof import("@react-native-async-storage/async-storage").default
let server: ReturnType<typeof fakeServer>

beforeEach(() => {
  // A fresh copy of api.ts (it remembers keys and running syncs in memory) and of the storage.
  jest.resetModules()
  process.env.EXPO_PUBLIC_API_URL = BASE
  server = fakeServer()
  const storageModule = require("@react-native-async-storage/async-storage")
  storage = storageModule.default ?? storageModule // the in-memory mock has no "default"
  api = require("@/lib/api")
  // After loading: Expo installs its own fetch when its modules load, so replace it afterwards.
  Object.defineProperty(globalThis, "fetch", {
    value: server.fetchMock,
    writable: true,
    configurable: true,
  })
})

describe("registration", () => {
  it("gets a key once, then sends wake-ups with it", async () => {
    await api.syncWakeUps([record(1), record(2)], [])
    expect(server.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      "POST /api/devices",
      "PUT /api/wakeups",
    ])
    expect(server.puts()[0].token).toBe([...server.tokens][0])
    expect(server.puts()[0].body?.wakeUps).toHaveLength(2)
    expect(await storage.getItem(`wake:device:${BASE}`)).toContain("phone-1")
  })

  it("doesn't send the same wake-ups twice, but does send a new sleep grade", async () => {
    await api.syncWakeUps([record(1), record(2)], [])
    await api.syncWakeUps([record(1), record(2)], [])
    expect(server.puts()).toHaveLength(1)

    await api.syncWakeUps([record(1), record(2, { sleep: 8 })], [])
    expect(server.puts()).toHaveLength(2)
    expect(server.puts()[1].body?.wakeUps).toEqual([expect.objectContaining({ sleep: 8 })])
    expect(server.calls.filter((c) => c.path === "/api/devices")).toHaveLength(1)
  })

  it("sends the wake-up check result and fills in the alarm time", async () => {
    const alarm = {
      id: "a1",
      hour: 7,
      minute: 5,
      label: "",
      days: [],
      enabled: true,
      task: "memory" as const,
      difficulty: "easy" as const,
      wakeCheck: true,
    }
    await api.syncWakeUps([record(1, { wakeCheck: "passed" })], [alarm])
    expect(server.puts()[0].body?.wakeUps?.[0]).toEqual(
      expect.objectContaining({ alarmTime: "07:05", task: "memory", wakeCheck: "passed", sleep: null }),
    )
  })

  it("keeps wake-ups for later when the server can't be reached", async () => {
    server.fetchMock.mockImplementationOnce(async () => {
      throw new Error("offline")
    })
    await api.syncWakeUps([record(1)], [])
    expect(server.puts()).toHaveLength(0)
    await api.syncWakeUps([record(1)], []) // back online
    expect(server.puts()).toHaveLength(1)
  })
})

describe("a key the server forgot (401)", () => {
  it("gets a new key and sends everything again", async () => {
    // This phone has a key from a server database that was since reset.
    await storage.setItem(
      `wake:device:${BASE}`,
      JSON.stringify({ deviceId: "phone-old", token: "old-token-abcdefghijklmnopqrstuvwxyz" }),
    )
    await storage.setItem("wake:synced:phone-old", JSON.stringify({ [record(1).finishedAt]: "61|" }))

    await api.syncWakeUps([record(1), record(2)], [])

    const puts = server.puts()
    expect(puts[0].token).toBe("old-token-abcdefghijklmnopqrstuvwxyz")
    const newToken = [...server.tokens][0]
    // After the 401 the phone registered again, and every wake-up reached the new database,
    // including the one the old database already had.
    const sentWithNewKey = puts
      .filter((p) => p.token === newToken)
      .flatMap((p) => (p.body?.wakeUps ?? []) as { finishedAt: string }[])
      .map((w) => w.finishedAt)
    expect(new Set(sentWithNewKey)).toEqual(new Set([record(1).finishedAt, record(2).finishedAt]))
    expect(await storage.getItem(`wake:device:${BASE}`)).toContain("phone-1")
  })

  it("re-sends before showing the stats", async () => {
    await api.syncWakeUps([record(1)], [])
    server.tokens.clear() // the server's database was reset
    const stats = await api.fetchStats()
    expect(stats).toEqual({ mornings: 1 })
    const lastPut = server.puts().at(-1)
    expect(lastPut?.token).toBe([...server.tokens][0])
  })
})

describe("batches", () => {
  it("sends at most 50 wake-ups per request", async () => {
    const records = Array.from({ length: 120 }, (_, i) => record(i))
    await api.syncWakeUps(records, [])
    expect(server.puts().map((p) => p.body?.wakeUps?.length)).toEqual([50, 50, 20])
  })

  it("stops after a failed batch and sends the rest next time", async () => {
    const records = Array.from({ length: 120 }, (_, i) => record(i))
    // Get the key first: right after getting a new key the app sends everything once more
    // (in case the server forgot it), which would hide the stop this test is about.
    await api.syncWakeUps([], [])
    let putCount = 0
    const normal = server.fetchMock.getMockImplementation()!
    server.fetchMock.mockImplementation(async (url, init) => {
      if (init?.method === "PUT" && ++putCount === 2) throw new Error("timeout")
      return normal(url, init)
    })
    // The second request fails before reaching the server, so only the first batch arrives.
    await api.syncWakeUps(records, [])
    expect(server.puts().map((p) => p.body?.wakeUps?.length)).toEqual([50])

    // Next time only the 70 that weren't saved are sent.
    await api.syncWakeUps(records, [])
    expect(server.puts().map((p) => p.body?.wakeUps?.length)).toEqual([50, 50, 20])
  })
})

describe("delete my data", () => {
  it("deletes on the server, forgets the key, and never sends older wake-ups again", async () => {
    await api.syncWakeUps([record(1)], [])
    await api.deleteMyData()
    expect(server.calls.at(-1)).toEqual(expect.objectContaining({ method: "DELETE", path: "/api/me" }))
    expect(await storage.getItem(`wake:device:${BASE}`)).toBeNull()
    expect(await storage.getItem("wake:syncFrom")).not.toBeNull()

    // Later: the old wake-ups are still on the phone, plus a new one.
    const fresh: WakeRecord = { alarmId: "a1", finishedAt: new Date(Date.now() + 1000).toISOString(), seconds: 30 }
    await api.syncWakeUps([record(1), record(2), fresh], [])
    const lastPut = server.puts().at(-1)
    expect(lastPut?.body?.wakeUps).toEqual([expect.objectContaining({ finishedAt: fresh.finishedAt })])
    expect(server.calls.filter((c) => c.path === "/api/devices")).toHaveLength(2) // a new key
  })

  it("throws when the server refuses, and keeps everything", async () => {
    await api.syncWakeUps([record(1)], [])
    server.fetchMock.mockImplementationOnce(async () => ({ status: 500, ok: false, json: async () => ({}) }) as Response)
    await expect(api.deleteMyData()).rejects.toThrow("500")
    expect(await storage.getItem("wake:syncFrom")).toBeNull()
    expect(await storage.getItem(`wake:device:${BASE}`)).not.toBeNull()
  })
})
