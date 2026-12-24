import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { useTheme } from '../../context/ThemeContext'
import { getChartColors, baseChartFont } from '../../utils/chartTheme'
import EmptyChartState from './EmptyChartState'

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip)

export default function DifficultyDistributionChart({ distribution }) {
  const { theme } = useTheme()
  const colors = getChartColors(theme)
  const total = distribution.easy + distribution.medium + distribution.hard + distribution.expert

  if (total === 0) return <EmptyChartState label="No sessions yet" />

  const data = {
    labels: ['Easy', 'Medium', 'Hard', 'Expert'],
    datasets: [
      {
        data: [distribution.easy, distribution.medium, distribution.hard, distribution.expert],
        backgroundColor: colors.primary,
        borderRadius: 8,
        maxBarThickness: 44,
      },
    ],
  }

  const options = {
    maintainAspectRatio: false,
    plugins: { legend: { display: false }, tooltip: { titleFont: baseChartFont(), bodyFont: baseChartFont() } },
    scales: {
      x: { ticks: { color: colors.textMuted, font: baseChartFont() }, grid: { display: false } },
      y: { ticks: { color: colors.textMuted, font: baseChartFont(), precision: 0 }, grid: { color: colors.grid } },
    },
  }

  return (
    <div className="h-56">
      <Bar data={data} options={options} />
    </div>
  )
}
