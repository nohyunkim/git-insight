import { useEffect, useRef, useState } from 'react'

function SearchForm({
  variant = 'landing',
  username,
  loading,
  periods,
  selectedDays,
  onUsernameChange,
  onPeriodChange,
  onSearch,
}) {
  const [isPeriodOpen, setIsPeriodOpen] = useState(false)
  const periodMenuRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!periodMenuRef.current?.contains(event.target)) {
        setIsPeriodOpen(false)
      }
    }

    window.addEventListener('pointerdown', handlePointerDown)
    return () => window.removeEventListener('pointerdown', handlePointerDown)
  }, [])

  const selectedPeriod = periods.find((period) => period.days === selectedDays) ?? periods[0]
  const isCompact = variant === 'compact'

  const submitSearch = () => {
    if (!username.trim()) inputRef.current?.focus()
    onSearch()
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter') {
      submitSearch()
    }
  }

  return (
    <div className={`search-card search-card-${variant}`}>
      {!isCompact ? (
        <div className="search-copy search-copy-standalone">
          <p className="search-kicker">Start With A Username</p>
          <h2 className="search-title">GitHub ID로 바로 분석</h2>
          <p className="search-subtitle">
            확인 가능한 공개 이벤트와 분석 당시 공개 저장소 언어, 추천 인사이트를 한 번에 정리합니다.
          </p>
        </div>
      ) : null}

      <div className={`search-row ${isCompact ? 'search-row-compact' : ''}`}>
        <div className="input-wrapper">
          <label className="sr-only" htmlFor="github-username">GitHub 사용자 아이디</label>
          <span className="input-prefix">github.com/</span>
          <input
            ref={inputRef}
            id="github-username"
            type="text"
            value={username}
            onChange={(event) => onUsernameChange(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="username"
          />
        </div>

        <div className="search-actions">
          <div className="period-menu" ref={periodMenuRef}>
            <button
              type="button"
              className={`period-trigger${isPeriodOpen ? ' is-open' : ''}`}
              onClick={() => setIsPeriodOpen((current) => !current)}
              aria-haspopup="listbox"
              aria-expanded={isPeriodOpen}
            >
              <span className="period-trigger-label">기간</span>
              <span className="period-trigger-value">{selectedPeriod.label}</span>
              <span className="period-caret" aria-hidden="true">
                ▾
              </span>
            </button>

            {isPeriodOpen ? (
              <div className="period-dropdown" role="listbox" aria-label="조회 기간 선택">
                {periods.map((period) => {
                  const isActive = period.days === selectedDays

                  return (
                    <button
                      key={period.days}
                      type="button"
                      className={`period-option${isActive ? ' is-active' : ''}`}
                      onClick={() => {
                        onPeriodChange(period.days)
                        setIsPeriodOpen(false)
                      }}
                      role="option"
                      aria-selected={isActive}
                    >
                      <span>{period.label}</span>
                      {isActive ? (
                        <span className="period-check" aria-hidden="true">
                          ✓
                        </span>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            className="search-submit-button"
            onClick={submitSearch}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? (
              <span className="button-loading">
                <span className="button-spinner" aria-hidden="true" />
                분석 중
              </span>
            ) : (
              '분석 시작'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export { SearchForm }
