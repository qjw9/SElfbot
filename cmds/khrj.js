const config = require('../config.json');

module.exports = {
  name: 'khrj',
  description: 'Makes the bot leave the voice channel (owner only).',
  async execute(message, args, client) {
    if (message.author.id !== config.owner) {
      return message.channel.send('❌ Only the bot owner can use this command.');
    }

  
    if (client._stayGuilds) client._stayGuilds.delete(message.guild.id);

    const player = client.lavalink.getPlayer(message.guild.id);
    if (!player || !player.connected) {
      return message.channel.send('❌ I am not in a voice channel.');
    }

    await player.destroy();
    message.channel.send('👋 Left the voice channel.');
  },
};
