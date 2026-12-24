import { AlertCircle, Gamepad2, Trophy, XCircle, Equal, Percent, Timer, Clock, Grid3x3, Hourglass } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../components/ui/Card'
import StatCard from '../components/dashboard/StatCard'
import WinLossDoughnut from '../components/charts/WinLossDoughnut'
import GamesByTypeBarChart from '../components/charts/GamesByTypeBarChart'
import AiResponseTimeLineChart from '../components/charts/AiResponseTimeLineChart'
import SudokuPerformanceLineChart from '../components/charts/SudokuPerformanceLineChart'
import DifficultyDistributionChart from '../components/charts/DifficultyDistributionChart'
import { useStatistics } from '../hooks/useStatistics'

function formatWinRate(rate) {
  return `${Math.round((rate ?? 0) * 100)}%`
}

function formatMs(ms) {
  return ms == null ? '—' : `${Math.round(ms)}ms`
}

function formatSeconds(seconds) {
  if (seconds == null) return '—'
  const m = Math.floor(seconds / 60)
  const s = Math.round(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function ChartCard({ title, description, children }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

export default function StatisticsPage() {
  const { data, isLoading, error } = useStatistics()
  const s = data?.summary

  if (error) {
    return (
      <PageContainer>
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-14 text-center">
            <AlertCircle className="h-5 w-5 text-content-muted" />
            <p className="text-sm text-content-muted">Unable to load your statistics right now.</p>
          </CardContent>
        </Card>
      </PageContainer>
    )
  }

  return (
    <PageContainer className="space-y-8">
      <div>
        <h2 className="mb-4 font-display text-lg font-semibold text-content">Overview</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard icon={Gamepad2} label="Games Played" value={s?.games_played ?? 0} loading={isLoading} />
          <StatCard icon={Trophy} label="Wins" value={s?.wins ?? 0} loading={isLoading} />
          <StatCard icon={XCircle} label="Losses" value={s?.losses ?? 0} loading={isLoading} />
          <StatCard icon={Equal} label="Draws" value={s?.draws ?? 0} loading={isLoading} />
          <StatCard icon={Percent} label="Win Rate" value={formatWinRate(s?.win_rate)} loading={isLoading} />
          <StatCard icon={Timer} label="Avg AI Move Time" value={formatMs(s?.avg_ai_move_time_ms)} loading={isLoading} />
          <StatCard icon={Clock} label="Avg Game Duration" value={formatSeconds(s?.avg_game_duration_seconds)} loading={isLoading} />
          <StatCard icon={Grid3x3} label="Sudoku Solved" value={s?.sudoku_solved ?? 0} loading={isLoading} />
          <StatCard icon={Hourglass} label="Avg Sudoku Time" value={formatSeconds(s?.avg_sudoku_solving_time_seconds)} loading={isLoading} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Win / Loss / Draw" description="Every completed Chess and Tic-Tac-Toe game.">
          <WinLossDoughnut wins={s?.wins ?? 0} losses={s?.losses ?? 0} draws={s?.draws ?? 0} />
        </ChartCard>

        <ChartCard title="Games by Type" description="Chess, Tic-Tac-Toe, and solved Sudoku puzzles.">
          <GamesByTypeBarChart gamesByType={data?.games_by_type ?? { chess: 0, tictactoe: 0, sudoku: 0 }} />
        </ChartCard>

        <ChartCard title="AI Response Time" description="How long the AI took to respond, across your games in order.">
          <AiResponseTimeLineChart series={data?.ai_response_time_series ?? []} />
        </ChartCard>

        <ChartCard title="Sudoku Performance" description="Solving time across your completed puzzles in order.">
          <SudokuPerformanceLineChart series={data?.sudoku_performance_series ?? []} />
        </ChartCard>

        <ChartCard title="Difficulty Distribution" description="Every game and puzzle session, by difficulty.">
          <DifficultyDistributionChart distribution={data?.difficulty_distribution ?? { easy: 0, medium: 0, hard: 0, expert: 0 }} />
        </ChartCard>
      </div>
    </PageContainer>
  )
}
