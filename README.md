# Daily Load

Smart daily task planner with AI accountability. Built to stop you from lying to yourself about how much you can get done in a day.

## What it does

- **Capacity tracking** — Set your real daily hours (default: 6h). Warns you when you overload.
- **Task management** — Add tasks with categories (Coding, Meeting, Charts, Learning) and time estimates.
- **AI Plan Check** — Hit the button and DeepSeek reviews your day's plan. Is it realistic? What should you cut?
- **End-of-Day Review** — Archive your day and get an AI debrief on what happened and patterns forming.
- **Weekly Insights** — DeepSeek analyzes your week and tells you the one thing to change.
- **PWA with Notifications** — Install it, get morning/midday/evening reminders.
- **History** — Track your completion rates over time. Click any day to see the breakdown + AI review.

## Setup

### 1. Prerequisites

- Node.js 18+
- MongoDB running locally (or a MongoDB Atlas URI)
- DeepSeek API key (from [platform.deepseek.com](https://platform.deepseek.com))

### 2. Install

```bash
cd daily-load
npm install
```

### 3. Configure

```bash
cp .env.example .env
```

Edit `.env`:

```
PORT=3456
MONGO_URI=mongodb://localhost:27017/daily-load
DEEPSEEK_API_KEY=sk-your-key-here
```

### 4. Push Notifications (optional)

Generate VAPID keys for web push:

```bash
npx web-push generate-vapid-keys
```

Add the output to your `.env`:

```
VAPID_PUBLIC_KEY=BPxxx...
VAPID_PRIVATE_KEY=xxx...
VAPID_MAILTO=mailto:you@example.com
```

### 5. Run

```bash
npm start
# or for auto-reload during dev:
npm run dev
```

Open `http://localhost:3456`

### 6. Install as PWA

In Chrome/Edge, click the install icon in the address bar (or "Add to Home Screen" on mobile). You'll get:
- App-like experience (no browser chrome)
- Push notifications at 8am, 1pm, 6pm (Mon-Sat)
- Offline shell caching

## Tech Stack

- **Backend**: Node.js, Express, Mongoose
- **Database**: MongoDB
- **AI**: DeepSeek API (cheap, fast)
- **Frontend**: Vanilla JS (zero framework, ~15kb total)
- **PWA**: Service Worker + Web Push

## Notification Schedule

| Time    | Message                    |
|---------|----------------------------|
| 8:00 AM | Plan your day              |
| 1:00 PM | Midday progress check      |
| 6:00 PM | Wrap up and archive        |

Runs Mon-Sat. Adjust cron schedules in `server.js`.

## API Endpoints

| Method | Endpoint            | Description              |
|--------|---------------------|--------------------------|
| GET    | /api/tasks          | Get today's tasks        |
| POST   | /api/tasks          | Add a task               |
| PATCH  | /api/tasks/:id/toggle | Toggle completion      |
| DELETE | /api/tasks/:id      | Delete a task            |
| POST   | /api/days/archive   | Archive day + AI review  |
| GET    | /api/days           | Get history              |
| POST   | /api/insight/plan   | AI plan check            |
| GET    | /api/insight/weekly | AI weekly review         |

## Philosophy

> 6 hours of focused work beats 12 hours of scattered work. Every time.
