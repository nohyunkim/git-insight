import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

const CHART_COLORS = ['#0f9488', '#376f70', '#e4a14d', '#8d9da0', '#c8d2d1']

function formatEventTick(name) {
  const labels = {
    PushEvent: 'Push',
    PullRequestEvent: 'PR',
    IssuesEvent: 'Issue',
    CreateEvent: 'Create',
    WatchEvent: 'Watch',
  }
  return labels[name] ?? String(name).replace(/Event$/, '').slice(0, 8)
}

function ChartTooltip({ active, payload }) {
  if (!active || !payload?.length) {
    return null
  }

  const [{ name, value }] = payload

  return (
    <div className="chart-tooltip">
      <p>{name}</p>
      <strong>{value}</strong>
    </div>
  )
}

function LanguageChart({ languages }) {
  if (!languages.length) {
    return <div className="chart-empty-state"><strong>언어 데이터 없음</strong><p>공개 저장소에서 확인 가능한 대표 언어가 없습니다.</p></div>
  }

  return (
    <div className="chart-frame">
      <div className="language-chart-plot"><ResponsiveContainer width="100%" height="100%" minWidth={0} minHeight={0} initialDimension={{ width: 220, height: 205 }}>
        <PieChart>
          <Pie
            data={languages}
            dataKey="value"
            nameKey="name"
            innerRadius={58}
            outerRadius={82}
            paddingAngle={3}
            isAnimationActive={false}
          >
            {languages.map((entry, index) => (
              <Cell
                key={entry.name}
                fill={CHART_COLORS[index % CHART_COLORS.length]}
              />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltip />} />
        </PieChart>
      </ResponsiveContainer></div>

      <ul className="legend-list">
        {languages.map((entry, index) => (
          <li key={entry.name}>
            <span
              className="legend-dot"
              style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
            />
            <span>{entry.name}</span>
            <strong>{entry.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ActivityChart({ events }) {
  if (!events.length) {
    return <div className="chart-empty-state"><strong>공개 이벤트 없음</strong><p>조회 가능한 기간에 표시할 활동 이벤트가 없습니다.</p></div>
  }

  return (
    <div className="chart-frame chart-frame-activity">
      <ResponsiveContainer width="100%" height={260} initialDimension={{ width: 400, height: 260 }}>
        <BarChart data={events} margin={{ top: 20, right: 8, left: -20, bottom: 8 }}>
          <CartesianGrid stroke="#e2e8f0" vertical={false} />
          <XAxis
            dataKey="name"
            interval={0}
            tickFormatter={formatEventTick}
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#64748b', fontSize: 11 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tick={{ fill: '#64748b', fontSize: 11 }}
          />
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ fill: 'rgba(15, 148, 136, 0.07)' }}
          />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} fill="#0f9488" maxBarSize={66} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export { ActivityChart, LanguageChart }
