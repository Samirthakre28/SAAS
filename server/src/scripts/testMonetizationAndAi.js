import '../config/env.js'
import assert from 'node:assert/strict'
import http from 'node:http'
import app from '../app.js'
import { config } from '../config/env.js'
import { connectDB, disconnectDB } from '../config/db.js'
import { AiUsage, Habit, Payment, Subscription, User } from '../models/index.js'
import { chatWithAiCoach } from '../services/aiCoach.service.js'
import {
  computeRazorpayPaymentSignature,
  computeRazorpayWebhookSignature
} from '../services/payment.service.js'
import { getUserEntitlement } from '../services/subscription.service.js'

let passed = 0
let failed = 0

const testPass = (label) => {
  passed += 1
  console.log(`  ✅ PASS: ${label}`)
}

const testFail = (label, error) => {
  failed += 1
  console.error(`  ❌ FAIL: ${label}:`, error?.message || error)
}

const extractCookie = (res) => {
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  const match = cookies.find((c) => c.startsWith('student_os_token='))
  return match ? match.split(';')[0] : ''
}

const apiCall = async (baseUrl, method, path, { cookie = '', body = undefined, headers = {} } = {}) => {
  const reqHeaders = { 'Content-Type': 'application/json', ...headers }
  if (cookie) reqHeaders.Cookie = cookie
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined
  })
  const json = await res.json().catch(() => ({}))
  return { status: res.status, body: json, res }
}

const registerUser = async (baseUrl, { username, email, displayName }) => {
  const reg = await apiCall(baseUrl, 'POST', '/api/auth/register', {
    body: { username, email, displayName, password: 'StrongPassword123!' }
  })
  assert.equal(reg.status, 201, `Register failed: ${JSON.stringify(reg.body)}`)
  return {
    userId: reg.body.data.user.id,
    cookie: extractCookie(reg.res)
  }
}

const run = async () => {
  console.log('🧪 Starting Milestone 5 Monetization & AI Coach Integration Tests...\n')

  await connectDB()
  const server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  const baseUrl = `http://127.0.0.1:${port}`

  const runSuffix = `${Date.now().toString(36)}_${Math.floor(Math.random() * 1000)}`
  const createdUserIds = []

  // Save original config values and restore cleanly in finally
  const origKeySecret = config.razorpay.keySecret
  const origWebhookSecret = config.razorpay.webhookSecret
  const origAiKey = config.ai.apiKey

  try {
    const userA = await registerUser(baseUrl, {
      username: `mon_a_${runSuffix}`.slice(0, 24),
      email: `mon_a_${runSuffix}@studentos.test`,
      displayName: 'Monetization User A'
    })
    const userB = await registerUser(baseUrl, {
      username: `mon_b_${runSuffix}`.slice(0, 24),
      email: `mon_b_${runSuffix}@studentos.test`,
      displayName: 'Monetization User B'
    })
    createdUserIds.push(userA.userId, userB.userId)
    testPass('Setup two isolated synthetic users')

    // Group 1: Plans & Amount Validation
    console.log('\n--- Group 1: Plans & Server-Side Amount Validation ---')
    try {
      const plansRes = await apiCall(baseUrl, 'GET', '/api/subscriptions/plans')
      assert.equal(plansRes.status, 200)
      const plans = plansRes.body.data.plans
      assert.equal(plans.find((p) => p.planCode === '1_month').priceInr, 99)
      assert.equal(plans.find((p) => p.planCode === '3_month').priceInr, 249)
      assert.equal(plans.find((p) => p.planCode === '6_month').priceInr, 449)

      const invalidPlan = await apiCall(baseUrl, 'POST', '/api/payments/order', {
        cookie: userA.cookie,
        body: { planCode: 'free' }
      })
      assert.equal(invalidPlan.status, 400)

      const clientAmountTamper = await apiCall(baseUrl, 'POST', '/api/payments/order', {
        cookie: userA.cookie,
        body: { planCode: '1_month', amount: 1 }
      })
      assert.equal(clientAmountTamper.status, 400)
      testPass('Plans match ₹99/₹249/₹449 and reject invalid planCode or client-supplied amount (400)')
    } catch (err) {
      testFail('Group 1 Plans', err)
    }

    // Group 2: Order Creation, Signature Verification, Ownership & Idempotency
    console.log('\n--- Group 2: Order Creation, Signature Verification & Idempotency ---')
    try {
      const orderRes = await apiCall(baseUrl, 'POST', '/api/payments/order', {
        cookie: userA.cookie,
        body: { planCode: '3_month' }
      })
      assert.equal(orderRes.status, 201)
      assert.equal(orderRes.body.data.amount, 24900)
      assert.equal(orderRes.body.data.currency, 'INR')
      const orderId = orderRes.body.data.orderId

      // Inject ephemeral in-memory test secrets for HMAC verification tests
      config.razorpay.keySecret = 'ephemeral_test_key_secret_only'
      config.razorpay.webhookSecret = 'ephemeral_test_webhook_secret_only'

      // Invalid signature rejected (400)
      const badSig = await apiCall(baseUrl, 'POST', '/api/payments/verify', {
        cookie: userA.cookie,
        body: {
          razorpayOrderId: orderId,
          razorpayPaymentId: `pay_bad_${runSuffix}`,
          razorpaySignature: '0000deadbeef'
        }
      })
      assert.equal(badSig.status, 400)

      // Cross-user verification rejected (404)
      const crossUserSig = computeRazorpayPaymentSignature(
        orderId,
        `pay_cross_${runSuffix}`,
        config.razorpay.keySecret
      )
      const crossVerify = await apiCall(baseUrl, 'POST', '/api/payments/verify', {
        cookie: userB.cookie,
        body: {
          razorpayOrderId: orderId,
          razorpayPaymentId: `pay_cross_${runSuffix}`,
          razorpaySignature: crossUserSig
        }
      })
      assert.equal(crossVerify.status, 404)

      // Valid signature activates 3-month subscription
      const payId = `pay_valid_${runSuffix}`
      const validSig = computeRazorpayPaymentSignature(orderId, payId, config.razorpay.keySecret)
      const verify1 = await apiCall(baseUrl, 'POST', '/api/payments/verify', {
        cookie: userA.cookie,
        body: {
          razorpayOrderId: orderId,
          razorpayPaymentId: payId,
          razorpaySignature: validSig
        }
      })
      assert.equal(verify1.status, 200)
      assert.equal(verify1.body.data.entitlement.isPremium, true)
      assert.equal(verify1.body.data.entitlement.planCode, '3_month')

      // Duplicate verify call is idempotent (still 1 subscription)
      const verify2 = await apiCall(baseUrl, 'POST', '/api/payments/verify', {
        cookie: userA.cookie,
        body: {
          razorpayOrderId: orderId,
          razorpayPaymentId: payId,
          razorpaySignature: validSig
        }
      })
      assert.equal(verify2.status, 200)
      assert.equal(verify2.body.data.alreadyCaptured, true)
      const subCountA = await Subscription.countDocuments({ userId: userA.userId })
      assert.equal(subCountA, 1)
      testPass('Signature verification activates 3_month pass, blocks tampering/cross-user, and is idempotent')
    } catch (err) {
      testFail('Group 2 Order & Verify', err)
    }

    // Group 3: Razorpay Webhooks (Raw Body HMAC, Duplicate, Failed, Mismatched Amount)
    console.log('\n--- Group 3: Webhook Security & Idempotency ---')
    try {
      const orderBRes = await apiCall(baseUrl, 'POST', '/api/payments/order', {
        cookie: userB.cookie,
        body: { planCode: '1_month' }
      })
      const orderBId = orderBRes.body.data.orderId

      // Invalid webhook signature -> 401
      const rawBad = JSON.stringify({ event: 'payment.captured', payload: {} })
      const badWh = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        body: rawBad,
        headers: { 'x-razorpay-signature': 'bad_sig' }
      })
      assert.equal(badWh.status, 401)

      // Mismatched amount webhook -> 400
      const rawTamper = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: `pay_wh_tamper_${runSuffix}`,
              order_id: orderBId,
              amount: 100,
              currency: 'INR'
            }
          }
        }
      })
      const sigTamper = computeRazorpayWebhookSignature(
        Buffer.from(rawTamper, 'utf8'),
        config.razorpay.webhookSecret
      )
      const tamperWh = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        body: rawTamper,
        headers: { 'x-razorpay-signature': sigTamper }
      })
      assert.equal(tamperWh.status, 400)

      // Valid webhook captures & activates User B
      const rawValid = JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: `pay_wh_ok_${runSuffix}`,
              order_id: orderBId,
              amount: 9900,
              currency: 'INR'
            }
          }
        }
      })
      const sigValid = computeRazorpayWebhookSignature(
        Buffer.from(rawValid, 'utf8'),
        config.razorpay.webhookSecret
      )
      const okWh1 = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        body: rawValid,
        headers: { 'x-razorpay-signature': sigValid }
      })
      assert.equal(okWh1.status, 200)
      assert.equal(okWh1.body.data.duplicate, false)

      // Duplicate webhook -> idempotent
      const okWh2 = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        body: rawValid,
        headers: { 'x-razorpay-signature': sigValid }
      })
      assert.equal(okWh2.status, 200)
      assert.equal(okWh2.body.data.duplicate, true)
      const entB = await getUserEntitlement(userB.userId)
      assert.equal(entB.isPremium, true)
      assert.equal(entB.planCode, '1_month')
      testPass('Webhook verifies rawBody HMAC, rejects amount tampering, and handles duplicates idempotently')

      // payment.failed webhook on a fresh order
      const orderFailRes = await apiCall(baseUrl, 'POST', '/api/payments/order', {
        cookie: userB.cookie,
        body: { planCode: '6_month' }
      })
      const rawFail = JSON.stringify({
        event: 'payment.failed',
        payload: {
          payment: {
            entity: {
              id: `pay_wh_fail_${runSuffix}`,
              order_id: orderFailRes.body.data.orderId,
              error_description: 'Insufficient funds'
            }
          }
        }
      })
      const sigFail = computeRazorpayWebhookSignature(
        Buffer.from(rawFail, 'utf8'),
        config.razorpay.webhookSecret
      )
      const failWh = await apiCall(baseUrl, 'POST', '/api/payments/webhook', {
        body: rawFail,
        headers: { 'x-razorpay-signature': sigFail }
      })
      assert.equal(failWh.status, 200)
      assert.equal(failWh.body.data.status, 'failed')
      testPass('payment.failed webhook records failed payment status cleanly')
    } catch (err) {
      testFail('Group 3 Webhooks', err)
    }

    // Group 4: Subscription Expiry & Backend Premium Entitlement Enforcement
    console.log('\n--- Group 4: Subscription Expiry & Entitlement Enforcement ---')
    try {
      // Expire User B's 1_month subscription by setting endsAt to past
      await Subscription.updateMany(
        { userId: userB.userId, status: 'active' },
        { $set: { endsAt: new Date(Date.now() - 60_000), expiryDate: new Date(Date.now() - 60_000) } }
      )
      const expiredCheck = await apiCall(baseUrl, 'GET', '/api/subscriptions/current', {
        cookie: userB.cookie
      })
      assert.equal(expiredCheck.status, 200)
      assert.equal(expiredCheck.body.data.isPremium, false)
      assert.equal(expiredCheck.body.data.planCode, 'free')

      // Free User B can create 5 active habits, blocked on 6th (403)
      for (let i = 1; i <= 5; i++) {
        const h = await apiCall(baseUrl, 'POST', '/api/habits', {
          cookie: userB.cookie,
          body: { title: `Free Habit ${i}`, scheduleType: 'daily' }
        })
        assert.equal(h.status, 201)
      }
      const habit6Free = await apiCall(baseUrl, 'POST', '/api/habits', {
        cookie: userB.cookie,
        body: { title: 'Blocked 6th Habit', scheduleType: 'daily' }
      })
      assert.equal(habit6Free.status, 403)
      assert.ok(habit6Free.body.message.includes('Free plan supports up to 5 active habits'))

      // Premium User A can create 6+ active habits (201)
      for (let i = 1; i <= 6; i++) {
        const h = await apiCall(baseUrl, 'POST', '/api/habits', {
          cookie: userA.cookie,
          body: { title: `Premium Habit ${i}`, scheduleType: 'daily' }
        })
        assert.equal(h.status, 201)
      }
      testPass('Expired pass reverts to free; 5-habit free limit enforced on backend; premium bypasses limit')
    } catch (err) {
      testFail('Group 4 Entitlements', err)
    }

    // Group 5: AI Coach Context, Provider Error Handling & Quota Enforcement
    console.log('\n--- Group 5: AI Coach Quota & Provider Error Handling ---')
    try {
      const ctxRes = await apiCall(baseUrl, 'GET', '/api/ai/coach/context', {
        cookie: userB.cookie
      })
      assert.equal(ctxRes.status, 200)
      assert.equal(ctxRes.body.data.quota.limit, 5)
      assert.equal(ctxRes.body.data.quota.used, 0)

      // Without AI_API_KEY configured, chat returns 503 and does NOT burn quota
      config.ai.apiKey = ''
      const noKeyRes = await apiCall(baseUrl, 'POST', '/api/ai/coach/chat', {
        cookie: userB.cookie,
        body: { message: 'How can I improve?' }
      })
      assert.equal(noKeyRes.status, 503)
      assert.ok(noKeyRes.body.message.includes('AI Coach provider credentials are not configured'))

      // Test quota enforcement using injected completionFn (without claiming live provider response)
      const stubCompletion = async () => ({
        provider: 'test_stub',
        model: 'stub',
        reply: 'Focus on your top 1 task first.',
        promptTokens: 20,
        completionTokens: 10
      })

      for (let i = 0; i < 5; i++) {
        const r = await chatWithAiCoach(
          userB.userId,
          { message: `Question ${i + 1}` },
          { completionFn: stubCompletion }
        )
        assert.equal(r.quota.used, i + 1)
      }

      let quotaBlocked = false
      try {
        await chatWithAiCoach(
          userB.userId,
          { message: 'Question 6 should fail' },
          { completionFn: stubCompletion }
        )
      } catch (err) {
        quotaBlocked = err.statusCode === 429 && err.details === 'AI_QUOTA_EXCEEDED'
      }
      assert.equal(quotaBlocked, true, 'Free user 6th AI Coach request must fail with 429')

      // Premium User A has 100/month limit
      const premRes = await chatWithAiCoach(
        userA.userId,
        { message: 'Premium check' },
        { completionFn: stubCompletion }
      )
      assert.equal(premRes.quota.limit, 100)
      testPass('AI Coach handles missing provider key (503) and enforces 5/month free vs 100/month premium quota')
    } catch (err) {
      testFail('Group 5 AI Coach', err)
    }
  } finally {
    config.razorpay.keySecret = origKeySecret
    config.razorpay.webhookSecret = origWebhookSecret
    config.ai.apiKey = origAiKey

    await new Promise((resolve) => server.close(resolve))
    if (createdUserIds.length > 0) {
      await Promise.all([
        AiUsage.deleteMany({ userId: { $in: createdUserIds } }),
        Payment.deleteMany({ userId: { $in: createdUserIds } }),
        Subscription.deleteMany({ userId: { $in: createdUserIds } }),
        Habit.deleteMany({ userId: { $in: createdUserIds } }),
        User.deleteMany({ _id: { $in: createdUserIds } })
      ])
    }
    await disconnectDB()
  }

  console.log(`\n========================================`)
  console.log(`MONETIZATION & AI TEST SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`)
  console.log(`========================================`)
  if (failed > 0) process.exit(1)
}

run().catch((err) => {
  console.error('❌ Unhandled test error:', err)
  process.exit(1)
})
