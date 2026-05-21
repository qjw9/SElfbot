const config = require('../config.json');

module.exports = {
    name: 'help',
    description: 'Shows a list of all available commands.',
    aliases: ['h'],
    async execute(message, args, client) {
     
        if (message.author.id !== config.owner) {
            return; 
        }

        let helpMessage = 'Here are all of my commands:\n\n';

        client.commands.forEach(command => {
            helpMessage += `**${config.prefix}${command.name}**`;
            if (command.aliases && command.aliases.length > 0) {
                helpMessage += ` (aliases: ${command.aliases.join(', ')})`;
            }
            if (command.description) {
                helpMessage += ` - ${command.description}`;
            }
            helpMessage += '\n';
        });

        try {
            await message.author.send(helpMessage);
            if (message.channel.type !== 'dm') {
                await message.reply('I have sent you a DM with all my commands.');
            }
        } catch (error) {
            console.error(`Could not send help DM to ${message.author.tag}.\n`, error);
            message.reply('It seems like I can\'t DM you! Do you have DMs disabled?');
        }
    },
};
