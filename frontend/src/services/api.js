import axios from 'axios'
import { clearToken, getToken } from '../utils/token'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = getToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

export const UNAUTHORIZED_EVENT = 'intelliplay:unauthorized'

// A 401 means the token is missing, invalid, expired — or revoked because
// the password was changed somewhere else. Clear it so it isn't reused, and
// announce it: AuthContext listens and signs the user out, which is what
// sends them to the login screen (via RequireAuth) with no page reload.
// (Without the announcement the stored token was cleared but the UI still
// believed you were signed in, and every request just failed.)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearToken()
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
    }
    return Promise.reject(error)
  },
)

export default api
