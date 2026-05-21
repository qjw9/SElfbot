const { Client, Collection } = require('discord.js-selfbot-v13');
const { LavalinkManager } = require('lavalink-client');
const YouTube = require('youtube-sr').default;
const config = require('./config.json');
const fs = require('fs');
const path = require('path');

const client = new Client({
  checkUpdate: false,
});

client.commands = new Collection();
client.aliases = new Collection();

// ── New feature state ──────────────────────────────────────────────
client._stayGuilds  = new Set();   // guilds where !stay is active
client._autoReact   = {};          // { "guildId:userId": "emoji" }
// ──────────────────────────────────────────────────────────────────

// Load commands
const commandsPath = path.join(__dirname, 'cmds');
const commandFiles = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));
for (const file of commandFiles) {
  const command = require(path.join(commandsPath, file));
  if (command.name && command.execute) {
    client.commands.set(command.name, command);
    if (command.aliases && Array.isArray(command.aliases)) {
      command.aliases.forEach(alias => {
        client.aliases.set(alias, command.name);
      });
    }
  }
}

// Lavalink config
client.lavalink = new LavalinkManager({
  nodes: [
 {
  id: 'main',
  host: 'lavalinkv4.serenetia.com',
  port: 443,
  authorization: 'https://seretia.link/discord',
  secure: true,
  retryAmount: 5,
  retryDelay: 3000,
  requestTimeout: 10000,
},
  ],
  sendToShard: (guildId, payload) => {
    const guild = client.guilds.cache.get(guildId);
    if (guild && guild.shard) guild.shard.send(payload);
  },
  linksAllowed: true,
  autoSkip: true,
  client: {},
  queueStore: null,
  autoResume: true,
  emitNewSongsOnly: true,
  playerOptions: {
    clientBasedPositionUpdateInterval: 150,
    defaultSearchPlatform: 'spsearch',
    onDisconnect: { autoReconnect: false, destroyPlayer: true },
    maxErrorsPerTime: { threshold: 10000, maxAmount: 20 },
    onEmptyQueue: { destroyAfterMs: 90000 },
    useUnresolvedData: true,
  },
  linksBlacklist: [],
  linksWhitelist: [],
  connectOptions: {
    reconnect: false,
    resumeKey: 'default',
    resumeTimeout: 30,
    userAgent: 'Selfbot/1.4.0',
  },
});

// Lavalink events
client.lavalink.on('nodeConnect', node => console.log(`[Lavalink] Node "${node.id}" connected`));

const lavalinkReconnectAttempts = {};
function reconnectLavalinkNode(node) {
  const maxAttempts = 10;
  const baseDelay = 3000;
  if (!lavalinkReconnectAttempts[node.id]) lavalinkReconnectAttempts[node.id] = 0;
  const attempt = ++lavalinkReconnectAttempts[node.id];
  if (attempt > maxAttempts) {
    console.error(`[Lavalink] Node "${node.id}" failed to reconnect after ${maxAttempts} attempts.`);
    return;
  }
  const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), 60000);
  console.log(`[Lavalink] Attempting to reconnect node "${node.id}" (attempt ${attempt}) in ${delay / 1000}s...`);
  setTimeout(async () => {
    try {
      await client.lavalink.init(client.user);
      lavalinkReconnectAttempts[node.id] = 0;
      console.log(`[Lavalink] Node "${node.id}" reconnected successfully.`);
    } catch (err) {
      console.error(`[Lavalink] Reconnect failed for node "${node.id}":`, err);
      reconnectLavalinkNode(node);
    }
  }, delay);
}

client.lavalink.on('nodeDisconnect', (node, reason) => {
  console.log(`[Lavalink] Node "${node.id}" disconnected: ${reason}`);
  reconnectLavalinkNode(node);
});

client.lavalink.on('nodeError', (node, error) => {
  console.error(`[Lavalink] Node "${node.id}" error:`, error);
  reconnectLavalinkNode(node);
});

client.lavalink.on('playerCreate', player => {
  console.log(`[Lavalink] Player created in guild ${player.guildId}`);
});

client.lavalink.on('playerDestroy', (player, reason) => console.log(`[Lavalink] Player destroyed: ${reason}`));

client.lavalink.on('trackEnd', (player, track) => {
  console.log(`[Lavalink] Track ended: ${track.info.title}`);
});

// ── FOLLOW OWNER: rejoin when owner moves to a different voice channel ──
client.on('voiceStateUpdate', async (oldState, newState) => {
  if (newState.member?.id !== config.owner) return;

  const guildId = newState.guild.id;

  if (newState.channelId) {
    let player = client.lavalink.getPlayer(guildId);

    if (player && player.voiceChannelId === newState.channelId) return;

    try {
      if (!player) {
        player = client.lavalink.createPlayer({
          guildId,
          voiceChannelId: newState.channelId,
          textChannelId: newState.channel.guild.systemChannelId || newState.channelId,
          selfDeaf: true,
          selfMute: true,
        });
      } else {
        await player.destroy();
        player = client.lavalink.createPlayer({
          guildId,
          voiceChannelId: newState.channelId,
          textChannelId: newState.channel.guild.systemChannelId || newState.channelId,
          selfDeaf: true,
          selfMute: true,
        });
      }
      await player.connect();
      console.log(`[Follow] Followed owner to "${newState.channel.name}" in guild ${guildId}`);
    } catch (err) {
      console.error('[Follow] Failed to follow owner:', err);
    }

  } else {
    if (!client._stayGuilds.has(guildId)) {
      const player = client.lavalink.getPlayer(guildId);
      if (player) {
        await player.destroy();
        console.log(`[Follow] Owner left voice, bot left guild ${guildId}`);
      }
    }
  }
});

// ── STAY MODE: block disconnect if stay is active ──────────────────
client.lavalink.on('playerDestroy', async (player, reason) => {
  if (client._stayGuilds.has(player.guildId) && reason !== 'khrj') {
    setTimeout(async () => {
      try {
        const guild = client.guilds.cache.get(player.guildId);
        if (!guild) return;
        const newPlayer = client.lavalink.createPlayer({
          guildId: player.guildId,
          voiceChannelId: player.voiceChannelId,
          textChannelId: player.textChannelId,
          selfDeaf: true,
          selfMute: true,
        });
        await newPlayer.connect();
        console.log(`[Stay] Reconnected to voice in guild ${player.guildId}`);
      } catch (err) {
        console.error('[Stay] Failed to reconnect:', err);
      }
    }, 2000);
  }
});

// ── AUTO REACT ─────────────────────────────────────────────────────
client.on('messageCreate', async message => {
  if (!message.guild) return;
  const key = `${message.guild.id}:${message.author.id}`;
  const emoji = client._autoReact[key];
  if (emoji) {
    try {
      await message.react(emoji);
    } catch (err) {
      console.error(`[AutoReact] Failed to react: ${err.message}`);
    }
  }
});

// ── Ready ──────────────────────────────────────────────────────────
client.on('ready', async () => {
  console.log(`${client.user.tag} is ready!`);

  // Normal online status, no custom activity
  client.user.setPresence({
    status: 'online',
    afk: false,
  });
});

// ── Message command handler ────────────────────────────────────────
client.on('messageCreate', async message => {
  if (!message.content.startsWith(config.prefix) || message.author.bot) return;
  if (!(message.author.id === config.owner || config.adminIds.includes(message.author.id))) return;

  const args = message.content.slice(config.prefix.length).trim().split(/ +/);
  const cmd = args.shift().toLowerCase();

  const command = client.commands.get(cmd) || client.commands.get(client.aliases.get(cmd));
  if (!command) return;

  try {
    await command.execute(message, args, client);
  } catch (error) {
    console.error(error);
    message.reply('there was an error trying to execute that command!');
  }
});

client.login(config.token);

client.once('ready', async () => {
  console.log(`Logged in as ${client.user.tag}`);

  client.lavalink.client = {
    id: client.user.id,
    username: client.user.username,
  };

  try {
    await client.lavalink.init(client.user);
    console.log('Lavalink initialized.');
  } catch (err) {
    console.error('Lavalink failed to initialize:', err);
  }
});

// Forward raw discord events to Lavalink
client.on('raw', data => client.lavalink.sendRawData(data));