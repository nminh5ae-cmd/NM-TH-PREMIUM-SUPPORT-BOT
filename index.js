require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Events,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
  REST,
  Routes,
} = require('discord.js');
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
} = require('@discordjs/voice');
const play = require('play-dl');
const { GoogleGenAI } = require('@google/genai');
const { google } = require('googleapis');

// ==========================================
// 0. KHAI BÁO TOÀN BỘ SLASH COMMANDS (/)
// ==========================================
const commands = [
  // 1. ROLE
  new SlashCommandBuilder()
    .setName('role')
    .setDescription('Cấp hoặc gỡ role cho thành viên')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addRoleOption(opt => opt.setName('role').setDescription('Role cần gán/gỡ').setRequired(true))
    .addStringOption(opt =>
      opt.setName('action')
        .setDescription('Hành động')
        .setRequired(true)
        .addChoices(
          { name: 'Cấp role (add)', value: 'add' },
          { name: 'Gỡ role (remove)', value: 'remove' }
        )
    ),

  // 2. TICKET SETUP
  new SlashCommandBuilder()
    .setName('ticket-setup')
    .setDescription('Gửi bảng nút bấm mở Ticket hỗ trợ')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh đặt bảng Ticket').setRequired(true)),

  // 3. BAN
  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Cấm vĩnh viễn thành viên khỏi server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Lý do')),

  // 4. KICK
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Đuổi thành viên khỏi server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Lý do')),

  // 5. MUTE (Timeout)
  new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Cấm chat thành viên (Timeout)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addIntegerOption(opt => opt.setName('minutes').setDescription('Số phút mute').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Lý do')),

  // 6. PLAY & STOP
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Phát nhạc từ link YouTube hoặc tên bài hát')
    .addStringOption(opt => opt.setName('url').setDescription('Link YouTube hoặc tên bài hát').setRequired(true)),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Dừng phát nhạc và thoát kênh thoại'),

  // 7. GAME
  new SlashCommandBuilder()
    .setName('game')
    .setDescription('Chơi minigame giải trí')
    .addStringOption(opt =>
      opt.setName('type')
        .setDescription('Chọn trò chơi')
        .setRequired(true)
        .addChoices(
          { name: 'Tung xúc xắc (1-6)', value: 'dice' },
          { name: 'Tung đồng xu (Sấp/Ngửa)', value: 'coin' },
          { name: 'Oẳn tù tì (Kéo)', value: 'keo' },
          { name: 'Oẳn tù tì (Búa)', value: 'bua' },
          { name: 'Oẳn tù tì (Bao)', value: 'bao' }
        )
    ),

  // 8. EVENT
  new SlashCommandBuilder()
    .setName('event')
    .setDescription('Tạo thông báo sự kiện có nút đăng ký tham gia')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageEvents)
    .addStringOption(opt => opt.setName('title').setDescription('Tên sự kiện').setRequired(true))
    .addStringOption(opt => opt.setName('time').setDescription('Thời gian diễn ra').setRequired(true))
    .addStringOption(opt => opt.setName('desc').setDescription('Mô tả chi tiết').setRequired(true)),

  // 9. WELCOME
  new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('Gửi thử tin nhắn chào mừng thành viên mới')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  // 10. GOODBYE
  new SlashCommandBuilder()
    .setName('goodbye')
    .setDescription('Gửi thử tin nhắn tạm biệt thành viên rời server')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  // 11. MESSAGE (Admin dùng bot nhại lại tin nhắn)
  new SlashCommandBuilder()
    .setName('message')
    .setDescription('Dùng bot gửi lại tin nhắn của Admin')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt => opt.setName('content').setDescription('Nội dung tin nhắn bot sẽ gửi').setRequired(true))
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh muốn gửi (để trống nếu gửi tại đây)')),

  // 12. DUYET (Admin duyệt thẳng VIP & cấp quyền Google Drive)
  new SlashCommandBuilder()
    .setName('duyet')
    .setDescription('Duyệt Premium VIP và cấp quyền Google Drive cho khách')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(opt => opt.setName('user').setDescription('Khách hàng cần duyệt').setRequired(true))
    .addStringOption(opt => opt.setName('email').setDescription('Email Google Drive của khách').setRequired(true)),
].map(cmd => cmd.toJSON());

// --- KHỞI TẠO AI GEMINI ---
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const SYSTEM_PROMPT = `Bạn là trợ lý AI của server Discord chuyên về Football Editing (comp, folder, SCP, preset Alight Motion & After Effects). 
Trả lời ngắn gọn, thân thiện bằng tiếng Việt. Nếu khách hỏi mua gói Premium VIP, hướng dẫn họ vào kênh buy-premium hoặc mở ticket ở kênh open-ticket.`;

// --- KHỞI TẠO GOOGLE DRIVE API (đã xử lý sạch dấu " và \n) ---
const privateKey = process.env.GOOGLE_PRIVATE_KEY
  ?.replace(/^"|"$/g, '')
  .replace(/\\n/g, '\n');

const auth = new google.auth.JWT(
  process.env.GOOGLE_CLIENT_EMAIL,
  null,
  privateKey,
  ['https://www.googleapis.com/auth/drive']
);
const drive = google.drive({ version: 'v3', auth });

// --- BỘ NHỚ TẠM CHO EVENT & PHÁT NHẠC ---
const eventParticipants = new Map();
const guildPlayers = new Map();

// --- KHỞI TẠO DISCORD CLIENT ---
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.once(Events.ClientReady, async (c) => {
  console.log(`✅ Bot đã online với tên: ${c.user.tag}`);
  try {
    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
    await rest.put(Routes.applicationCommands(c.user.id), { body: commands });
    console.log('✅ Đã đăng ký toàn bộ Slash Commands!');
  } catch (err) {
    console.error('❌ Lỗi đăng ký Slash Commands:', err);
  }
});

// ==========================================
// 1A. CHÀO MỪNG THÀNH VIÊN MỚI (WELCOME)
// ==========================================
client.on(Events.GuildMemberAdd, async (member) => {
  const channel = member.guild.channels.cache.get(process.env.WELCOME_CHANNEL_ID);
  if (!channel) return;

  const welcomeEmbed = new EmbedBuilder()
    .setColor('#00b0f4')
    .setTitle(`👋 Chào mừng ${member.user.username} đã đến với Server!`)
    .setDescription(
      `Chào mừng ${member} gia nhập cộng đồng **Football Editing**!\n` +
      `• Đọc nội quy tại kênh **📕┃rules**\n` +
      `• Xem nhá hàng comp & preset mới tại **TEASER**\n` +
      `• Muốn mở khóa toàn bộ kho Comp, SCP, AM/AE Preset? Ghé ngay **👑┃buy-premium**!`
    )
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `Thành viên thứ #${member.guild.memberCount}` })
    .setTimestamp();

  await channel.send({ embeds: [welcomeEmbed] });
});

// ==========================================
// 1B. TẠM BIỆT THÀNH VIÊN RỜI SERVER (GOODBYE)
// ==========================================
client.on(Events.GuildMemberRemove, async (member) => {
  const channelId = process.env.GOODBYE_CHANNEL_ID || process.env.WELCOME_CHANNEL_ID;
  const channel = member.guild.channels.cache.get(channelId);
  if (!channel) return;

  const goodbyeEmbed = new EmbedBuilder()
    .setColor('#e74c3c')
    .setTitle(`👋 Tạm biệt ${member.user.username}!`)
    .setDescription(
      `**${member.user.tag}** đã rời khỏi server.\n` +
      `Cảm ơn bạn đã đồng hành cùng cộng đồng **Football Editing**! Hẹn gặp lại.`
    )
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `Thành viên còn lại: ${member.guild.memberCount}` })
    .setTimestamp();

  await channel.send({ embeds: [goodbyeEmbed] });
});

// ==========================================
// 2. XỬ LÝ TIN NHẮN (TICKET, ĐĂNG KÝ EMAIL & CHAT AI)
// ==========================================
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  // --- A. Admin gõ !setup-ticket ---
  if (
    message.content === '!setup-ticket' &&
    message.member.permissions.has(PermissionFlagsBits.Administrator)
  ) {
    const embed = new EmbedBuilder()
      .setColor('#f1c40f')
      .setTitle('🎫 HỖ TRỢ & MUA PREMIUM VIP')
      .setDescription(
        'Nhấn nút bên dưới để mở phòng chat riêng với Admin khi bạn cần:\n' +
        '• Mua gói **Premium VIP** / gửi bill thanh toán\n' +
        '• Đăng ký Email nhận quyền Google Drive\n' +
        '• Báo lỗi link tải hoặc báo cáo leak tài nguyên'
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('open_ticket_btn')
        .setLabel('Mở Ticket')
        .setEmoji('📩')
        .setStyle(ButtonStyle.Primary)
    );

    await message.channel.send({ embeds: [embed], components: [row] });
    return message.delete().catch(() => {});
  }

  // --- B. Khách gõ !dangky email@gmail.com ---
  if (message.content.startsWith('!dangky ')) {
    const email = message.content.split(' ')[1]?.trim();
    if (!email || !email.includes('@')) {
      return message.reply('Vui lòng nhập đúng định dạng: `!dangky emailcuaban@gmail.com`');
    }

    const approveEmbed = new EmbedBuilder()
      .setColor('#2ecc71')
      .setTitle('📩 Yêu cầu duyệt quyền Google Drive & VIP')
      .addFields(
        { name: 'Khách hàng', value: `${message.author} (${message.author.id})`, inline: true },
        { name: 'Email Google', value: `\`${email}\``, inline: true }
      );

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`approve_vip:${message.author.id}:${email}`)
        .setLabel('Duyệt VIP & Cấp Drive')
        .setEmoji('✅')
        .setStyle(ButtonStyle.Success)
    );

    return message.reply({ embeds: [approveEmbed], components: [row] });
  }

  // --- C. Bot AI Gemini trả lời khi được tag (@TênBot) ---
  if (message.mentions.has(client.user)) {
    const userQuestion = message.content.replace(`<@${client.user.id}>`, '').trim();
    if (!userQuestion) {
      return message.reply('Chào bạn! Bạn cần hỗ trợ gì về comp, preset hay mua Premium VIP?');
    }

    try {
      await message.channel.sendTyping();
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `${SYSTEM_PROMPT}\n\nKhách hỏi: ${userQuestion}`,
      });

      await message.reply(response.text);
    } catch (error) {
      console.error(error);
      await message.reply('Mình đang gặp chút sự cố kết nối, bạn thử lại hoặc mở ticket nhé!');
    }
  }
});

// ==========================================
// 3. XỬ LÝ NÚT BẤM & SLASH COMMANDS (/)
// ==========================================
client.on(Events.InteractionCreate, async (interaction) => {
  // ---------- A. XỬ LÝ NÚT BẤM ----------
  if (interaction.isButton()) {
    // --- Mở Ticket ---
    if (interaction.customId === 'open_ticket_btn') {
      const ticketChannel = await interaction.guild.channels.create({
        name: `ticket-${interaction.user.username}`,
        type: ChannelType.GuildText,
        parent: process.env.TICKET_CATEGORY_ID || null,
        permissionOverwrites: [
          {
            id: interaction.guild.id,
            deny: [PermissionFlagsBits.ViewChannel],
          },
          {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
          },
          ...(process.env.ADMIN_ROLE_ID
            ? [
                {
                  id: process.env.ADMIN_ROLE_ID,
                  allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
                },
              ]
            : []),
        ],
      });

      const closeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('close_ticket_btn')
          .setLabel('Đóng Ticket')
          .setEmoji('🔒')
          .setStyle(ButtonStyle.Danger)
      );

      await ticketChannel.send({
        content: `Chào ${interaction.user}, vui lòng gửi bill thanh toán và gõ \`!dangky <email>\` để Admin duyệt **Premium VIP** nhé!`,
        components: [closeRow],
      });

      return interaction.reply({
        content: `Đã mở ticket của bạn tại: ${ticketChannel}`,
        ephemeral: true,
      });
    }

    // --- Đóng Ticket ---
    if (interaction.customId === 'close_ticket_btn') {
      await interaction.reply('Ticket sẽ được đóng và xóa sau 5 giây...');
      setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
      return;
    }

    // --- Duyệt VIP & Cấp quyền Google Drive ---
    if (interaction.customId.startsWith('approve_vip:')) {
      if (
        !interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID) &&
        !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
      ) {
        return interaction.reply({ content: 'Chỉ Admin mới có quyền duyệt!', ephemeral: true });
      }

      const [, userId, email] = interaction.customId.split(':');
      await interaction.deferReply();

      try {
        await drive.permissions.create({
          fileId: process.env.GOOGLE_DRIVE_FOLDER_ID,
          requestBody: {
            type: 'user',
            role: 'reader',
            emailAddress: email,
          },
          sendNotificationEmail: true,
        });

        const targetMember = await interaction.guild.members.fetch(userId);
        await targetMember.roles.add(process.env.VIP_ROLE_ID);

        await interaction.message.edit({ components: [] });
        await interaction.editReply(
          `✅ Đã cấp role **Premium VIP** cho ${targetMember} và chia sẻ quyền Google Drive tới email \`${email}\`!`
        );
      } catch (err) {
        console.error(err);
        await interaction.editReply(`❌ Có lỗi khi duyệt: \`${err.message}\``);
      }
      return;
    }

    // --- Nút tham gia Event ---
    if (interaction.customId.startsWith('join_event_')) {
      const msgId = interaction.message.id;
      if (!eventParticipants.has(msgId)) eventParticipants.set(msgId, new Set());
      const users = eventParticipants.get(msgId);

      if (users.has(interaction.user.id)) {
        users.delete(interaction.user.id);
        await interaction.reply({ content: '❌ Bạn đã hủy tham gia sự kiện.', ephemeral: true });
      } else {
        users.add(interaction.user.id);
        await interaction.reply({ content: '✅ Bạn đã đăng ký tham gia sự kiện thành công!', ephemeral: true });
      }

      const oldEmbed = EmbedBuilder.from(interaction.message.embeds[0]);
      oldEmbed.setFooter({ text: `Số người tham gia: ${users.size}` });
      return interaction.message.edit({ embeds: [oldEmbed] });
    }
  }

  // ---------- B. XỬ LÝ SLASH COMMANDS (/) ----------
  if (!interaction.isChatInputCommand()) return;
  const { commandName } = interaction;

  try {
    // 1. /role
    if (commandName === 'role') {
      const user = interaction.options.getMember('user');
      const role = interaction.options.getRole('role');
      const action = interaction.options.getString('action');
      if (action === 'add') {
        await user.roles.add(role);
        return interaction.reply(`✅ Đã cấp role **${role.name}** cho ${user}.`);
      } else {
        await user.roles.remove(role);
        return interaction.reply(`✅ Đã gỡ role **${role.name}** khỏi ${user}.`);
      }
    }

    // 2. /ticket-setup
    if (commandName === 'ticket-setup') {
      const channel = interaction.options.getChannel('channel');
      const embed = new EmbedBuilder()
        .setColor('#f1c40f')
        .setTitle('🎫 HỖ TRỢ & MUA PREMIUM VIP')
        .setDescription(
          'Nhấn nút bên dưới để mở phòng chat riêng với Admin khi bạn cần:\n' +
          '• Mua gói **Premium VIP** / gửi bill thanh toán\n' +
          '• Đăng ký Email nhận quyền Google Drive\n' +
          '• Báo lỗi link tải hoặc báo cáo leak tài nguyên'
        );
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('open_ticket_btn')
          .setLabel('Mở Ticket')
          .setEmoji('📩')
          .setStyle(ButtonStyle.Primary)
      );
      await channel.send({ embeds: [embed], components: [row] });
      return interaction.reply({ content: `✅ Đã gửi bảng Ticket vào ${channel}.`, ephemeral: true });
    }

    // 3. /ban
    if (commandName === 'ban') {
      const user = interaction.options.getMember('user');
      const reason = interaction.options.getString('reason') || 'Không có lý do';
      await user.ban({ reason });
      return interaction.reply(`🔨 Đã **ban** ${user.user.tag} | Lý do: ${reason}`);
    }

    // 4. /kick
    if (commandName === 'kick') {
      const user = interaction.options.getMember('user');
      const reason = interaction.options.getString('reason') || 'Không có lý do';
      await user.kick(reason);
      return interaction.reply(`👢 Đã **kick** ${user.user.tag} | Lý do: ${reason}`);
    }

    // 5. /mute
    if (commandName === 'mute') {
      const user = interaction.options.getMember('user');
      const minutes = interaction.options.getInteger('minutes');
      const reason = interaction.options.getString('reason') || 'Không có lý do';
      await user.timeout(minutes * 60 * 1000, reason);
      return interaction.reply(`🔇 Đã **mute** ${user.user.tag} trong **${minutes} phút** | Lý do: ${reason}`);
    }

    // 6. /play & /stop
    if (commandName === 'play') {
      const voiceChannel = interaction.member.voice.channel;
      if (!voiceChannel) return interaction.reply({ content: '⚠️ Bạn cần vào kênh thoại trước!', ephemeral: true });
      let query = interaction.options.getString('url').trim();
      await interaction.deferReply();

      // Làm sạch link youtu.be và bỏ ?si=...
      if (query.includes('youtu.be/')) {
        const videoId = query.split('youtu.be/')[1].split(/[?&]/)[0];
        query = `https://www.youtube.com/watch?v=${videoId}`;
      } else if (query.includes('youtube.com/watch')) {
        const urlObj = new URL(query);
        const videoId = urlObj.searchParams.get('v');
        if (videoId) query = `https://www.youtube.com/watch?v=${videoId}`;
      }

      let targetUrl = query;
      let songTitle = query;

      if (!query.startsWith('http://') && !query.startsWith('https://')) {
        const searchResults = await play.search(query, { limit: 1 });
        if (!searchResults.length) {
          return interaction.editReply('❌ Không tìm thấy bài hát phù hợp trên YouTube.');
        }
        targetUrl = searchResults[0].url;
        songTitle = searchResults[0].title;
      }

      const stream = await play.stream(targetUrl);
      const resource = createAudioResource(stream.stream, { inputType: stream.type });
      const player = createAudioPlayer();
      const connection = joinVoiceChannel({
        channelId: voiceChannel.id,
        guildId: interaction.guild.id,
        adapterCreator: interaction.guild.voiceAdapterCreator,
      });

      player.play(resource);
      connection.subscribe(player);
      guildPlayers.set(interaction.guild.id, { connection, player });

      player.on(AudioPlayerStatus.Idle, () => {
        connection.destroy();
        guildPlayers.delete(interaction.guild.id);
      });

      return interaction.editReply(`🎵 Đang phát nhạc: **${songTitle}**\n${targetUrl}`);
    }

    if (commandName === 'stop') {
      const session = guildPlayers.get(interaction.guild.id);
      if (!session) return interaction.reply({ content: 'Không có nhạc nào đang phát.', ephemeral: true });
      session.player.stop();
      session.connection.destroy();
      guildPlayers.delete(interaction.guild.id);
      return interaction.reply('⏹️ Đã dừng nhạc và rời kênh thoại.');
    }

    // 7. /game
    if (commandName === 'game') {
      const type = interaction.options.getString('type');
      if (type === 'dice') {
        const roll = Math.floor(Math.random() * 6) + 1;
        return interaction.reply(`🎲 Bạn tung được **${roll} nút**!`);
      }
      if (type === 'coin') {
        const res = Math.random() < 0.5 ? 'Sấp' : 'Ngửa';
        return interaction.reply(`🪙 Kết quả tung đồng xu: **${res}**!`);
      }
      const choices = { keo: '✌️ Kéo', bua: '✊ Búa', bao: '🖐️ Bao' };
      const keys = Object.keys(choices);
      const botPick = keys[Math.floor(Math.random() * keys.length)];
      let result = 'Hòa!';
      if (
        (type === 'keo' && botPick === 'bao') ||
        (type === 'bua' && botPick === 'keo') ||
        (type === 'bao' && botPick === 'bua')
      ) result = 'Bạn THẮNG 🎉';
      else if (type !== botPick) result = 'Bot THẮNG 😎';
      return interaction.reply(`Bạn chọn ${choices[type]} | Bot chọn ${choices[botPick]} → **${result}**`);
    }

    // 8. /event
    if (commandName === 'event') {
      const title = interaction.options.getString('title');
      const time = interaction.options.getString('time');
      const desc = interaction.options.getString('desc');
      const embed = new EmbedBuilder()
        .setTitle(`📅 SỰ KIỆN: ${title}`)
        .setDescription(desc)
        .addFields({ name: '⏰ Thời gian', value: time })
        .setColor('#FEE75C')
        .setFooter({ text: 'Số người tham gia: 0' });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`join_event_${Date.now()}`)
          .setLabel('✅ Tham gia / Hủy')
          .setStyle(ButtonStyle.Success)
      );
      return interaction.reply({ embeds: [embed], components: [row] });
    }

    // 9. /welcome (Gửi thử tin chào mừng)
    if (commandName === 'welcome') {
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const welcomeEmbed = new EmbedBuilder()
        .setColor('#00b0f4')
        .setTitle(`👋 Chào mừng ${interaction.user.username} đã đến với Server!`)
        .setDescription(
          `Chào mừng ${interaction.user} gia nhập cộng đồng **Football Editing**!\n` +
          `• Đọc nội quy tại kênh **📕┃rules**\n` +
          `• Xem nhá hàng comp & preset mới tại **TEASER**\n` +
          `• Muốn mở khóa toàn bộ kho Comp, SCP, AM/AE Preset? Ghé ngay **👑┃buy-premium**!`
        )
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: `Thành viên thứ #${interaction.guild.memberCount}` })
        .setTimestamp();

      await targetChannel.send({ embeds: [welcomeEmbed] });
      return interaction.reply({ content: `✅ Đã gửi thử tin nhắn chào mừng vào ${targetChannel}.`, ephemeral: true });
    }

    // 10. /goodbye (Gửi thử tin tạm biệt)
    if (commandName === 'goodbye') {
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const goodbyeEmbed = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`👋 Tạm biệt ${interaction.user.username}!`)
        .setDescription(
          `**${interaction.user.tag}** đã rời khỏi server.\n` +
          `Cảm ơn bạn đã đồng hành cùng cộng đồng **Football Editing**! Hẹn gặp lại.`
        )
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: `Thành viên còn lại: ${interaction.guild.memberCount}` })
        .setTimestamp();

      await targetChannel.send({ embeds: [goodbyeEmbed] });
      return interaction.reply({ content: `✅ Đã gửi thử tin nhắn tạm biệt vào ${targetChannel}.`, ephemeral: true });
    }

    // 11. /message (Nhại lại tin nhắn của Admin)
    if (commandName === 'message') {
      if (
        !interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID) &&
        !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
      ) {
        return interaction.reply({ content: 'Chỉ Admin mới được dùng lệnh này!', ephemeral: true });
      }
      const content = interaction.options.getString('content');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      await targetChannel.send({ content });
      return interaction.reply({ content: `✅ Đã gửi tin nhắn vào ${targetChannel}.`, ephemeral: true });
    }

    // 12. /duyet (Admin duyệt thẳng VIP & cấp Google Drive)
    if (commandName === 'duyet') {
      if (
        !interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID) &&
        !interaction.member.permissions.has(PermissionFlagsBits.Administrator)
      ) {
        return interaction.reply({ content: 'Chỉ Admin mới có quyền duyệt!', ephemeral: true });
      }

      const targetMember = interaction.options.getMember('user');
      const email = interaction.options.getString('email').trim();
      if (!email.includes('@')) {
        return interaction.reply({ content: 'Email không hợp lệ, vui lòng kiểm tra lại.', ephemeral: true });
      }

      await interaction.deferReply();

      try {
        await drive.permissions.create({
          fileId: process.env.GOOGLE_DRIVE_FOLDER_ID,
          requestBody: {
            type: 'user',
            role: 'reader',
            emailAddress: email,
          },
          sendNotificationEmail: true,
        });

        await targetMember.roles.add(process.env.VIP_ROLE_ID);

        return interaction.editReply(
          `✅ Đã cấp role **Premium VIP** cho ${targetMember} và chia sẻ quyền Google Drive tới email \`${email}\`!`
        );
      } catch (err) {
        console.error(err);
        return interaction.editReply(`❌ Có lỗi khi duyệt: \`${err.message}\``);
      }
    }
  } catch (err) {
    console.error(err);
    const msg = `❌ Lỗi: ${err.message}`;
    if (interaction.replied || interaction.deferred) {
      return interaction.followUp({ content: msg, ephemeral: true });
    }
    return interaction.reply({ content: msg, ephemeral: true });
  }
});

client.login(process.env.DISCORD_TOKEN);
