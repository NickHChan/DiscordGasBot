// Run this ONCE to register the /gasprice slash command:
//   node register-commands.js

const { REST, Routes, SlashCommandBuilder } = require('discord.js');
const config = require('./config.js');

const commands = [
  new SlashCommandBuilder()
    .setName('gasprice')
    .setDescription('Fetch current Toronto & GTA gas prices right now')
    .toJSON(),
];

const rest = new REST({ version: '10' }).setToken(config.token);

(async () => {
  console.log('Registering slash commands...');
  // Get app ID from the token
  const app = await rest.get(Routes.currentApplication());
  await rest.put(Routes.applicationCommands(app.id), { body: commands });
  console.log('✅ /gasprice command registered globally. May take up to 1 hour to appear in Discord.');
})();
