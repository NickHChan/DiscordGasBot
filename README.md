# ⛽ GTA Gas Price Discord Bot

Posts Toronto & GTA gas prices to a Discord channel on a schedule.
Prices pulled from GasBuddy. Supports a `/gasprice` slash command for on-demand checks.

---

## 🚀 Setup (5 minutes)

### 1. Create your Discord Bot

1. Go to https://discord.com/developers/applications → **New Application**
2. Name it (e.g. "Gas Price Bot") → **Create**
3. Go to **Bot** (left sidebar) → **Add Bot**
4. Under **Token**, click **Reset Token** and copy it — paste it into `config.js`
5. Under **Privileged Gateway Intents**, turn off everything (no intents needed)
6. Go to **OAuth2 → URL Generator**:
   - Scopes: ✅ `bot`, ✅ `applications.commands`
   - Bot Permissions: ✅ `Send Messages`, ✅ `Embed Links`
7. Copy the generated URL and open it in your browser to invite the bot to your server

### 2. Get your Channel ID

1. In Discord: **Settings → Advanced → Developer Mode** → ON
2. Right-click the channel you want → **Copy Channel ID**
3. Paste it into `config.js`

### 3. Configure the Bot

Open `config.js` and fill in:
- `token` — your bot token
- `channelId` — your target channel ID
- `postTimes` — when to post (already set to 7 AM / 12 PM / 5 PM ET)

### 4. Install & Run

```bash
npm install
node register-commands.js   # Run ONCE to register /gasprice slash command
node bot.js                 # Start the bot
```

---

## ⏰ Changing the Schedule

Edit the `postTimes` array in `config.js`. Cron format is `'minute hour * * *'`:

```js
postTimes: [
  { cron: '0 8  * * *',   label: 'Morning'   },  // 8:00 AM daily
  { cron: '30 16 * * 1-5', label: 'Rush Hour' },  // 4:30 PM weekdays
]
```

All times are **Eastern Time (Toronto)**.

---

## 💬 Slash Command

After running `node register-commands.js` once, users in your server can type:
```
/gasprice
```
to fetch the latest prices on-demand, anytime.

---

## 🔄 Keeping it Running 24/7

Use **PM2** to keep the bot alive:
```bash
npm install -g pm2
pm2 start bot.js --name gas-bot
pm2 save
pm2 startup
```

Or deploy to a free/cheap host like **Railway**, **Fly.io**, or a **VPS**.
