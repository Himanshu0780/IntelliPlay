import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'
import { Bar } from 'react-chartjs-2'
import { useTheme } from '../../context/ThemeContext'
import { getChartColors, baseChartFont } from '../../utils/chartTheme'
import EmptyChartState from './EmptyChartState'

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip)

export default function GamesByTypeBarChart({ gamesByType }) {
  const { theme } = useTheme()
  const colors = getChartColors(theme)
  const total = gamesByType.chess + gamesByType.tictactoe + gamesByType.sudoku

  if (total === 0) return <EmptyChartState label="No games played yet" />

  const data = {
    labels: ['Chess', 'Tic-Tac-Toe', 'Sudoku'],
    datasets: [
      {
        data: [gamesByType.chess, gamesByType.tictactoe, gamesByType.sudoku],
        backgroundColor: [colors.primary, colors.secondary, colors.warning],
        borderRadius: 8,
        maxBarThickness: 56,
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
