import axios from 'axios'

const API_BASE_URL =
  import.meta.env?.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'

export const ANALYSIS_TIMEOUT_MS = 90000

function toUserFacingError(error, fallbackMessage, { analysis = false } = {}) {
  const serverMessage = error.response?.data?.detail
  const statusCode = error.response?.status
  const isTimeout = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
  let message = fallbackMessage

  if (analysis && statusCode === 401) {
    message = 'GitHub 인증에 실패했습니다. 서버 토큰 설정을 확인해주세요.'
  } else if (analysis && statusCode === 429) {
    message = 'GitHub API 요청 한도에 도달했습니다. 잠시 뒤 다시 시도해주세요.'
  } else if (serverMessage) {
    message = serverMessage
  } else if (statusCode === 403) {
    message = 'GitHub API 요청이 제한되었습니다. 서버 토큰 설정이나 요청 한도를 확인해주세요.'
  } else if (statusCode === 503) {
    message = '서버 응답이 잠시 불안정합니다. 조금 뒤 다시 시도해주세요.'
  } else if (analysis && statusCode >= 500) {
    message = '분석 서버에서 오류가 발생했습니다. 잠시 뒤 다시 시도해주세요.'
  } else if (isTimeout) {
    message = analysis
      ? '응답 시간이 초과됐습니다. 잠시 뒤 다시 시도해주세요.'
      : '응답이 오래 걸리고 있습니다. 잠시 뒤 다시 시도해주세요.'
  } else if (analysis && !statusCode) {
    message = '분석 서버에 연결하지 못했습니다. 네트워크 연결을 확인한 뒤 다시 시도해주세요.'
  }

  const userError = new Error(message)
  userError.status = statusCode ?? null
  userError.kind = statusCode ? 'http' : isTimeout ? 'timeout' : 'network'
  return userError
}

export async function fetchGitHubInsight(username, days, { signal, timeout = ANALYSIS_TIMEOUT_MS } = {}) {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/api/analyze/${encodeURIComponent(username)}`,
      {
        params: { days },
        timeout,
        signal,
      },
    )

    return response.data
  } catch (error) {
    throw toUserFacingError(
      error,
      '분석 정보를 불러오지 못했습니다. 백엔드 서버 상태와 GitHub 토큰 설정을 확인해주세요.',
      { analysis: true },
    )
  }
}

export async function fetchGitHubFeedback(username, days) {
  try {
    const response = await axios.get(
      `${API_BASE_URL}/api/feedback/${encodeURIComponent(username)}`,
      {
        params: { days },
        timeout: 20000,
      },
    )

    return response.data
  } catch (error) {
    throw toUserFacingError(error, 'AI 요약을 불러오지 못했습니다.')
  }
}

export async function fetchGitHubComparison(currentSnapshot, previousSnapshot) {
  try {
    const response = await axios.post(
      `${API_BASE_URL}/api/compare-feedback`,
      {
        current_snapshot: currentSnapshot,
        previous_snapshot: previousSnapshot,
      },
      {
        timeout: 20000,
      },
    )

    return response.data
  } catch (error) {
    throw toUserFacingError(error, '이전 기록 비교 피드백을 불러오지 못했습니다.')
  }
}
