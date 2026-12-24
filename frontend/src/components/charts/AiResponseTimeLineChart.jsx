import { Chart as ChartJS, LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler } from 'chart.js'
import { Line } from 'react-chartjs-2'
import { useTheme } from '../../context/ThemeContext'
import { getChartColors, baseChartFont } from '../../utils/chartTheme'
import EmptyChartState from './EmptyChartState'

ChartJS.register(LineElement, PointElement, CategoryScale, LinearScale, Tooltip, Filler)

export default function AiResponseTimeLineChart({ series }) {
  const { theme } = useTheme()
  const colors = getChartColors(theme)

  if (series.length === 0) return <EmptyChartState label="No AI games yet" />

  const data = {
    labels: series.map((_, i) => `Game ${i + 1}`),
    datasets: [
      {
        data: series.map((p) => p.avg_move_time_ms),
        borderColor: colors.primary,
        backgroundColor: `${colors.primary}22`,
        pointRadius: series.length > 30 ? 0 : 3,
        pointBackgroundColor: colors.primary,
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
        callbacks: { label: (ctx) => `${Math.round(ctx.parsed.y)}ms` },
      },
    },
    scales: {
      x: { ticks: { color: colors.textMuted, font: baseChartFont(), maxTicksLimit: 8 }, grid: { display: false } },
      y: { ticks: { color: colors.textMuted, font: baseChartFont(), callback: (v) => `${v}ms` }, grid: { color: colors.grid } },
    },
  }

  return (
    <div className="h-56">
      <Line data={data} options={options} />
    </div>
  )
}
