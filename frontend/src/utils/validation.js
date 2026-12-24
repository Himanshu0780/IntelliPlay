// Keep in sync with backend/app/auth/password_rules.py — the server is the
// authority; this just gives the same answer instantly, before a round trip.
const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_BYTES = 72 // bcrypt's limit: measured in bytes, not characters

/** Returns a user-facing problem with the password, or null if it's acceptable. */
export function passwordProblem(password) {
  // [...password] counts characters the way the server does (an emoji is one,
  // not the two that String.length reports).
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) {
    return `Password must be at most ${MAX_PASSWORD_BYTES} bytes (accented and other non-ASCII characters take more than one).`
  }
  return null
}
