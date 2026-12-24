import { Chart as ChartJS, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { useTheme } from '../../context/ThemeContext'
import { getChartColors, baseChartFont } from '../../utils/chartTheme'
import EmptyChartState from './EmptyChartState'

ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler)

function formatSeconds(totalSeconds) {
  const m = Math.floor(totalSeconds / 60)
  const s = Math.round(totalSeconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function SudokuPerformanceLineChart({ series }) {
  const { theme } = useTheme()
  const colors = getChartColors(theme)

  if (series.length === 0) return <EmptyChartState label="No solved puzzles yet" />

  const data = {
    labels: series.map((_, i) => `Puzzle ${i + 1}`),
    datasets: [
      {
        data: series.map((p) => p.solving_time_seconds),
        borderColor: colors.secondary,
        backgroundColor: `${colors.secondary}22`,
        pointRadius: series.length > 30 ? 0 : 3,
        pointBackgroundColor: colors.secondary,
        fill: true,
        tension: 0.35,
      },
    ],
  }

  const options = {
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        titleFont: baseChartFont(),
        bodyFont: baseChartFont(),
        callbacks: { label: (ctx) => formatSeconds(ctx.parsed.y) },
      },
    },
    scales: {
      x: { ticks: { color: colors.textMuted, font: baseChartFont(), maxTicksLimit: 8 }, grid: { display: false } },
      y: { ticks: { color: colors.textMuted, font: baseChartFont(), callback: (v) => formatSeconds(v) }, grid: { color: colors.grid } },
    },
  }

  return (
    <div className="h-56">
      <Line data={data} options={options} />
    </div>
  )
}
