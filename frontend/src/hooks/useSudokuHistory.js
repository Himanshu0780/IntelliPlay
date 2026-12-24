import { useEffect, useState } from 'react'
import api from '../services/api'

export function useSudokuHistory({ difficulty, completionStatus }) {
  const [data, setData] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    const params = {}
    if (difficulty) params.difficulty = difficulty
    if (completionStatus) params.completion_status = completionStatus

    api
      .get('/sudoku/history', { params })
      .then(({ data: history }) => {
        if (!cancelled) setData(history)
      })
      .catch((err) => {
        if (!cancelled) setError(err)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [difficulty, completionStatus])

  return { data, isLoading, error }
}
