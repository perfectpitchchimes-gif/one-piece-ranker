# One Piece Ranker v28+ — Launch & Sharing Guide (End of Egghead, Ch. 1125)

## 1. Local Run (Windows double-click or terminal)

1. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY=...` (from https://aistudio.google.com/api-keys).
   - Never commit `.env.local` to git (already listed in `.gitignore`).
2. Double-click `START-RANKER.cmd` **or** run:
   ```powershell
   npm start
   ```
3. Open `http://127.0.0.1:4173`:
   - **Judge & Roster:** 1,321 canonical characters through End of Egghead (Ch. 1125) with researched dossiers, Wanted Poster tier finishes, and `Ctrl+K` Quick Jump.
   - **Story Arcs:** Interactive **Arc Judge**, **Voyage Map**, **Tier Board**, **Arc Duel**, and persistent **Pros & Cons Logbook** across all 32 canonical arcs through Egghead Island.
   - **Battle → Gemini Live Battle Arena:** `gemini-4-hydrogen` fight narration + `gemini-nano-banana-2.1` 16:9 manga/anime clash panels using actual reference portraits across 6 iconic battlefields and 4 fight modes, automatically archived into the shared **Hall of Clashes**.
   - **Community:** Shared SQLite consensus leaderboard (`data/community.sqlite`) with **Controversial** rankings, **My Hot Takes**, **Compare Crews** friend rivalry, and 1-click **Captain's Card PNG** export.

## 2. Share Instantly From Your PC (Free HTTPS Tunnel)

Start in shareable mode:
```powershell
npm run start:public
```
In a second terminal (install once via `winget install Cloudflare.cloudflared`):
```powershell
cloudflared tunnel --url http://127.0.0.1:4173
```
Send the generated `https://...trycloudflare.com` URL to your friends:
- `GEMINI_API_KEY` stays strictly on your server (friends never enter an API key).
- Per-IP rate limits protect your quota (20 narrations / 10 panels / 25 community submits per 10 min per IP).
- Every friend's Community submission and Gemini Battle archives into the shared SQLite database live.

## 3. 24/7 Docker Hosting (Hostinger VPS / Any Docker Host)

1. Push `One-Piece-Ranker-v28/` to a private GitHub repo (`.env.local` and `data/*.sqlite*` stay gitignored).
2. On your VPS or Hostinger Docker Manager, deploy using the included `Dockerfile` + `docker-compose.yml` and set `GEMINI_API_KEY` in the stack environment variables.
3. Point a domain or subdomain (e.g., `onepiece.yourdomain.com`) to port `4173` with HTTPS via Traefik / Nginx / Cloudflare.

## 4. 24/7 PaaS Hosting (Render / Railway / Fly.io)

1. Connect the GitHub repository to Render, Railway, or Fly.io (Node 24 or Docker runtime).
2. Set environment variables:
   - `GEMINI_API_KEY=<your key>`
   - `PUBLIC_MODE=1`
   - `DATA_DIR=/data` (attach a persistent volume mounted at `/data` so `community.sqlite` survives deploys)
3. Health check path: `/api/health`
