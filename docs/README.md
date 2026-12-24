# docs/

**[`DEPLOYMENT.md`](DEPLOYMENT.md)** — how to put IntelliPlay on the internet (Vercel for the frontend, Render for the
API and PostgreSQL): step by step, every setting, troubleshooting, and — importantly — an honest list of what has
and hasn't been verified from the development environment.

**`IntelliPlay.postman_collection.json`** — import this into Postman (or Insomnia, which also reads the v2.1 format)
to try the API by hand. It covers Health, Auth, Dashboard, Statistics, Profile, Achievements, Match History, Settings,
Tic-Tac-Toe, Sudoku, and Chess. Logging in auto-saves the JWT into a collection variable, and the game folders
auto-save their board/puzzle/FEN state between requests the same way — no manual copy-pasting either way.
Set the `base_url` collection variable if your backend isn't on `http://localhost:8000`. (The collection does not
yet include the rate-limit responses — a `429` with a `Retry-After` header — that login, registration and
change-password can now return.)

## The rest of the documentation

| Document | What's in it |
|---|---|
| [`../README.md`](../README.md) | Overview, quick start, project structure, honest limits |
| [`USER_GUIDE.md`](USER_GUIDE.md) | How to use every part of the app; the achievements; common questions |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | Layers, data model, authentication, the front end, deployment — with diagrams |
| [`ALGORITHMS.md`](ALGORITHMS.md) | How the chess, Tic-Tac-Toe and Sudoku engines work, with measured performance |
| [`API.md`](API.md) | Every endpoint — *generated from the code and kept honest by a test* |
| [`DEPLOYMENT.md`](DEPLOYMENT.md) | Putting it on Vercel + Render, and what is and isn't verified |
| [`../tests/README.md`](../tests/README.md) | The four test layers, what testing found, and how the tests were tested |
| [`../CHANGELOG.md`](../CHANGELOG.md) | What each of the 14 phases added and fixed |

To regenerate the API reference after changing a route: `python backend/scripts/generate_api_docs.py`. To re-measure the algorithms: `python backend/scripts/benchmark_ai.py`.
