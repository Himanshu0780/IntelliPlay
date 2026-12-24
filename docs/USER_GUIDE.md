# User guide

IntelliPlay lets you play **Chess**, **Tic-Tac-Toe** and **Sudoku** against opponents built on classical, explainable algorithms (how they work: [`ALGORITHMS.md`](ALGORITHMS.md)), and keeps an honest record of everything you do.

## Getting started

1. **Create an account** — a username, an e-mail and a password of at least 8 characters (and at most 72 bytes). Passwords are stored only as bcrypt hashes.
2. **Sign in.** You land on the **Dashboard**: your totals, a quick-play card for each game, and your most recent games and puzzles. A brand-new account shows honest empty states ("No games yet"), not sample data.
3. Sign-ins last an hour by default. If you enter the wrong password too many times in a minute you'll be asked to wait a moment — the message tells you how long.

## Chess

You play **White**; the AI plays Black.

- **Move:** click a piece (its square turns gold and its destinations show as **green dots**; a **ring** means it can capture), then click where it should go. Castling is the king moving two squares; en passant works as in the rules. A pawn reaching the last rank opens a **Promote to** picker.
- **Undo** takes back your last move *and* the AI's reply. **Restart** starts over. **Resign** asks you to confirm and counts as a loss.
- **Difficulty** (top right): **Easy** looks one move ahead and, a third of the time, just plays a random legal move; **Medium** looks two moves ahead; **Hard** looks three moves ahead and also weighs how mobile its pieces are. Details and timings: [`ALGORITHMS.md`](ALGORITHMS.md).
- The board is always black and white, whichever theme you use. The move list on the right records the game; a king in check glows red.
- A finished game (checkmate, stalemate, a draw, or a resignation) is saved to your history.

## Tic-Tac-Toe

You are **X** and move first; click a cell. **Hard cannot be beaten** — the best you can do is draw (this is proven by an exhaustive test). **Easy** and **Medium** sometimes play a random move on purpose. **Play Again** starts a new game.

## Sudoku

- Pick a **difficulty** — Easy, Medium, Hard or Expert (fewer given digits each step). Every puzzle has exactly one solution.
- **Click a cell and type 1–9** (or use the number pad); **Backspace**, **Delete** or the eraser clears it. Conflicting digits are highlighted. The timer and progress bar run as you play.
- **Hint** fills in the cell where you have the fewest options, with the correct digit.
- **Validate** checks the grid. **Reset** clears your entries. **Custom Puzzle** lets you enter your own (a puzzle with conflicting digits is rejected with an explanation).
- **Visualize (CSP)** replays, step by step, how the constraint-satisfaction solver would solve the puzzle. The speed is set in Settings.
- **Solve** fills in the answer. **It is recorded in your history — labelled "Solved by solver" — but it does not count** toward your solved puzzles, your average solve time, or any achievement. Only puzzles *you* solve count; using Hint still does.

## Analytics

The **Analytics** page turns your history into numbers and five charts: **Win / Loss / Draw**, **Games by Type**, **AI Response Time**, **Sudoku Performance** and **Difficulty Distribution**, plus nine summary figures. Everything is computed from your stored games, so a new account's charts are empty rather than invented.

## Profile

Four tabs: **Profile** (your details, member-since date and win streak), **Match History** and **Sudoku History** (both filterable), and **Achievements**.

## Achievements

There are 11. Each unlocks automatically **the moment** the qualifying result is saved, with a pop-up; the **bell** in the top bar always lists your five most recent. You can turn the pop-ups off in Settings and still earn everything.

| Achievement | How to earn it |
|---|---|
| **First Victory** | Win your first game. |
| **Chess Beginner** | Play your first Chess game. |
| **Chess Master** | Win 10 Chess games. |
| **Tic-Tac-Toe Champion** | Win 10 Tic-Tac-Toe games. |
| **Sudoku Starter** | Solve your first Sudoku puzzle yourself (the Solve button doesn't count). |
| **Sudoku Master** | Solve 10 Sudoku puzzles yourself. |
| **10 Games Played** | Play 10 games total (Chess + Tic-Tac-Toe). |
| **50 Games Played** | Play 50 games total. |
| **100 Games Played** | Play 100 games total. |
| **Perfect Victory** | Win a game on Hard difficulty. |
| **Puzzle Solver** | Solve an Expert-difficulty Sudoku puzzle yourself. |

*Resetting your statistics keeps the achievements you have earned unless you tick "Also lock my achievements again".*

## Settings

- **Appearance** — Dark or Light. Your choice is remembered on this device, and applies to your other open tabs too.
- **Game preferences** — your **default difficulty** (used by every game), the **solver animation speed** (Slow, Normal, Fast) and **sound effects** (off by default).
- **Notifications** — whether achievement pop-ups appear.
- **Account** — change your password. This **signs out every other device** you were using.
- **Reset statistics** — permanently deletes your saved games and Sudoku history after you confirm. It tells you exactly how much will go first.

Settings are saved to your account, so they follow you to other devices.

## Questions

**Why did Easy play such a strange move?** On purpose — about a third of the time Easy plays a random legal move, which is what makes it beatable.

**Why doesn't my Sudoku count after I pressed Solve?** Because the solver solved it, not you. It's in your history so the record is complete, but your totals and achievements only reflect your own solves.

**I was signed out by surprise.** Your session expired, or you changed your password on another device. Sign in again.

**"Too many attempts."** A safety limit on sign-ins, sign-ups and password changes. Wait for the number of seconds shown.

**Is my data private?** Everything is tied to your account and no other user can read it. The app makes no requests to any other website.
