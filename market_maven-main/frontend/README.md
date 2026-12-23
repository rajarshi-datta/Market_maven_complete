# Market Maven frontend

React + Vite + Chakra UI dashboard prototype.

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

## Important

The current dashboard uses clearly labelled illustrative/sample market figures. The navigation and screens are a frontend prototype; forecast generation is not yet connected to the backend. The next integration step is to inspect `backend/app/api/v1/endpoints.py`, then wire the actual API routes and configure CORS for `http://localhost:5173`.
