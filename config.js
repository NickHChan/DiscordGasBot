// ══════════════════════════════════════════════════════════════════════════════
//  ⛽  GTA Gas Price Bot — Configuration
//  Edit this file to set your Discord bot token, channel, and schedule.
// ══════════════════════════════════════════════════════════════════════════════

module.exports = {

  // ── 1. Discord Bot Token ───────────────────────────────────────────────────
  //  Get this from: https://discord.com/developers/applications → Your App → Bot
  token: process.env.token,

  // ── 2. Channel ID ──────────────────────────────────────────────────────────
  //  Right-click the channel in Discord → "Copy Channel ID"
  //  (Enable Developer Mode in Discord: Settings → Advanced → Developer Mode)
  channelId: process.env.channelId,

  // ── 3. Post Times (Toronto / Eastern Time) ─────────────────────────────────
  //  Cron format: 'minute hour * * *'  (24-hour clock)
  //  Examples:
  //    '0 7 * * *'   = 7:00 AM every day
  //    '0 12 * * *'  = 12:00 PM (noon) every day
  //    '0 17 * * 1-5'= 5:00 PM weekdays only
  //
  //  Add or remove objects in this array to change when prices are posted.
  postTimes: [
    { cron: '0 6  * * *', label: 'Morning Update'   },  // 7:00 AM
    { cron: '0 18 * * *', label: 'Evening Update'   },  // 6:00 PM
  ],

  // ── 4. Post on Startup ─────────────────────────────────────────────────────
  //  Set to true to get a price post immediately when the bot starts.
  postOnStartup: true,

  // ── 5. Embed Accent Color ──────────────────────────────────────────────────
  //  Hex color for the embed sidebar stripe.
  embedColor: 0xFF6B00,  // Orange — feels gas-station appropriate

};
