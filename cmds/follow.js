const config = require('../config.json');

module.exports = {
  name: 'follow',
  description: 'Bot follows the owner wherever they go in voice channels.',
  aliases: ['fw'],
  async execute(message, args, client) {
    if (message.author.id !== config.owner) {
      return message.channel.send('❌ Only the bot owner can use this command.');
    }
    // Toggle follow mode
    if (client._followMode) {
      client._followMode = false;
      return message.channel.send('🔕 Follow mode **disabled**.');
    }
    client._followMode = true;
    message.channel.send('✅ Follow mode **enabled** — I will follow <@' + config.owner + '> in all servers.');
  },
};
