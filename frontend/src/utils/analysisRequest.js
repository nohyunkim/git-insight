import { shouldRetryAnalysisRequest } from './searchRequest.js'

export const ANALYSIS_TOTAL_BUDGET_MS = 120000
export const ANALYSIS_RETRY_WAIT_MS = 10000
const MIN_RETRY_REQUEST_MS = 20000

function waitForRetry(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error('분석 요청이 취소됐습니다.'))
      return
    }
    const onAbort = () => {
      clearTimeout(timer)
      reject(new Error('분석 요청이 취소됐습니다.'))
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

export async function runAnalysisWithBudget(
  fetchAnalysis,
  {
    signal,
    onRetryState,
    now = Date.now,
    budgetMs = ANALYSIS_TOTAL_BUDGET_MS,
    attemptTimeoutMs = 90000,
    retryWaitMs = ANALYSIS_RETRY_WAIT_MS,
    minimumRetryMs = MIN_RETRY_REQUEST_MS,
    wait = waitForRetry,
  } = {},
) {
  const deadline = now() + budgetMs
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (signal?.aborted) cancel()
  else signal?.addEventListener('abort', cancel, { once: true })

  let budgetExpired = false
  const budgetTimer = setTimeout(() => {
    budgetExpired = true
    controller.abort()
  }, budgetMs)

  const requestOnce = () => {
    const remainingMs = Math.max(1, deadline - now())
    return fetchAnalysis({
      signal: controller.signal,
      timeout: Math.min(attemptTimeoutMs, remainingMs),
    })
  }

  try {
    try {
      return await requestOnce()
    } catch (firstError) {
      if (controller.signal.aborted || !shouldRetryAnalysisRequest(firstError)) {
        throw firstError
      }
      const remainingMs = deadline - now()
      if (remainingMs < retryWaitMs + minimumRetryMs) {
        throw firstError
      }
      onRetryState?.({ phase: 'waiting', remainingMs })
      await wait(retryWaitMs, controller.signal)
      if (controller.signal.aborted) throw firstError
      onRetryState?.({ phase: 'retrying', remainingMs: deadline - now() })
      return await requestOnce()
    }
  } catch (error) {
    if (budgetExpired) {
      const budgetError = new Error('분석 요청이 120초를 넘었습니다. 잠시 뒤 다시 시도해주세요.')
      budgetError.kind = 'budget-timeout'
      throw budgetError
    }
    throw error
  } finally {
    clearTimeout(budgetTimer)
    signal?.removeEventListener('abort', cancel)
  }
}
