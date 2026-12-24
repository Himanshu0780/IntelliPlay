import { useEffect, useState } from 'react'
import api from '../services/api'

export function useMatches({ gameType, result, difficulty }) {
  const [data, setData] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    const params = {}
    if (gameType) params.game_type = gameType
    if (result) params.result = result
    if (difficulty) params.difficulty = difficulty

    api
      .get('/matches', { params })
      .then(({ data: matches }) => {
        if (!cancelled) setData(matches)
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
  }, [gameType, result, difficulty])

  return { data, isLoading, error }
}
