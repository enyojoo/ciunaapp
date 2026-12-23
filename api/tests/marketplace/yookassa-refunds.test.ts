/* YooKassa refunds against a fake provider and database. No network. */
import test from "node:test"
import assert from "node:assert/strict"
import { assertRefundAmount, createRefundService } from "../../lib/marketplace/refunds"
import { ProviderError } from "../../lib/marketplace/payments"

process.env.YOOKASSA_REFUNDS_ENABLED = "true"

const ID = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"

/** A provider that keeps its refunds, answers by id, lists them in pages and honours idempotence keys. */
function world({ outcomes = ["succeeded"], refusal, row = {} }: { outcomes?: string[]; refusal?: ProviderError; row?: Record<string, unknown> } = {}) {
  const refund: any = { id: ID, order_id: "order-1", state: "pending", amount: "25.00", currency: "RUB", payment_attempt_id: "att-1", actor_id: "admin-0", ...row }
  const remote: any[] = []
  const byKey = new Map<string, any>()
  const posts: string[] = []
  const transitions: any[] = []
  const db: any = () => ({
    from: (table: string) => {
      const where: [string, unknown][] = []
      let values: Record<string, unknown> | null = null
      const q: any = {
        select: () => q,
        eq: (column: string, value: unknown) => (where.push([column, value]), q),
        update: (v: Record<string, unknown>) => ((values = v), q),
        maybeSingle: async () => {
          if (table === "marketplace_attempts") return { data: { rail: "yookassa", provider_id: "pay-1" }, error: null }
          const hit = where.every(([c, v]) => (c === "order_id" ? refund.order_id : refund[c]) === v)
          return { data: hit ? { ...refund } : null, error: null }
        },
        then: (ok: any) => {
          if (values) Object.assign(refund, values)
          return ok({ error: null })
        },
      }
      return q
    },
  })
  const provider = async (path: string, init: any = {}) => {
    if (path.startsWith("/refunds?")) {
      const start = Number(new URLSearchParams(path.split("?")[1]).get("cursor") || 0)
      return { items: remote.slice(start, start + 100), ...(start + 100 < remote.length ? { next_cursor: String(start + 100) } : {}) }
    }
    if (path === "/refunds") {
      const key = init.headers["Idempotence-Key"] as string
      assert.ok(key.length <= 64)
      posts.push(key)
      if (refusal) throw refusal
      if (byKey.has(key)) return byKey.get(key)
      const body = JSON.parse(init.body)
      const status = outcomes[Math.min(posts.length - 1, outcomes.length - 1)]!
      const made = { id: `yk-${remote.length}`, status, ...body, ...(status === "canceled" ? { cancellation_details: { party: "refund_network", reason: "rejected_by_timeout" } } : {}) }
      remote.push(made)
      byKey.set(key, made)
      return made
    }
    const one = remote.find((r) => path === `/refunds/${r.id}`)
    if (!one) throw new ProviderError(404)
    return one
  }
  const transition = async (orderId: string, action: string, actor: string | null, data: any) => {
    transitions.push({ orderId, action, actor, data })
    refund.state = "completed"
  }
  const service = createRefundService({ db, provider, transition: transition as never })
  return { run: () => service("order-1", ID, "admin-1"), confirm: service.confirmRefund, refund, remote, posts, transitions, forgetKeys: () => byKey.clear() }
}

test("refund.succeeded completes a pending refund once, using what YooKassa says", async () => {
  const w = world({ outcomes: ["pending"] })
  assert.equal((await w.run()).state, "pending")
  assert.equal(await w.confirm("yk-0"), null, "still pending at YooKassa")
  w.remote[0].status = "succeeded"
  assert.deepEqual(await w.confirm("yk-0"), { orderId: "order-1", refundId: ID })
  assert.equal(await w.confirm("yk-0"), null, "a repeated notification does nothing")
  assert.equal(w.transitions.length, 1)
  assert.equal(w.transitions[0].actor, "admin-0")
  await assert.rejects(w.confirm("yk-unknown"))
})

test("a notification for a refund that is not ours, or does not match, changes nothing", async () => {
  const w = world()
  w.remote.push({ id: "dash", status: "succeeded", payment_id: "pay-1", amount: { value: "25.00", currency: "RUB" }, description: "made in the dashboard" })
  assert.equal(await w.confirm("dash"), null)
  w.remote.push({ id: "wrong", status: "succeeded", payment_id: "pay-1", amount: { value: "24.00", currency: "RUB" }, description: `refund:${ID}` })
  await assert.rejects(w.confirm("wrong"), /REFUND_MISMATCH/)
  assert.equal(w.transitions.length, 0)
})

test("a cancelled refund keeps its reason and can be retried with a new key", async () => {
  const w = world({ outcomes: ["canceled", "succeeded"] })
  await assert.rejects(w.run(), (e: any) => e.code === "REFUND_DECLINED" && e.details.reason === "rejected_by_timeout" && e.details.party === "refund_network")
  assert.equal(w.refund.provider_cancel_reason, "rejected_by_timeout")
  assert.equal(w.refund.provider_status, "canceled")
  assert.equal((await w.run()).state, "completed")
  assert.deepEqual(w.posts, [ID, `${ID}-1`])
})

test("after the idempotence key has expired an existing refund is still found, across pages", async () => {
  const w = world({ outcomes: ["pending"] })
  for (let i = 0; i < 150; i++) w.remote.push({ id: `other-${i}`, status: "succeeded", payment_id: "pay-1", amount: { value: "1.00", currency: "RUB" }, description: "something else" })
  await w.run()
  w.forgetKeys()
  delete w.refund.provider_refund_id
  assert.equal((await w.run()).state, "pending")
  assert.equal(w.posts.length, 1)
})

test("a definite refusal from YooKassa is shown to Office; a fault is not", async () => {
  const old = world({ refusal: new ProviderError(400, "invalid_request", "Refund period expired") })
  await assert.rejects(old.run(), (e: any) => e.code === "PROVIDER_REFUND_REJECTED" && e.details.description === "Refund period expired")
  const down = world({ refusal: new ProviderError(500) })
  await assert.rejects(down.run(), /PROVIDER_REFUND_FAILED/)
})

test("partial refunds: at least 1 RUB, and nothing or at least 1 RUB left", () => {
  assert.throws(() => assertRefundAmount(0.5, 10, 0), /REFUND_BELOW_MINIMUM/)
  assert.throws(() => assertRefundAmount(9.5, 10, 0), /REFUND_REMAINDER_BELOW_MINIMUM/)
  assertRefundAmount(9, 10, 0)
  assertRefundAmount(10, 10, 0)
  assertRefundAmount(1.5, 10, 8.5)
})
