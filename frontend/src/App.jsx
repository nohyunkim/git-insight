import { useCallback, useEffect, useRef, useState } from 'react'
import { fetchGitHubFeedback, fetchGitHubInsight } from './api/github'
import {
  deleteSavedResult,
  ensureUserProfile,
  fetchSavedResults,
  getAnalysisDateKey,
  getCurrentSession,
  saveAnalysisResult,
  signInWithGoogle,
  signOutFromSupabase,
  subscribeToAuthChanges,
  updateUserNickname,
} from './lib/supabase'
import { AuthMenu } from './components/AuthMenu'
import { LandingPage } from './components/LandingPage'
import { MyPage } from './components/MyPage'
import { PolicyModal } from './components/PolicyModal'
import { ProfileCard } from './components/ProfileCard'
import { SearchForm } from './components/SearchForm'
import {
  CONTENT_LINKS,
  DEFAULT_DAYS,
  FEEDBACK_FORM_URL,
  HOW_IT_WORKS_STEPS,
  LANDING_CONTENT_SECTIONS,
  PERIOD_OPTIONS,
  POLICY_MODAL_CONTENT,
  TRANSIENT_AUTH_MESSAGES,
} from './constants/appContent'
import { buildResultUrl, readCurrentRoute, readSharedState } from './utils/appRoute'
import { ANALYSIS_TOTAL_BUDGET_MS, runAnalysisWithBudget } from './utils/analysisRequest'
import { createSearchRequestTracker } from './utils/searchRequest'
import './App.css'

const AUTH_MESSAGE_AUTO_CLEAR_VALUES = new Set([
  ...TRANSIENT_AUTH_MESSAGES,
  '결과를 저장했어요.',
  '저장한 결과를 삭제했습니다.',
])

function App() {
  const initialState = readSharedState()
  const initialStateRef = useRef(initialState)
  const initialRouteRef = useRef(readCurrentRoute())
  const initialSearchDoneRef = useRef(false)
  const latestRequestRef = useRef(createSearchRequestTracker())
  const analysisAbortRef = useRef(null)

  const [route, setRoute] = useState(readCurrentRoute())
  const [username, setUsername] = useState(initialState.username)
  const [selectedDays, setSelectedDays] = useState(initialState.days)
  const [userData, setUserData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [isExtendedWait, setIsExtendedWait] = useState(false)
  const [retryPhase, setRetryPhase] = useState('')
  const [remainingSeconds, setRemainingSeconds] = useState(null)
  const [feedbackLoading, setFeedbackLoading] = useState(false)
  const [error, setError] = useState('')
  const [policyModalKey, setPolicyModalKey] = useState('')
  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authActionLoading, setAuthActionLoading] = useState(false)
  const [authMessage, setAuthMessage] = useState('')
  const [userProfile, setUserProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileMessage, setProfileMessage] = useState('')
  const [saveLoading, setSaveLoading] = useState(false)
  const [savedResults, setSavedResults] = useState([])
  const [savedResultsLoading, setSavedResultsLoading] = useState(false)
  const [savedResultsError, setSavedResultsError] = useState('')
  const [deletingSavedResultId, setDeletingSavedResultId] = useState('')

  const activePolicy = policyModalKey ? POLICY_MODAL_CONTENT[policyModalKey] : null

  const syncFromLocation = useCallback(() => {
    const nextRoute = readCurrentRoute()
    const nextState = readSharedState()

    setRoute(nextRoute)
    setUsername(nextState.username)
    setSelectedDays(nextState.days)

    if (nextRoute === 'landing') {
      setUserData(null)
      setError('')
      setFeedbackLoading(false)
      setLoading(false)
    }

    return { nextRoute, nextState }
  }, [])

  const navigateToLanding = useCallback(() => {
    window.history.pushState({}, '', '/')
    syncFromLocation()
  }, [syncFromLocation])

  const navigateToResult = useCallback((nextUsername, nextDays, replace = false) => {
    const nextUrl = buildResultUrl(nextUsername, nextDays)
    window.history[replace ? 'replaceState' : 'pushState']({}, '', nextUrl)
    setRoute('result')
  }, [])

  const navigateToMyPage = useCallback(() => {
    window.history.pushState({}, '', '/mypage')
    setRoute('mypage')
  }, [])

  const loadSavedResults = useCallback(async (activeSession) => {
    if (!activeSession) {
      setSavedResults([])
      setSavedResultsError('')
      return
    }

    setSavedResultsLoading(true)
    setSavedResultsError('')

    try {
      const nextItems = await fetchSavedResults(activeSession)
      setSavedResults(nextItems)
    } catch (loadError) {
      setSavedResultsError(
        loadError.message ||
          '저장한 결과 목록을 불러오지 못했습니다. saved_results 테이블 구성을 확인해주세요.',
      )
    } finally {
      setSavedResultsLoading(false)
    }
  }, [])

  const loadUserProfile = useCallback(async (activeSession) => {
    if (!activeSession) {
      setUserProfile(null)
      setProfileMessage('')
      return
    }

    setProfileLoading(true)

    try {
      const nextProfile = await ensureUserProfile(activeSession)
      setUserProfile(nextProfile)
    } catch (profileError) {
      setProfileMessage(
        profileError.message ||
          '프로필 정보를 불러오지 못했습니다. profiles 테이블 설정을 확인해주세요.',
      )
    } finally {
      setProfileLoading(false)
    }
  }, [])

  const performSearch = useCallback(async (targetUsername, targetDays) => {
    const requestId = latestRequestRef.current.start()
    analysisAbortRef.current?.abort()
    const analysisController = new AbortController()
    analysisAbortRef.current = analysisController
    const deadlineAt = Date.now() + ANALYSIS_TOTAL_BUDGET_MS
    setLoading(true)
    setIsExtendedWait(false)
    setRetryPhase('')
    setRemainingSeconds(Math.ceil(ANALYSIS_TOTAL_BUDGET_MS / 1000))
    setFeedbackLoading(false)
    setError('')
    const waitTimer = window.setTimeout(() => {
      if (latestRequestRef.current.isCurrent(requestId)) {
        setIsExtendedWait(true)
      }
    }, 8000)
    const remainingTimer = window.setInterval(() => {
      if (latestRequestRef.current.isCurrent(requestId)) {
        setRemainingSeconds(Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000)))
      }
    }, 1000)

    try {
      const data = await runAnalysisWithBudget(
        ({ signal, timeout }) => fetchGitHubInsight(targetUsername, targetDays, { signal, timeout }),
        {
          signal: analysisController.signal,
          onRetryState: ({ phase }) => {
            if (latestRequestRef.current.isCurrent(requestId)) setRetryPhase(phase)
          },
        },
      )

      if (!latestRequestRef.current.isCurrent(requestId)) {
        return
      }

      setUserData(data)
      setLoading(false)
      window.clearTimeout(waitTimer)
      window.clearInterval(remainingTimer)

      if (!data.feedback_pending) {
        return
      }

      setFeedbackLoading(true)

      try {
        const feedbackData = await fetchGitHubFeedback(targetUsername, targetDays)
        if (!latestRequestRef.current.isCurrent(requestId)) {
          return
        }

        setUserData((current) => {
          if (!current || current.username !== targetUsername) {
            return current
          }

          return {
            ...current,
            feedback: feedbackData.feedback,
            feedback_source: feedbackData.feedback_source,
            feedback_meta: feedbackData.feedback_meta,
            feedback_pending: feedbackData.feedback_pending,
          }
        })
      } catch {
        if (latestRequestRef.current.isCurrent(requestId)) {
          setUserData((current) => {
            if (!current || current.username !== targetUsername) {
              return current
            }

            return {
              ...current,
              feedback_pending: false,
            }
          })
        }
      } finally {
        if (latestRequestRef.current.isCurrent(requestId)) {
          setFeedbackLoading(false)
        }
      }
    } catch (requestError) {
      if (latestRequestRef.current.isCurrent(requestId)) {
        setUserData(null)
        setError(requestError.message)
      }
    } finally {
      window.clearTimeout(waitTimer)
      window.clearInterval(remainingTimer)
      if (analysisAbortRef.current === analysisController) analysisAbortRef.current = null
      if (latestRequestRef.current.isCurrent(requestId)) {
        setLoading(false)
        setRetryPhase('')
        setRemainingSeconds(null)
      }
    }
  }, [])

  const handleSearch = useCallback(
    async (
      overrideDays = selectedDays,
      options = { navigate: true, replace: false },
    ) => {
      const normalizedUsername = username.trim()

      if (!normalizedUsername) {
        setError('GitHub 아이디를 먼저 입력해주세요.')
        setUserData(null)
        return
      }

      if (options.navigate !== false) {
        navigateToResult(normalizedUsername, overrideDays, options.replace)
      }

      await performSearch(normalizedUsername, overrideDays)
    },
    [navigateToResult, performSearch, selectedDays, username],
  )

  const handleUsernameChange = useCallback((value) => {
    setUsername(value)
    setError('')
  }, [])

  const handleGoogleLogin = useCallback(async () => {
    setAuthActionLoading(true)
    setAuthMessage('')

    try {
      await signInWithGoogle()
    } catch (loginError) {
      setAuthMessage(loginError.message || 'Google 로그인 연결에 실패했습니다.')
      setAuthActionLoading(false)
    }
  }, [])

  const handleLogout = useCallback(async () => {
    setAuthActionLoading(true)
    setAuthMessage('')

    try {
      await signOutFromSupabase()
      setSavedResults([])
      setSavedResultsError('')
      setUserProfile(null)
      setProfileMessage('')
      if (route === 'mypage') {
        navigateToLanding()
      }
    } catch (logoutError) {
      setAuthMessage(logoutError.message || '로그아웃에 실패했습니다.')
    } finally {
      setAuthActionLoading(false)
    }
  }, [navigateToLanding, route])

  const handleSaveCurrentResult = useCallback(async () => {
    if (!session) {
      setAuthMessage('로그인 후에 결과를 저장할 수 있어요.')
      return
    }

    if (!userData) {
      return
    }

    if (feedbackLoading || userData.feedback_pending) {
      setAuthMessage('AI 요약 정리가 끝난 뒤 저장할 수 있어요.')
      return
    }

    const currentUsername = (userData.username ?? '').trim().toLowerCase()
    const currentWindowDays =
      userData.stats?.activity_summary?.window_days ?? selectedDays
    const currentAnalysisDate = getAnalysisDateKey(new Date())
    const isAlreadySaved = savedResults.some((item) => {
      const savedUsername = (item.github_username ?? '').trim().toLowerCase()
      const savedWindowDays =
        item.window_days ?? item.snapshot?.stats?.activity_summary?.window_days
      const savedAnalysisDate = getAnalysisDateKey(item)

      return (
        savedUsername === currentUsername &&
        savedWindowDays === currentWindowDays &&
        savedAnalysisDate === currentAnalysisDate
      )
    })

    if (isAlreadySaved) {
      setAuthMessage('오늘 기준으로 같은 사용자와 기간 기록은 이미 저장되어 있어요.')
      return
    }

    setSaveLoading(true)
    setAuthMessage('')

    try {
      await saveAnalysisResult(session, userData)
      setAuthMessage('결과를 저장했어요.')
      await loadSavedResults(session)
    } catch (saveError) {
      setAuthMessage(saveError.message || '결과 저장에 실패했습니다.')
    } finally {
      setSaveLoading(false)
    }
  }, [
    feedbackLoading,
    loadSavedResults,
    savedResults,
    selectedDays,
    session,
    userData,
  ])

  const handleSaveNickname = useCallback(
    async (nickname) => {
      if (!session) {
        setProfileMessage('로그인 후에 닉네임을 변경할 수 있습니다.')
        return false
      }

      setProfileSaving(true)
      setProfileMessage('')

      try {
        const nextProfile = await updateUserNickname(session, nickname)
        setUserProfile(nextProfile)
        setProfileMessage('닉네임이 저장되었습니다.')
        return true
      } catch (profileError) {
        setProfileMessage(profileError.message || '닉네임을 저장하지 못했습니다.')
        return false
      } finally {
        setProfileSaving(false)
      }
    },
    [session],
  )

  const handleOpenSavedResult = useCallback(
    (savedResult) => {
      const snapshot = savedResult?.snapshot
      if (!snapshot) {
        return
      }

      const nextUsername = savedResult.github_username || snapshot.username || ''
      const nextDays =
        savedResult.window_days ||
        snapshot?.stats?.activity_summary?.window_days ||
        DEFAULT_DAYS

      setUserData(snapshot)
      setUsername(nextUsername)
      setSelectedDays(nextDays)
      setError('')
      setFeedbackLoading(false)
      navigateToResult(nextUsername, nextDays)
    },
    [navigateToResult],
  )

  const handleDeleteSavedResult = useCallback(
    async (savedResult) => {
      if (!session || !savedResult?.id) {
        return
      }

      const shouldDelete = window.confirm(
        `${savedResult.github_username} 분석 기록을 삭제할까요? 이 작업은 되돌릴 수 없습니다.`,
      )

      if (!shouldDelete) {
        return
      }

      setDeletingSavedResultId(savedResult.id)
      setSavedResultsError('')
      setAuthMessage('')

      try {
        await deleteSavedResult(session, savedResult.id)
        setSavedResults((current) => current.filter((item) => item.id !== savedResult.id))
        setAuthMessage('저장한 결과를 삭제했습니다.')
      } catch (deleteError) {
        setSavedResultsError(
          deleteError.message || '저장한 결과를 삭제하지 못했습니다.',
        )
      } finally {
        setDeletingSavedResultId('')
      }
    },
    [session],
  )

  useEffect(() => {
    const handlePopState = () => {
      const { nextRoute, nextState } = syncFromLocation()

      if (nextRoute === 'result' && nextState.username) {
        void performSearch(nextState.username, nextState.days)
      }

      if (nextRoute === 'mypage' && session) {
        void loadSavedResults(session)
      }
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [loadSavedResults, performSearch, session, syncFromLocation])

  useEffect(() => {
    if (initialSearchDoneRef.current) {
      return
    }

    initialSearchDoneRef.current = true

    if (
      initialRouteRef.current === 'result' &&
      initialStateRef.current.username
    ) {
      void performSearch(initialStateRef.current.username, initialStateRef.current.days)
    }
  }, [performSearch])

  useEffect(() => {
    let mounted = true

    const bootstrapSession = async () => {
      try {
        const currentSession = await getCurrentSession()
        if (!mounted) {
          return
        }

        setSession(currentSession)
        if (currentSession) {
          void loadUserProfile(currentSession)
        }
        if (readCurrentRoute() === 'mypage' && currentSession) {
          void loadSavedResults(currentSession)
        }
      } catch (sessionError) {
        if (mounted) {
          setAuthMessage(sessionError.message || '세션을 불러오지 못했습니다.')
        }
      } finally {
        if (mounted) {
          setAuthLoading(false)
          setAuthActionLoading(false)
        }
      }
    }

    bootstrapSession()

    const unsubscribe = subscribeToAuthChanges((nextSession) => {
      setSession(nextSession)
      setAuthLoading(false)
      setAuthActionLoading(false)

      if (nextSession) {
        void loadUserProfile(nextSession)
        void loadSavedResults(nextSession)
      } else {
        setUserProfile(null)
        setProfileMessage('')
        setSavedResults([])
        setSavedResultsError('')
      }
    })

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [loadSavedResults, loadUserProfile])

  useEffect(() => {
    if (!AUTH_MESSAGE_AUTO_CLEAR_VALUES.has(authMessage)) {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      setAuthMessage((currentMessage) =>
        AUTH_MESSAGE_AUTO_CLEAR_VALUES.has(currentMessage) ? '' : currentMessage,
      )
    }, 2200)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [authMessage])

  useEffect(() => {
    if (profileMessage !== '닉네임이 저장되었습니다.') {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      setProfileMessage((currentMessage) =>
        currentMessage === '닉네임이 저장되었습니다.' ? '' : currentMessage,
      )
    }, 2200)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [profileMessage])

  const resultSearch = (
    <SearchForm
      variant="compact"
      username={username}
      loading={loading}
      periods={PERIOD_OPTIONS}
      selectedDays={selectedDays}
      onUsernameChange={handleUsernameChange}
      onPeriodChange={(days) => {
        setSelectedDays(days)
        if (route === 'result' && username.trim()) {
          void handleSearch(days, { navigate: true, replace: true })
        }
      }}
      onSearch={() => handleSearch(selectedDays, { navigate: true, replace: true })}
    />
  )

  return (
    <main
      className={`app-shell ${
        route === 'result'
          ? 'result-shell'
          : route === 'mypage'
            ? 'mypage-shell'
            : 'landing-shell'
      }`}
    >
      {route === 'landing' ? (
        <header className="app-topbar app-topbar-landing">
          <button type="button" className="app-home-link" onClick={navigateToLanding}>
            <span className="brand-symbol" aria-hidden="true">↗</span>
            <span>Git Insight</span>
          </button>
          <nav className="topbar-nav" aria-label="주 메뉴">
            <a href="#features">기능 소개</a>
            <a href="#resources">가이드</a>
          </nav>
          <div className="app-topbar-actions">
            {authMessage ? <p className="auth-status-message">{authMessage}</p> : null}
            <AuthMenu
              session={session}
              profile={userProfile}
              loading={authLoading || authActionLoading}
              onGoogleLogin={handleGoogleLogin}
              onLogout={handleLogout}
              onNavigateToMyPage={navigateToMyPage}
            />
          </div>
        </header>
      ) : (
        <header className="app-topbar">
          <button type="button" className="app-home-link" onClick={navigateToLanding}>
            <span className="brand-symbol" aria-hidden="true">↗</span>
            <span>Git Insight</span>
          </button>
          <span className="workspace-label">{route === 'result' ? '분석 워크스페이스' : '내 워크스페이스'}</span>

          <div className="app-topbar-actions">
            {authMessage ? <p className="auth-status-message">{authMessage}</p> : null}
            <AuthMenu
              session={session}
              profile={userProfile}
              loading={authLoading || authActionLoading}
              onGoogleLogin={handleGoogleLogin}
              onLogout={handleLogout}
              onNavigateToMyPage={navigateToMyPage}
            />
          </div>
        </header>
      )}

      {route !== 'landing' ? (
        <nav className="workspace-nav" aria-label="워크스페이스 메뉴">
          <div className="workspace-nav-brand"><span className="brand-symbol" aria-hidden="true">⌁</span><span>Git Insight</span></div>
          <p className="workspace-nav-label">워크스페이스</p>
          {route === 'result' ? <span className="workspace-nav-item is-active" aria-current="page"><span aria-hidden="true">▦</span> 현재 분석</span> : null}
          <button type="button" className="workspace-nav-item" onClick={navigateToLanding}><span aria-hidden="true">＋</span> 새 분석</button>
          <button type="button" className={`workspace-nav-item${route === 'mypage' ? ' is-active' : ''}`} onClick={navigateToMyPage} aria-current={route === 'mypage' ? 'page' : undefined}>
            <span aria-hidden="true">◷</span> 저장 기록
          </button>
          <div className="workspace-nav-divider" />
          <a className="workspace-nav-item" href="/guide.html"><span aria-hidden="true">↗</span> 결과 해석 가이드</a>
          <a className="workspace-nav-item" href="/faq.html"><span aria-hidden="true">?</span> 자주 묻는 질문</a>
          <div className="workspace-nav-bottom"><button type="button" onClick={navigateToLanding}>← 새 분석 시작</button><span>공개 GitHub 데이터 분석</span></div>
        </nav>
      ) : null}

      {route === 'result' ? (
        <>
          <section className="content-panel">
            {userData ? (
              <ProfileCard
                userData={userData}
                toolbar={resultSearch}
                feedbackLoading={feedbackLoading}
                onSaveResult={handleSaveCurrentResult}
                saveLoading={saveLoading}
                canSave={Boolean(session)}
              />
            ) : (
              <>
                <section className="result-header-panel"><div><p className="empty-kicker">분석</p><h1>GitHub 활동 분석</h1><p>사용자와 조회 기간을 선택하세요.</p></div>{resultSearch}</section>
                {error ? <p className="status-message error-message" role="alert">{error}</p> : null}
                <div className="empty-state result-empty-state" role={loading ? 'status' : undefined}><span className="empty-state-mark" aria-hidden="true">⌁</span><h2>{loading ? '공개 활동을 불러오는 중입니다' : '분석할 사용자를 검색해 주세요'}</h2><p>{loading && retryPhase === 'waiting' ? `서버 응답이 불안정해 10초 뒤 한 번 더 시도합니다. 남은 시간 약 ${remainingSeconds}초.` : loading && retryPhase === 'retrying' ? `분석을 한 번 더 요청하고 있습니다. 남은 시간 약 ${remainingSeconds}초.` : loading && isExtendedWait ? `요청을 처리하는 데 시간이 더 걸리고 있습니다. 남은 시간 약 ${remainingSeconds}초.` : '공개 프로필, 이벤트, 저장소 언어와 다음에 살펴볼 작업을 한곳에서 확인할 수 있습니다.'}</p></div>
              </>
            )}
          </section>
        </>
      ) : null}

      {route === 'mypage' ? (
        <MyPage
          session={session}
          profile={userProfile}
          profileLoading={profileLoading}
          profileSaving={profileSaving}
          profileMessage={profileMessage}
          items={savedResults}
          loading={savedResultsLoading}
          error={savedResultsError}
          onRefresh={() => loadSavedResults(session)}
          onOpenResult={handleOpenSavedResult}
          onGoogleLogin={handleGoogleLogin}
          onSaveNickname={handleSaveNickname}
          onDeleteResult={handleDeleteSavedResult}
          deletingId={deletingSavedResultId}
        />
      ) : null}

      {route === 'landing' ? (
        <LandingPage
          username={username}
          loading={loading}
          periods={PERIOD_OPTIONS}
          selectedDays={selectedDays}
          onUsernameChange={handleUsernameChange}
          onPeriodChange={setSelectedDays}
          onSearch={() => handleSearch(selectedDays)}
          error={error}
          howItWorksSteps={HOW_IT_WORKS_STEPS}
          landingContentSections={LANDING_CONTENT_SECTIONS}
          contentLinks={CONTENT_LINKS}
          onOpenPolicy={setPolicyModalKey}
          feedbackFormUrl={FEEDBACK_FORM_URL}
        />
      ) : null}

      <PolicyModal policy={activePolicy} onClose={() => setPolicyModalKey('')} />
    </main>
  )
}

export default App
