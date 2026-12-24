import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js'
import { Doughnut } from 'react-chartjs-2'
import { useTheme } from '../../context/ThemeContext'
import { getChartColors, baseChartFont } from '../../utils/chartTheme'
import EmptyChartState from './EmptyChartState'

ChartJS.register(ArcElement, Tooltip, Legend)

export default function WinLossDoughnut({ wins, losses, draws }) {
  const { theme } = useTheme()
  const colors = getChartColors(theme)
  const total = wins + losses + draws

  if (total === 0) return <EmptyChartState label="No games played yet" />

  const data = {
    labels: ['Wins', 'Losses', 'Draws'],
    datasets: [
      {
        data: [wins, losses, draws],
        backgroundColor: [colors.success, colors.danger, colors.textMuted],
        borderWidth: 0,
      },
    ],
  }

  const options = {
    cutout: '68%',
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: colors.textMuted, font: baseChartFont(), boxWidth: 10, padding: 16 } },
      tooltip: { titleFont: baseChartFont(), bodyFont: baseChartFont() },
    },
  }

  return (
    <div className="h-56">
      <Doughnut data={data} options={options} />
    </div>
  )
}
