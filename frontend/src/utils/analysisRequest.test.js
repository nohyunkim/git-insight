import assert from 'node:assert/strict'
import test from 'node:test'
import { runAnalysisWithBudget } from './analysisRequest.js'

const unavailable = () => Object.assign(new Error('unavailable'), { kind: 'http', status: 503 })

test('503 gets one retry within a shared 120 second budget', async () => {
  let time = 0
  let calls = 0
  const timeouts = []
  const phases = []
  const result = await runAnalysisWithBudget(
    async ({ timeout }) => {
      calls += 1
      timeouts.push(timeout)
      if (calls === 1) {
        time = 85000
        throw unavailable()
      }
      return { status: 'success' }
    },
    {
      now: () => time,
      wait: async (ms) => { time += ms },
      onRetryState: ({ phase }) => phases.push(phase),
    },
  )
  assert.deepEqual(result, { status: 'success' })
  assert.equal(calls, 2)
  assert.deepEqual(timeouts, [90000, 25000])
  assert.deepEqual(phases, ['waiting', 'retrying'])
})

test('a late 503 skips retry when less than 30 seconds remain', async () => {
  let calls = 0
  let time = 0
  await assert.rejects(
    runAnalysisWithBudget(async () => {
      calls += 1
      time = 95000
      throw unavailable()
    }, { now: () => time }),
    { status: 503 },
  )
  assert.equal(calls, 1)
})

test('timeout, authentication and rate limit failures are never retried', async () => {
  for (const error of [
    { kind: 'timeout', status: null },
    { kind: 'http', status: 401 },
    { kind: 'http', status: 403 },
    { kind: 'http', status: 429 },
  ]) {
    let calls = 0
    await assert.rejects(runAnalysisWithBudget(async () => {
      calls += 1
      throw Object.assign(new Error('failed'), error)
    }))
    assert.equal(calls, 1)
  }
})

test('budget expiration aborts an in-flight request', async () => {
  let aborted = false
  await assert.rejects(
    runAnalysisWithBudget(({ signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        aborted = true
        reject(new Error('canceled'))
      }, { once: true })
    }), { budgetMs: 25, attemptTimeoutMs: 90 }),
    { kind: 'budget-timeout' },
  )
  assert.equal(aborted, true)
})

test('a new search cancels the retry wait before another request begins', async () => {
  const controller = new AbortController()
  let calls = 0
  await assert.rejects(runAnalysisWithBudget(async () => {
    calls += 1
    throw unavailable()
  }, {
    signal: controller.signal,
    onRetryState: () => controller.abort(),
  }))
  assert.equal(calls, 1)
})
