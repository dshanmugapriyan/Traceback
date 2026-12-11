# TRACEBACK Frontend

React + Vite + Tailwind CSS frontend for the TRACEBACK Digital Investigation & Root Cause Analysis Platform.

## Development

```bash
npm install
cp .env.example .env
# Set VITE_API_URL=http://localhost:5000/api
npm run dev
```

## Production Build

```bash
npm run build
```

Deploy the `Frontend/` directory on Vercel with output directory `dist` and `VITE_API_URL` pointing to your HTTPS Render backend (`https://your-backend.onrender.com/api`). `vercel.json` handles SPA client-side route rewrites.
