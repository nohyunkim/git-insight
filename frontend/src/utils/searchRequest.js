export function createSearchRequestTracker() {
  let latestId = 0

  return {
    start() {
      latestId += 1
      return latestId
    },
    isCurrent(requestId) {
      return requestId === latestId
    },
  }
}

export function shouldRetryAnalysisRequest(error) {
  return error?.kind === 'http' && error?.status === 503
}
