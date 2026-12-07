import assert from 'node:assert/strict'
import test from 'node:test'
import axios from 'axios'
import { ANALYSIS_TIMEOUT_MS, fetchGitHubInsight } from './github.js'

test('a slow mock analysis response succeeds with the extended timeout', async () => {
  const originalAdapter = axios.defaults.adapter
  let callCount = 0
  axios.defaults.adapter = async (config) => {
    callCount += 1
    assert.equal(config.timeout, ANALYSIS_TIMEOUT_MS)
    await new Promise((resolve) => setTimeout(resolve, 25))
    return { data: { status: 'success' }, status: 200, statusText: 'OK', headers: {}, config }
  }
  try {
    assert.deepEqual(await fetchGitHubInsight('example', 30), { status: 'success' })
    assert.equal(callCount, 1)
  } finally {
    axios.defaults.adapter = originalAdapter
  }
})

test('timeout is typed and does not start a second analysis request', async () => {
  const originalAdapter = axios.defaults.adapter
  let callCount = 0
  axios.defaults.adapter = async () => {
    callCount += 1
    throw Object.assign(new Error('timed out'), { code: 'ECONNABORTED' })
  }
  try {
    await assert.rejects(fetchGitHubInsight('example', 30), (error) => {
      assert.equal(error.kind, 'timeout')
      assert.equal(error.status, null)
      return true
    })
    assert.equal(callCount, 1)
  } finally {
    axios.defaults.adapter = originalAdapter
  }
})

test('HTTP 401, 403 and 429 retain their status for retry decisions', async () => {
  const originalAdapter = axios.defaults.adapter
  let status = 403
  axios.defaults.adapter = async (config) => {
    const response = {
      data: { detail: 'Request limited' },
      status,
      statusText: 'Limited',
      headers: {},
      config,
    }
    throw new axios.AxiosError('Request limited', 'ERR_BAD_RESPONSE', config, null, response)
  }
  try {
    for (status of [401, 403, 429]) {
      await assert.rejects(fetchGitHubInsight('example', 30), (error) => {
        assert.equal(error.kind, 'http')
        assert.equal(error.status, status)
        if (status === 401) assert.match(error.message, /인증/)
        if (status === 429) assert.match(error.message, /요청 한도/)
        return true
      })
    }
  } finally {
    axios.defaults.adapter = originalAdapter
  }
})
