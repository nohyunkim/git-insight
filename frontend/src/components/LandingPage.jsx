import { SearchForm } from './SearchForm'

export function LandingPage({
  username,
  loading,
  periods,
  selectedDays,
  onUsernameChange,
  onPeriodChange,
  onSearch,
  error,
  howItWorksSteps,
  landingContentSections,
  contentLinks,
  onOpenPolicy,
  feedbackFormUrl,
}) {
  return (
    <>
      <section className="landing-hero" id="top">
        <div className="landing-hero-copy">
          <p className="landing-kicker"><span className="kicker-mark" /> GitHub 개발 활동 분석</p>
          <h1>숫자 너머의<br /><em>개발 흐름을 읽다.</em></h1>
          <p className="landing-subtitle">공개 프로필과 저장소, 이벤트 기록을 하나의 분석 화면으로 정리합니다. 무엇을 해왔고 다음에 무엇을 보완할지 명확하게 확인하세요.</p>
          <div className="landing-search-block">
            <div className="landing-search-label"><span>바로 분석하기</span><span>01 / GitHub 사용자</span></div>
            <SearchForm variant="landing" username={username} loading={loading} periods={periods} selectedDays={selectedDays} onUsernameChange={onUsernameChange} onPeriodChange={onPeriodChange} onSearch={onSearch} />
            {error ? <p className="status-message error-message landing-error" role="alert">{error}</p> : null}
            <p className="landing-hero-note">로그인 없이 시작할 수 있습니다. 공개 GitHub 데이터만 조회합니다.</p>
          </div>
        </div>
        <div className="product-preview" aria-label="Git Insight 제품 화면 구성 예시">
          <div className="preview-sidebar" aria-hidden="true"><span className="preview-mark">↗</span><span className="preview-side-line is-on" /><span className="preview-side-line" /><span className="preview-side-line short" /><span className="preview-side-bottom" /></div>
          <div className="preview-workspace">
            <div className="preview-toolbar"><span>분석 개요</span><span className="preview-toolbar-pill">제품 화면 예시</span></div>
            <div className="preview-profile"><span className="preview-avatar">@</span><div><small>GITHUB PROFILE</small><strong>검색한 개발자의 활동을 한눈에</strong><span>공개 프로필 · 이벤트 · 저장소</span></div></div>
            <div className="preview-section-rail"><span>활동 지표</span><span>이벤트와 언어</span><span>AI 인사이트</span></div>
            <div className="preview-analysis-grid">
              <div className="preview-activity-visual">
                <div className="preview-panel-heading"><strong>활동의 흐름</strong><span>Git 기록을 읽는 방식</span></div>
                <svg className="preview-branch-graphic" viewBox="0 0 360 154" fill="none" aria-hidden="true"><path d="M26 118H122C145 118 149 76 179 76H330" stroke="#D8E6E3" strokeWidth="2"/><path d="M26 76H124C150 76 153 32 185 32H330" stroke="#0F9488" strokeWidth="3"/><path d="M26 118H206C233 118 236 118 261 118H330" stroke="#E4A14D" strokeWidth="2"/><circle cx="43" cy="76" r="6" fill="#0F9488"/><circle cx="138" cy="76" r="6" fill="#0F9488"/><circle cx="231" cy="32" r="6" fill="#0F9488"/><circle cx="321" cy="32" r="6" fill="#0F9488"/><circle cx="77" cy="118" r="5" fill="#E4A14D"/><circle cx="211" cy="118" r="5" fill="#E4A14D"/><circle cx="310" cy="118" r="5" fill="#E4A14D"/></svg>
                <p>공개 이벤트를 유형과 기간의 맥락에서 살펴봅니다.</p>
              </div>
              <div className="preview-insight-list"><div><span>01 / 분포</span><strong>어떤 언어와 활동이 보이나요?</strong><p>공개 저장소와 이벤트를 구분해 보여줍니다.</p></div><div><span>02 / 해석</span><strong>다음에는 무엇을 볼까요?</strong><p>강점과 보완점을 읽기 쉽게 정리합니다.</p></div></div>
            </div>
            <p className="preview-footnote">실제 수치와 인사이트는 GitHub 아이디 검색 후 표시됩니다.</p>
          </div>
        </div>
      </section>

      <section className="landing-capabilities" id="features">
        <div className="section-index"><span>01</span><span>분석 흐름</span></div>
        <div className="landing-section-heading"><h2>흩어진 기록을<br />하나의 맥락으로.</h2><p>숫자를 확인하는 데서 끝나지 않고, 공개 기록이 어떤 개발 흐름을 보여주는지 함께 읽습니다.</p></div>
        <div className="landing-step-grid">{howItWorksSteps.map((item) => <article key={item.step} className="landing-step-row"><span className="landing-step-number">{item.step}</span><div><h3>{item.title}</h3><p>{item.description}</p></div><span className="landing-step-arrow" aria-hidden="true">↗</span></article>)}</div>
      </section>

      <section className="landing-context">
        <div className="section-index"><span>02</span><span>데이터의 맥락</span></div>
        <div className="landing-section-heading"><h2>보이는 데이터의 범위를<br />먼저 분명하게.</h2><p>GitHub 공개 기록의 관측 기간과 한계를 함께 안내합니다.</p></div>
        <div className="editorial-grid">{landingContentSections.map((section) => <article key={section.title} className="editorial-row"><div className="editorial-row-title"><p className="editorial-kicker">{section.kicker}</p><h3>{section.title}</h3><p className="editorial-summary">{section.summary}</p></div><div><ul className="editorial-points">{section.points.map((point) => <li key={point}>{point}</li>)}</ul><div className="editorial-tags">{section.tags.map((tag) => <span key={tag} className="editorial-tag">{tag}</span>)}</div></div></article>)}</div>
      </section>

      <section className="landing-resources" id="resources">
        <div className="section-index"><span>03</span><span>가이드</span></div>
        <div className="landing-section-heading"><h2>결과를 더 깊이 읽는 방법</h2><p>분석 결과를 해석하고 공개 프로필을 정리하는 데 필요한 기존 가이드입니다.</p></div>
        <div className="content-link-grid">{contentLinks.map((item, index) => <a key={item.href} href={item.href} className="content-link-row"><span className="content-link-index">0{index + 1}</span><div><h3>{item.title}</h3><p>{item.description}</p></div><span className="content-link-arrow" aria-hidden="true">↗</span></a>)}</div>
      </section>

      <footer className="landing-footer"><div className="footer-brand"><strong><span className="footer-brand-mark">⌁</span> Git Insight</strong><span>개발 활동을 더 정확하게 읽는 방법</span></div><nav className="landing-footer-links" aria-label="정책 및 안내 링크"><button type="button" onClick={() => onOpenPolicy('about')}>서비스 소개</button><button type="button" onClick={() => onOpenPolicy('guide')}>결과 해석 가이드</button><button type="button" onClick={() => onOpenPolicy('faq')}>자주 묻는 질문</button><button type="button" onClick={() => onOpenPolicy('privacy')}>개인정보처리방침</button><button type="button" onClick={() => onOpenPolicy('terms')}>이용약관</button><a href={feedbackFormUrl} target="_blank" rel="noreferrer">문의 및 오류 제보</a></nav><p>© 2026 Git Insight</p></footer>
    </>
  )
}
