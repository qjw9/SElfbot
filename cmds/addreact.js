const config = require('../config.json');

module.exports = {
  name: 'addreact',
  description: 'Auto-react to all messages from a user with an emoji.',
  async execute(message, args, client) {
    if (message.author.id !== config.owner) {
      return message.channel.send('❌ Only the bot owner can use this command.');
    }

   
    const userArg = args[0];
    const emoji = args[1];

    if (!userArg || !emoji) {
      return message.channel.send('❌ Usage: `' + config.prefix + 'addreact @user [emoji]`');
    }

    const userId = userArg.replace(/[<@!>]/g, '');
    const guildId = message.guild.id;

    client._autoReact = client._autoReact || {};

    const key = `${guildId}:${userId}`;

   
    if (client._autoReact[key] && client._autoReact[key] === emoji) {
      delete client._autoReact[key];
      return message.channel.send(`🔕 Stopped auto-reacting to <@${userId}>'s messages.`);
    }

    client._autoReact[key] = emoji;
    message.channel.send(`✅ Will now react with ${emoji} to every message from <@${userId}> in this server.`);
  },
};
