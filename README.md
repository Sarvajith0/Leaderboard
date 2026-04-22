# 🏆 Rankboard — Leaderboard System

A full-stack leaderboard system with Node.js, Express, MySQL2, and a dark-themed HTML/CSS/JS frontend.

## Pages

| Page | Route | Purpose |
|------|-------|---------|
| Home | `/` | Navigation hub |
| Create Leaderboard | `/create` | Create a named leaderboard with a custom metric |
| Enter Score | `/enter` | Submit a player name + score to a leaderboard |
| View Rankings | `/display` | Live ranked display with podium, stats, and sorting |

## Setup

### 1. Prerequisites
- Node.js 18+
- MySQL 8+ running locally (or remote)

### 2. Install dependencies
```bash
npm install
```

### 3. Configure database
Edit the `DB_CONFIG` object in `server.js` (lines 13–20):
```js
const DB_CONFIG = {
  host: 'localhost',
  user: 'root',
  password: 'your_password',
  database: 'leaderboard_db',   // auto-created on first run
};
```

Or set environment variables:
```bash
export DB_HOST=localhost
export DB_USER=root
export DB_PASSWORD=yourpassword
export DB_NAME=leaderboard_db
```

### 4. Run
```bash
npm start
# or
node server.js
```

Server starts at: **http://localhost:3000**

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/leaderboards` | List all leaderboards |
| POST | `/api/leaderboards` | Create leaderboard `{ name, metric_label }` |
| GET | `/api/leaderboards/:id` | Get leaderboard info |
| DELETE | `/api/leaderboards/:id` | Delete leaderboard + entries |
| GET | `/api/leaderboards/:id/entries?order=desc` | Get ranked entries |
| POST | `/api/leaderboards/:id/entries` | Add entry `{ player_name, score }` |
| DELETE | `/api/entries/:id` | Delete single entry |

## Database Schema

```sql
leaderboards (id, name, metric_label, created_at)
entries      (id, leaderboard_id, player_name, score, submitted_at)
```

Tables are auto-created on first run — no manual SQL needed.
