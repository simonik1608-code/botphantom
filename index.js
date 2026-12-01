const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
  REST,
  Routes
} = require('discord.js');

// ================= CONFIGURAZIONE =================
const CONFIG = {
  // Imposta DISCORD_TOKEN nelle variabili d'ambiente dell'hosting (NON incollarlo qui)
  TOKEN: process.env.DISCORD_TOKEN,
  CLIENT_ID: '1577418188985995406',
  GUILD_ID: '1509992533218951218',

  // ID dei Canali
  WELCOME_CHANNEL_ID: '1509995838234038404',
  REVIEWS_CHANNEL_ID: '1577292925467889876',
  TICKET_LOG_CHANNEL_ID: '1577293105865031812',
  PAYMENT_LOG_CHANNEL_ID: '1577293233694707712',

  // ID Categoria dove aprire i ticket e Ruolo Staff
  TICKET_CATEGORY_ID: '1510000271617687805',
  STAFF_ROLE_ID: '1509993302957752580'
};

if (!CONFIG.TOKEN) {
  console.error('❌ Errore: imposta la variabile d\'ambiente DISCORD_TOKEN prima di avviare il bot.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers
  ]
});

// ================= REGISTRAZIONE COMANDI SLASH =================
const commands = [
  new SlashCommandBuilder()
    .setName('setup-ticket')
    .setDescription('Invia il pannello per aprire i ticket (Solo Admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  new SlashCommandBuilder()
    .setName('recensione')
    .setDescription('Lascia una recensione su PhantomDevelopment')
    .addIntegerOption(option =>
      option.setName('stelle')
        .setDescription('Valutazione da 1 a 5')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(5))
    .addStringOption(option =>
      option.setName('servizio')
        .setDescription('Servizio acquistato (es. Sito Web, Bot Discord)')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('commento')
        .setDescription('Scrivi la tua esperienza')
        .setRequired(true)),

  new SlashCommandBuilder()
    .setName('log-pagamento')
    .setDescription('Registra un pagamento nel canale log (Solo Admin)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(option =>
      option.setName('cliente')
        .setDescription('Nome o @utente del cliente')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('email')
        .setDescription('Email collegata al sito')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('servizio')
        .setDescription('Servizio pagato')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('importo')
        .setDescription('Importo pagato (es. 50.00€)')
        .setRequired(true))
    .addStringOption(option =>
      option.setName('metodo')
        .setDescription('Metodo (es. Revolut, PayPal, Carta)')
        .setRequired(true))
].map(cmd => cmd.toJSON());

client.once('ready', async () => {
  console.log(`✅ Bot online come ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(CONFIG.TOKEN);
  try {
    await rest.put(
      Routes.applicationGuildCommands(CONFIG.CLIENT_ID, CONFIG.GUILD_ID),
      { body: commands }
    );
    console.log('✅ Comandi slash registrati con successo.');
  } catch (err) {
    console.error('Errore registrazione comandi:', err);
  }
});

// ================= 1. BENVENUTI AUTOMATICI =================
client.on('guildMemberAdd', async (member) => {
  const channel = member.guild.channels.cache.get(CONFIG.WELCOME_CHANNEL_ID);
  if (!channel) return;

  const welcomeEmbed = new EmbedBuilder()
    .setColor(0x8b5cf6)
    .setTitle('👻 Benvenuto su PhantomDevelopment!')
    .setDescription(
      `Ciao ${member}, benvenuto nel server ufficiale di **PhantomDevelopment**!\n\n` +
      `Realizziamo **Siti Web professionali** e **Bot Discord custom** su misura.\n` +
      `🌐 **Portale Ufficiale:** https://phantomdev.it\n` +
      `🎫 **Preventivi & Supporto:** Apri un ticket nell'apposito canale o direttamente dal sito!`
    )
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `Membro #${member.guild.memberCount} • PhantomDevelopment` })
    .setTimestamp();

  await channel.send({ content: `${member}`, embeds: [welcomeEmbed] });
});

// ================= INTERAZIONI (COMANDI, BOTTONI, MODAL) =================
client.on('interactionCreate', async (interaction) => {

  // --- COMANDI SLASH ---
  if (interaction.isChatInputCommand()) {

    // /setup-ticket
    if (interaction.commandName === 'setup-ticket') {
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle('🎫 Centro Assistenza & Preventivi — PhantomDevelopment')
        .setDescription(
          'Seleziona una delle categorie qui sotto per aprire un ticket privato con il nostro team.\n\n' +
          '🛠️ **Assistenza** — Supporto tecnico su progetti già consegnati o account sito.\n' +
          '🌐 **Site Web Development** — Richiedi un sito web su misura.\n' +
          '🤖 **Bot Discord** — Richiedi un bot Discord personalizzato.\n\n' +
          '*Ti verranno richiesti Nome e Cognome e l\'Email collegata a **phantomdev.it**.*'
        )
        .setFooter({ text: 'PhantomDevelopment • phantomdev.it' });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('ticket_assistenza')
          .setLabel('Assistenza')
          .setEmoji('🛠️')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId('ticket_web')
          .setLabel('Site Web Development')
          .setEmoji('🌐')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('ticket_bot')
          .setLabel('Bot Discord')
          .setEmoji('🤖')
          .setStyle(ButtonStyle.Success)
      );

      await interaction.channel.send({ embeds: [embed], components: [row] });
      return interaction.reply({ content: '✅ Pannello ticket inviato!', ephemeral: true });
    }

    // /recensione
    if (interaction.commandName === 'recensione') {
      const stelle = interaction.options.getInteger('stelle');
      const servizio = interaction.options.getString('servizio');
      const commento = interaction.options.getString('commento');
      const reviewChannel = interaction.guild.channels.cache.get(CONFIG.REVIEWS_CHANNEL_ID);

      if (!reviewChannel) {
        return interaction.reply({ content: '❌ Canale recensioni non configurato.', ephemeral: true });
      }

      const starsText = '⭐'.repeat(stelle);
      const reviewEmbed = new EmbedBuilder()
        .setColor(0xfacc15)
        .setTitle('⭐ Nuova Recensione Cliente')
        .setAuthor({
          name: interaction.user.tag,
          iconURL: interaction.user.displayAvatarURL({ dynamic: true })
        })
        .addFields(
          { name: 'Valutazione', value: `${starsText} (${stelle}/5)`, inline: true },
          { name: 'Servizio', value: servizio, inline: true },
          { name: 'Recensione', value: commento }
        )
        .setFooter({ text: 'PhantomDevelopment • Verificato' })
        .setTimestamp();

      await reviewChannel.send({ embeds: [reviewEmbed] });
      return interaction.reply({ content: '✅ Grazie! La tua recensione è stata pubblicata.', ephemeral: true });
    }

    // /log-pagamento
    if (interaction.commandName === 'log-pagamento') {
      const cliente = interaction.options.getString('cliente');
      const email = interaction.options.getString('email');
      const servizio = interaction.options.getString('servizio');
      const importo = interaction.options.getString('importo');
      const metodo = interaction.options.getString('metodo');
      const payChannel = interaction.guild.channels.cache.get(CONFIG.PAYMENT_LOG_CHANNEL_ID);

      if (!payChannel) {
        return interaction.reply({ content: '❌ Canale log pagamenti non configurato.', ephemeral: true });
      }

      const payEmbed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle('💰 Nuovo Pagamento Registrato')
        .addFields(
          { name: 'Cliente', value: cliente, inline: true },
          { name: 'Email Sito', value: email, inline: true },
          { name: 'Importo', value: importo, inline: true },
          { name: 'Servizio', value: servizio, inline: true },
          { name: 'Metodo', value: metodo, inline: true },
          { name: 'Registrato da', value: `${interaction.user}`, inline: true }
        )
        .setTimestamp();

      await payChannel.send({ embeds: [payEmbed] });
      return interaction.reply({ content: '✅ Pagamento registrato nei log.', ephemeral: true });
    }
  }

  // --- BOTTONI APERTURA TICKET -> MOSTRA MODAL ---
  if (interaction.isButton()) {
    const categories = {
      ticket_assistenza: { code: 'assistenza', title: 'Assistenza' },
      ticket_web: { code: 'web', title: 'Site Web Development' },
      ticket_bot: { code: 'bot', title: 'Bot Discord' }
    };

    if (categories[interaction.customId]) {
      const selected = categories[interaction.customId];

      const modal = new ModalBuilder()
        .setCustomId(`modal_ticket_${selected.code}`)
        .setTitle(`Ticket: ${selected.title}`);

      const nomeCognomeInput = new TextInputBuilder()
        .setCustomId('nome_cognome')
        .setLabel('Nome e Cognome')
        .setPlaceholder('Es. Mario Rossi')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const emailSitoInput = new TextInputBuilder()
        .setCustomId('email_sito')
        .setLabel('Email collegata al sito web (phantomdev.it)')
        .setPlaceholder('Es. mario.rossi@gmail.com')
        .setStyle(TextInputStyle.Short)
        .setRequired(true);

      const descrizioneInput = new TextInputBuilder()
        .setCustomId('descrizione')
        .setLabel('Descrivi la tua richiesta')
        .setPlaceholder('Spiega nel dettaglio cosa ti serve...')
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true);

      modal.addComponents(
        new ActionRowBuilder().addComponents(nomeCognomeInput),
        new ActionRowBuilder().addComponents(emailSitoInput),
        new ActionRowBuilder().addComponents(descrizioneInput)
      );

      return interaction.showModal(modal);
    }

    // --- BOTTONE CHIUSURA TICKET ---
    if (interaction.customId === 'chiudi_ticket') {
      const logChannel = interaction.guild.channels.cache.get(CONFIG.TICKET_LOG_CHANNEL_ID);

      if (logChannel) {
        const closeLogEmbed = new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle('🔒 Ticket Chiuso')
          .addFields(
            { name: 'Canale', value: interaction.channel.name, inline: true },
            { name: 'Chiuso da', value: `${interaction.user} (${interaction.user.tag})`, inline: true }
          )
          .setTimestamp();

        await logChannel.send({ embeds: [closeLogEmbed] });
      }

      await interaction.reply('🔒 Chiusura del ticket in corso tra 5 secondi...');
      setTimeout(() => {
        interaction.channel.delete().catch(() => {});
      }, 5000);
    }
  }

  // --- INVIO MODAL -> CREAZIONE CANALE TICKET + LOG ---
  if (interaction.isModalSubmit() && interaction.customId.startsWith('modal_ticket_')) {
    const tipo = interaction.customId.replace('modal_ticket_', '');
    const labels = {
      assistenza: 'Assistenza',
      web: 'Site Web Development',
      bot: 'Bot Discord'
    };

    const sezione = labels[tipo] || 'Generale';
    const nomeCognome = interaction.fields.getTextInputValue('nome_cognome');
    const emailSito = interaction.fields.getTextInputValue('email_sito');
    const descrizione = interaction.fields.getTextInputValue('descrizione');

    const safeUsername = interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '');
    const channelName = `ticket-${tipo}-${safeUsername}`;

    const ticketChannel = await interaction.guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: CONFIG.TICKET_CATEGORY_ID || null,
      permissionOverwrites: [
        {
          id: interaction.guild.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles
          ]
        },
        {
          id: CONFIG.STAFF_ROLE_ID,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels
          ]
        }
      ]
    });

    const ticketEmbed = new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle(`🎫 Nuovo Ticket — ${sezione}`)
      .setDescription(`Ciao ${interaction.user}, lo staff ti risponderà il prima possibile.`)
      .addFields(
        { name: '👤 Nome e Cognome', value: nomeCognome, inline: true },
        { name: '📧 Email Sito Web', value: emailSito, inline: true },
        { name: '📂 Sezione', value: sezione, inline: true },
        { name: '📝 Descrizione Richiesta', value: descrizione }
      )
      .setFooter({ text: 'PhantomDevelopment • phantomdev.it' })
      .setTimestamp();

    const closeRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('chiudi_ticket')
        .setLabel('Chiudi Ticket')
        .setEmoji('🔒')
        .setStyle(ButtonStyle.Danger)
    );

    await ticketChannel.send({
      content: `${interaction.user} | <@&${CONFIG.STAFF_ROLE_ID}>`,
      embeds: [ticketEmbed],
      components: [closeRow]
    });

    // Log apertura ticket
    const logChannel = interaction.guild.channels.cache.get(CONFIG.TICKET_LOG_CHANNEL_ID);
    if (logChannel) {
      const logEmbed = new EmbedBuilder()
        .setColor(0x3b82f6)
        .setTitle('📩 Nuovo Ticket Aperto')
        .addFields(
          { name: 'Utente Discord', value: `${interaction.user} (${interaction.user.tag})`, inline: true },
          { name: 'Canale', value: `${ticketChannel}`, inline: true },
          { name: 'Sezione', value: sezione, inline: true },
          { name: 'Nome e Cognome', value: nomeCognome, inline: true },
          { name: 'Email Sito', value: emailSito, inline: true },
          { name: 'Richiesta', value: descrizione }
        )
        .setTimestamp();

      await logChannel.send({ embeds: [logEmbed] });
    }

    return interaction.reply({
      content: `✅ Ticket creato con successo! Vai su ${ticketChannel}`,
      ephemeral: true
    });
  }
});

client.login(CONFIG.TOKEN);
