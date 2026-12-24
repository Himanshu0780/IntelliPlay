import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Crown, Hash, Grid3x3, ArrowRight, Gamepad2, Trophy, XCircle, Equal, Percent, AlertCircle } from 'lucide-react'
import PageContainer from '../components/layout/PageContainer'
import SearchTreePattern from '../components/common/SearchTreePattern'
import { Card, CardContent } from '../components/ui/Card'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import StatCard from '../components/dashboard/StatCard'
import AIPerformancePanel from '../components/dashboard/AIPerformancePanel'
import RecentGamesList from '../components/dashboard/RecentGamesList'
import RecentSudokuList from '../components/dashboard/RecentSudokuList'
import { useAuth } from '../context/AuthContext'
import { useDashboard } from '../hooks/useDashboard'

const GAMES = [
  {
    to: '/chess',
    label: 'Chess AI',
    description: 'Play a Minimax and Alpha-Beta engine with a real heuristic evaluator.',
    icon: Crown,
    difficulty: 'Easy · Medium · Hard',
  },
  {
    to: '/tictactoe',
    label: 'Tic-Tac-Toe',
    description: 'Face a Minimax opponent — unbeatable at the top difficulty.',
    icon: Hash,
    difficulty: 'Easy · Medium · Hard',
  },
  {
    to: '/sudoku',
    label: 'Sudoku',
    description: 'Generate, solve, and step through a CSP backtracking solver.',
    icon: Grid3x3,
    difficulty: 'Easy · Medium · Hard · Expert',
  },
]

function formatWinRate(rate) {
  return `${Math.round((rate ?? 0) * 100)}%`
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { data, isLoading, error } = useDashboard()
  const stats = data?.statistics

  return (
    <PageContainer className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface/60 p-8 sm:p-10">
        <SearchTreePattern className="pointer-events-none absolute -right-6 -top-4 h-auto w-[420px] opacity-[0.35] sm:w-[560px]" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-surface/60 via-surface/10 to-transparent" />

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative max-w-xl"
        >
          <Badge variant="primary">AI-Powered Gaming Suite</Badge>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-content sm:text-3xl">
            Welcome back, {user?.username ?? 'Player'} 👋
          </h1>
          <p className="mt-2 text-sm text-content-muted sm:text-base">Ready to challenge your mind today?</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/chess">
              <Button variant="primary">
                Play Chess <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/sudoku">
              <Button variant="secondary">Solve Sudoku</Button>
            </Link>
          </div>
        </motion.div>
      </div>

      <div>
        <h2 className="mb-4 font-display text-lg font-semibold text-content">Quick Play</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((game, i) => (
            <motion.div
              key={game.to}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: i * 0.06 }}
              whileHover={{ y: -4 }}
            >
              <Card className="group relative h-full overflow-hidden">
                <div className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-primary/10 blur-2xl transition-opacity duration-300 group-hover:opacity-80" />
                <CardContent className="relative flex h-full flex-col">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-secondary/20">
                    <game.icon className="h-5 w-5 text-primary" strokeWidth={1.75} />
                  </div>
                  <h3 className="mt-4 font-display font-semibold text-content">{game.label}</h3>
                  <p className="mt-1 flex-1 text-sm text-content-muted">{game.description}</p>
                  <Badge className="mt-4 w-fit">{game.difficulty}</Badge>
                  <Link to={game.to} className="mt-4 block">
                    <Button variant="secondary" size="sm" className="w-full">
                      Play <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-4 font-display text-lg font-semibold text-content">Your Performance</h2>
        {error ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <AlertCircle className="h-5 w-5 text-content-muted" />
              <p className="text-sm text-content-muted">Unable to load your stats right now.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard icon={Gamepad2} label="Games Played" value={stats?.games_played ?? 0} loading={isLoading} />
            <StatCard icon={Trophy} label="Wins" value={stats?.wins ?? 0} loading={isLoading} />
            <StatCard icon={XCircle} label="Losses" value={stats?.losses ?? 0} loading={isLoading} />
            <StatCard icon={Equal} label="Draws" value={stats?.draws ?? 0} loading={isLoading} />
            <StatCard icon={Percent} label="Win Rate" value={formatWinRate(stats?.win_rate)} loading={isLoading} />
            <StatCard icon={Grid3x3} label="Sudoku Solved" value={stats?.sudoku_solved ?? 0} loading={isLoading} />
          </div>
        )}
      </div>

      {!error && (
        <div>
          <h2 className="mb-4 font-display text-lg font-semibold text-content">AI Performance</h2>
          <AIPerformancePanel data={data?.ai_performance} loading={isLoading} />
        </div>
      )}

      {!error && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h2 className="mb-4 font-display text-lg font-semibold text-content">Recent Games</h2>
            <RecentGamesList games={data?.recent_games ?? []} loading={isLoading} />
          </div>
          <div>
            <h2 className="mb-4 font-display text-lg font-semibold text-content">Recent Sudoku Activity</h2>
            <RecentSudokuList sessions={data?.recent_sudoku ?? []} loading={isLoading} />
          </div>
        </div>
      )}
    </PageContainer>
  )
}
