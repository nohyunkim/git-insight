import { useEffect, useId, useRef, useState } from 'react'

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
  const periodTriggerRef = useRef(null)
  const periodOptionRefs = useRef([])
  const pendingFocusIndexRef = useRef(null)
  const inputRef = useRef(null)
  const periodListId = useId()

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

  useEffect(() => {
    if (!isPeriodOpen) return
    const selectedIndex = periods.findIndex((period) => period.days === selectedDays)
    const focusIndex = pendingFocusIndexRef.current ?? Math.max(0, selectedIndex)
    pendingFocusIndexRef.current = null
    periodOptionRefs.current[focusIndex]?.focus()
  }, [isPeriodOpen, periods, selectedDays])

  const closePeriodMenu = (restoreFocus = false) => {
    setIsPeriodOpen(false)
    if (restoreFocus) periodTriggerRef.current?.focus()
  }

  const selectPeriod = (days) => {
    onPeriodChange(days)
    closePeriodMenu(true)
  }

  const handlePeriodTriggerKeyDown = (event) => {
    if (event.key === 'Escape' && isPeriodOpen) {
      event.preventDefault()
      closePeriodMenu(true)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const selectedIndex = Math.max(0, periods.findIndex((period) => period.days === selectedDays))
      pendingFocusIndexRef.current =
        (selectedIndex + (event.key === 'ArrowDown' ? 1 : periods.length - 1)) % periods.length
      setIsPeriodOpen(true)
    }
  }

  const handlePeriodOptionKeyDown = (event, index, days) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closePeriodMenu(true)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const nextIndex = (index + (event.key === 'ArrowDown' ? 1 : periods.length - 1)) % periods.length
      periodOptionRefs.current[nextIndex]?.focus()
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      periodOptionRefs.current[event.key === 'Home' ? 0 : periods.length - 1]?.focus()
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectPeriod(days)
    }
  }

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
          <div className="period-menu" ref={periodMenuRef} onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) closePeriodMenu()
          }}>
            <button
              ref={periodTriggerRef}
              type="button"
              className={`period-trigger${isPeriodOpen ? ' is-open' : ''}`}
              onClick={() => setIsPeriodOpen((current) => !current)}
              onKeyDown={handlePeriodTriggerKeyDown}
              aria-haspopup="listbox"
              aria-expanded={isPeriodOpen}
              aria-controls={periodListId}
            >
              <span className="period-trigger-label">기간</span>
              <span className="period-trigger-value">{selectedPeriod.label}</span>
              <span className="period-caret" aria-hidden="true">
                ▾
              </span>
            </button>

            {isPeriodOpen ? (
              <div id={periodListId} className="period-dropdown" role="listbox" aria-label="조회 기간 선택">
                {periods.map((period, index) => {
                  const isActive = period.days === selectedDays

                  return (
                    <button
                      ref={(element) => { periodOptionRefs.current[index] = element }}
                      key={period.days}
                      type="button"
                      className={`period-option${isActive ? ' is-active' : ''}`}
                      onClick={() => selectPeriod(period.days)}
                      onKeyDown={(event) => handlePeriodOptionKeyDown(event, index, period.days)}
                      role="option"
                      aria-selected={isActive}
                      tabIndex={-1}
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
