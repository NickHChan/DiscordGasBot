const { Client, GatewayIntentBits, EmbedBuilder, PermissionsBitField } = require('discord.js');
const cron = require('node-cron');
const axios = require('axios');
const cheerio = require('cheerio');

// ─── Load Config ─────────────────────────────────────────────────────────────
const config = require('./config.js');

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// ─── Helper: format price change arrow ───────────────────────────────────────
function formatChange(changeStr) {
  if (!changeStr) return '';
  if (changeStr.includes('↑')) return `🔴 +${changeStr.replace('↑', '').trim()}¢`;
  if (changeStr.includes('↓')) return `🟢 -${changeStr.replace('↓', '').trim()}¢`;
  if (changeStr.toLowerCase().includes('n/c')) return '⚪ no change';
  return changeStr;
}

// ─── Primary Source: AffordableEnergy.ca — Markham ───────────────────────────
async function fetchAffordableEnergy() {
  const { data } = await axios.get('https://www.affordableenergy.ca/gas-prices/markham/', {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      'Accept': 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-CA,en;q=0.9',
    },
    timeout: 12000,
  });

  const $ = cheerio.load(data);
  const days = [];

  $('h3').each((i, h3) => {
    const heading = $(h3).text().trim();
    if (!heading.startsWith('Gas Prices for')) return;

    const dateStr = heading.replace('Gas Prices for', '').trim();
    const prices  = {};

    // Collect text of all siblings until the next heading
    const siblings = [];
    let el = $(h3).next();
    while (el.length && !['h1','h2','h3','h4'].includes(el[0].name)) {
      const t = el.text().trim();
      if (t) siblings.push(t);
      el = el.next();
    }

    // Join and regex-match — handles both "Regular\n183.9" and "Regular183.9" layouts
    const block    = siblings.join(' ');
    const priceRe  = /(Regular|Premium|Diesel)\s*(\d{3}\.\d)\s*([↑↓][^A-Za-z↑↓]*|\(n\/c\))?/g;
    let pm;
    while ((pm = priceRe.exec(block)) !== null) {
      prices[pm[1]] = { price: pm[2], change: (pm[3] || '').trim() };
    }

    if (Object.keys(prices).length > 0) days.push({ date: dateStr, prices });
  });

  if (days.length === 0) throw new Error('No price data found on AffordableEnergy.ca');

  return {
    days,
    stations: [],
    source: 'Canadians for Affordable Energy',
    url: 'https://www.affordableenergy.ca/gas-prices/markham/',
  };
}

// ─── Fallback: GasBuddy GraphQL API ──────────────────────────────────────────
async function fetchGasBuddy() {
  const query = `
    query LocationBySearchTerm($search: String) {
      locationBySearchTerm(search: $search) {
        trends { today yesterday }
        stations {
          results {
            name
            address { line1, city }
            prices { credit { price } }
          }
        }
      }
    }
  `;

  const { data } = await axios.post(
    'https://www.gasbuddy.com/graphql',
    { operationName: 'LocationBySearchTerm', query, variables: { search: 'Markham, ON' } },
    {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Origin': 'https://www.gasbuddy.com',
        'Referer': 'https://www.gasbuddy.com/',
        'Accept': 'application/json',
      },
      timeout: 12000,
    }
  );

  const loc = data?.data?.locationBySearchTerm;
  if (!loc) throw new Error('No location data from GasBuddy');

  const avgPrice = loc.trends?.today ? loc.trends.today.toFixed(1) : null;
  const stations = (loc.stations?.results || [])
    .filter(s => s.prices?.credit?.price)
    .sort((a, b) => a.prices.credit.price - b.prices.credit.price)
    .slice(0, 5)
    .map(s => ({
      name:  s.name,
      price: s.prices.credit.price.toFixed(1),
      area:  s.address ? `${s.address.line1}, ${s.address.city}` : '',
    }));

  return {
    days: avgPrice ? [{ date: 'Today', prices: { Regular: { price: avgPrice, change: '' } } }] : [],
    stations,
    source: 'GasBuddy',
    url: 'https://www.gasbuddy.com/gasprices/canada/ontario/markham',
  };
}

// ─── Main fetch: primary → fallback ──────────────────────────────────────────
async function fetchGasPrices() {
  try {
    const result = await fetchAffordableEnergy();
    console.log(`[${new Date().toISOString()}] Fetched from AffordableEnergy.ca`);
    return result;
  } catch (err) {
    console.error('AffordableEnergy.ca failed:', err.message);
    try {
      console.log('Trying GasBuddy fallback...');
      const result = await fetchGasBuddy();
      console.log(`[${new Date().toISOString()}] Fetched from GasBuddy (fallback)`);
      return result;
    } catch (fallbackErr) {
      console.error('GasBuddy fallback also failed:', fallbackErr.message);
      return null;
    }
  }
}

// ─── Build Embed ──────────────────────────────────────────────────────────────
function buildEmbed(data) {
  const now  = new Date();
  const time = now.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Toronto' });
  const date = now.toLocaleDateString('en-CA', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/Toronto' });

  const embed = new EmbedBuilder()
    .setTitle('⛽ Markham Gas Price Predictions')
    .setColor(config.embedColor)
    .setURL(data.url)
    .setDescription(`Gas price predictions for **Markham, ON** · ${date}`)
    .setFooter({ text: `Source: ${data.source} · Updated ${time} ET` })
    .setTimestamp();

  for (const day of data.days.slice(0, 2)) {
    const lines = [];
    if (day.prices.Regular) {
      const { price, change } = day.prices.Regular;
      lines.push(`🟡 **Regular** — **${price}¢/L**  ${formatChange(change)}`);
    }
    if (day.prices.Premium) {
      const { price, change } = day.prices.Premium;
      lines.push(`🔵 **Premium** — **${price}¢/L**  ${formatChange(change)}`);
    }
    if (day.prices.Diesel) {
      const { price, change } = day.prices.Diesel;
      lines.push(`🟤 **Diesel**  — **${price}¢/L**  ${formatChange(change)}`);
    }
    if (lines.length > 0) {
      embed.addFields({ name: `📅 ${day.date}`, value: lines.join('\n'), inline: false });
    }
  }

  if (data.stations?.length > 0) {
    const stationList = data.stations
      .map((s, i) => `${i + 1}. **${s.name}** — ${s.price}¢/L${s.area ? `\n   📍 ${s.area}` : ''}`)
      .join('\n\n');
    embed.addFields({ name: '🏆 Cheapest Nearby Stations', value: stationList, inline: false });
  }

  return embed;
}

// ─── Post to Channel ──────────────────────────────────────────────────────────
async function postGasPrices(label = '') {
  try {
    let channel;
    try {
      channel = await client.channels.fetch(config.channelId);
    } catch (err) {
      console.error(`❌ Cannot find channel ID "${config.channelId}".`);
      console.error('   → Double-check the channelId in config.js');
      return;
    }

    const me = channel.guild?.members?.me;
    if (me) {
      const perms = channel.permissionsFor(me);
      if (!perms?.has(PermissionsBitField.Flags.SendMessages)) {
        console.error(`❌ Missing Access: Bot cannot send messages in #${channel.name}.`);
        console.error('   → Right-click channel → Edit Channel → Permissions → add bot → enable Send Messages + Embed Links');
        return;
      }
      if (!perms?.has(PermissionsBitField.Flags.EmbedLinks)) {
        console.error(`❌ Bot cannot embed links in #${channel.name}.`);
        console.error('   → Right-click channel → Edit Channel → Permissions → enable Embed Links for bot');
        return;
      }
    }

    const data = await fetchGasPrices();
    if (!data) {
      await channel.send('⚠️ Could not fetch gas prices right now. Will retry at the next scheduled time.');
      return;
    }

    const embed = buildEmbed(data);
    if (label) embed.setTitle(`⛽ Markham Gas Price Predictions — ${label}`);

    await channel.send({ embeds: [embed] });
    console.log(`[${new Date().toISOString()}] ✅ Posted${label ? ' (' + label + ')' : ''}`);
  } catch (err) {
    console.error('Failed to post gas prices:', err.message);
    if (err.code === 50013) {
      console.error('   → Error 50013 = Missing Permissions.');
      console.error('   → Server Settings → Roles → bot role → enable View Channels, Send Messages, Embed Links');
      console.error('   → Also check per-channel overrides: right-click channel → Edit Channel → Permissions');
    }
  }
}

// ─── Schedule Jobs ────────────────────────────────────────────────────────────
client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  console.log(`📅 Scheduling posts at: ${config.postTimes.map(t => t.label).join(', ')}`);

  config.postTimes.forEach(({ cron: cronExpr, label }) => {
    cron.schedule(cronExpr, () => postGasPrices(label), { timezone: 'America/Toronto' });
  });

  if (config.postOnStartup) {
    console.log('📢 Posting on startup...');
    postGasPrices('Bot Started');
  }
});

// ─── Slash Command: /gasprice ─────────────────────────────────────────────────
client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName === 'gasprice') {
    await interaction.deferReply();
    const data = await fetchGasPrices();
    if (!data) {
      await interaction.editReply('⚠️ Could not fetch gas prices right now. Try again shortly.');
      return;
    }
    await interaction.editReply({ embeds: [buildEmbed(data)] });
  }
});

client.login(config.token);
