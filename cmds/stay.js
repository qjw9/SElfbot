const config = require('../config.json');

module.exports = {
  name: 'stay',
  description: 'Bot stays in the voice channel and never leaves.',
  async execute(message, args, client) {
    if (message.author.id !== config.owner) {
      return message.channel.send('❌ Only the bot owner can use this command.');
    }

    const player = client.lavalink.getPlayer(message.guild.id);
    if (!player || !player.connected) {
      return message.channel.send('❌ I am not in a voice channel right now.');
    }

    client._stayGuilds = client._stayGuilds || new Set();

    if (client._stayGuilds.has(message.guild.id)) {
      client._stayGuilds.delete(message.guild.id);
      return message.channel.send('🔕 Stay mode **disabled** for this server.');
    }

    client._stayGuilds.add(message.guild.id);
    message.channel.send('📌 Stay mode **enabled** — I will not leave the voice channel.');
  },
};
