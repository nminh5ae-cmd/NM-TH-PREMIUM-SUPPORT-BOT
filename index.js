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
  NoSubscriberBehavior,
} = require('@discordjs/voice');
const play = require('play-dl');
const { GoogleGenAI } = require('@google/genai');
const { google } = require('googleapis');

// ==========================================
// 0. KHAI BÁO TOÀN BỘ SLASH COMMANDS (/)
// ==========================================
const commands = [
  // 1. WELCOME & GOODBYE
  new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('Gửi thử tin nhắn chào mừng thành viên mới')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  new SlashCommandBuilder()
    .setName('goodbye')
    .setDescription('Gửi thử tin nhắn tạm biệt thành viên rời server')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  // 2. ROLE & AUTOROLE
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

  new SlashCommandBuilder()
    .setName('autorole')
    .setDescription('Bật/tắt hoặc chọn role tự động cấp cho thành viên mới')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption(opt => opt.setName('role').setDescription('Chọn role tự động cấp (bỏ trống để tắt)')),

  // 3. TICKET SETUP
  new SlashCommandBuilder()
    .setName('ticket-setup')
    .setDescription('Gửi bảng nút bấm mở Ticket hỗ trợ')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh đặt bảng Ticket').setRequired(true)),

  // 4. QUẢN TRỊ: KICK, BAN, MUTE, MESSAGE
  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Đuổi thành viên khỏi server')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Lý do')),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Cấm vĩnh viễn thành viên khỏi server')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Lý do')),

  new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Cấm chat thành viên (Timeout)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addIntegerOption(opt => opt.setName('minutes').setDescription('Số phút mute').setRequired(true))
    .addStringOption(opt => opt.setName('reason').setDescription('Lý do')),

  new SlashCommandBuilder()
    .setName('message')
    .setDescription('Dùng bot gửi lại tin nhắn của Admin')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt => opt.setName('content').setDescription('Nội dung tin nhắn').setRequired(true))
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh muốn gửi (để trống nếu gửi tại đây)')),

  // 5. MINIGAME ĐA DẠNG
  new SlashCommandBuilder()
    .setName('game')
    .setDescription('Chơi minigame giải trí')
    .addStringOption(opt =>
      opt.setName('type')
        .setDescription('Chọn trò chơi')
        .setRequired(true)
        .addChoices(
          { name: '🎲 Tung xúc xắc (1-6)', value: 'dice' },
          { name: '🪙 Tung đồng xu (Sấp/Ngửa)', value: 'coin' },
          { name: '✌️ Oẳn tù tì (Kéo)', value: 'keo' },
          { name: '✊ Oẳn tù tì (Búa)', value: 'bua' },
          { name: '🖐️ Oẳn tù tì (Bao)', value: 'bao' },
          { name: '🎰 Quay số may mắn (1-100)', value: 'lucky' },
          { name: '🧠 Câu hỏi nhanh bóng đá / edit', value: 'quiz' },
          { name: '⚽ Đoán cầu thủ qua Emoji', value: 'emoji_quiz' }
        )
    ),

  // 6. EVENT (Nhiều sự kiện song song: Đoán số 1-100 bot tự IB, Đăng ký thường)
  new SlashCommandBuilder()
    .setName('event')
    .setDescription('Tạo sự kiện mới (Đăng ký hoặc Đoán số 1-100 trúng VIP)')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageEvents)
    .addStringOption(opt =>
      opt.setName('type')
        .setDescription('Loại sự kiện')
        .setRequired(true)
        .addChoices(
          { name: '🔢 Đoán số 1-100 trúng Premium VIP (Bot tự IB)', value: 'guess_100' },
          { name: '📅 Sự kiện đăng ký tham gia bình thường', value: 'register' }
        )
    )
    .addStringOption(opt => opt.setName('title').setDescription('Tên sự kiện').setRequired(true))
    .addStringOption(opt => opt.setName('time').setDescription('Thời gian / Hạn chốt').setRequired(true))
    .addStringOption(opt => opt.setName('desc').setDescription('Mô tả / Thể lệ').setRequired(true)),

  new SlashCommandBuilder()
    .setName('guess')
    .setDescription('Tham gia đoán số từ 1 đến 100 trong sự kiện đang mở')
    .addIntegerOption(opt =>
      opt.setName('number')
        .setDescription('Con số bạn chọn (1 - 100)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    ),

  // 7. DROP QUÀ BÍ ẨN (Sáng tạo)
  new SlashCommandBuilder()
    .setName('drop')
    .setDescription('Thả hộp quà bí ẩn: ai bấm nhanh nhất nhận quà qua IB')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt => opt.setName('title').setDescription('Tên phần quà').setRequired(true))
    .addStringOption(opt => opt.setName('reward').setDescription('Nội dung quà/link sẽ gửi riêng qua IB').setRequired(true))
    .addIntegerOption(opt => opt.setName('slots').setDescription('Số người trúng nhanh nhất (mặc định 3)')),

  // 8. CÔNG CỤ CHO FOOTBALL EDITOR (Sáng tạo)
  new SlashCommandBuilder()
    .setName('challenge')
    .setDescription('Tạo đề bài Edit ngẫu nhiên hàng tuần cho cộng đồng'),

  new SlashCommandBuilder()
    .setName('random-player')
    .setDescription('Random 1 cầu thủ + phong cách nhạc để làm edit'),

  new SlashCommandBuilder()
    .setName('tip')
    .setDescription('Xem ngẫu nhiên 1 mẹo vặt edit After Effects / Alight Motion'),

  // 9. NHẠC: PLAY & STOP
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Phát nhạc từ link YouTube hoặc tên bài hát')
    .addStringOption(opt => opt.setName('url').setDescription('Link YouTube hoặc tên bài hát').setRequired(true)),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Dừng phát nhạc và thoát kênh thoại'),

  // 10. ĐĂNG KÝ EMAIL, DUYỆT & THU HỒI LINK DRIVE LẺ
  new SlashCommandBuilder()
    .setName('register')
    .setDescription('Đăng ký Email Google Drive để chờ Admin duyệt VIP')
    .addStringOption(opt => opt.setName('email').setDescription('Gmail nhận quyền Google Drive').setRequired(true)),

  new SlashCommandBuilder()
    .setName('duyet')
    .setDescription('Duyệt VIP & cấp quyền cho 1 hoặc nhiều link Drive lẻ')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(opt => opt.setName('user').setDescription('Khách hàng cần duyệt').setRequired(true))
    .addStringOption(opt => opt.setName('email').setDescription('Email Google Drive của khách').setRequired(true))
    .addStringOption(opt =>
      opt.setName('links')
        .setDescription('1 hoặc nhiều link Drive lẻ (cách nhau bằng dấu phẩy ,)')
        .setRequired(true)
    )
    .addBooleanOption(opt =>
      opt.setName('cap_vip')
        .setDescription('Có cấp thêm role Premium VIP không? (Mặc định: Có)')
    ),

  new SlashCommandBuilder()
    .setName('thuhoi')
    .setDescription('Thu hồi quyền Google Drive lẻ & tùy chọn gỡ role Premium VIP')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(opt => opt.setName('user').setDescription('Khách hàng').setRequired(true))
    .addStringOption(opt => opt.setName('email').setDescription('Email Google cần gỡ quyền').setRequired(true))
    .addStringOption(opt => opt.setName('links').setDescription('1 hoặc nhiều link Drive lẻ (cách nhau bằng dấu phẩy ,)').setRequired(true))
    .addBooleanOption(opt => opt.setName('go_vip').setDescription('Gỡ luôn role Premium VIP? (Mặc định: Có)')),

  // 11. TÌM KIẾM GOOGLE
  new SlashCommandBuilder()
    .setName('search')
    .setDescription('Tìm kiếm thông tin nhanh trên Google')
    .addStringOption(opt => opt.setName('query').setDescription('Từ khóa cần tìm').setRequired(true)),

  // 12. GỬI QR THANH TOÁN CỦA ADMIN
  new SlashCommandBuilder()
    .setName('qr')
    .setDescription('Gửi mã QR thanh toán của Admin')
    .addStringOption(opt => opt.setName('note').setDescription('Ghi chú thêm (vd: số tiền, nội dung CK)')),
].map(cmd => cmd.toJSON());

// ==========================================
// 1. CẤU HÌNH AI GEMINI & GOOGLE DRIVE API
// ==========================================
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const SYSTEM_PROMPT = `Bạn là trợ lý AI của server Discord chuyên về Football Editing (Comp, Folder, SCP, Preset Alight Motion & After Effects).
Trả lời ngắn gọn, thân thiện, rõ ràng bằng tiếng Việt.
Thông tin mới nhất của server:
- Muốn mua Premium VIP: vào kênh buy-premium, dùng lệnh /qr để lấy mã chuyển khoản, sau đó mở ticket ở kênh open-ticket.
- Khách gửi bill và đăng ký email bằng lệnh /register email hoặc !dangky email@gmail.com.
- Admin duyệt quyền từng link Google Drive lẻ qua lệnh /duyet và thu hồi qua /thuhoi.
- Server có autorole tự động (/autorole), minigame (/game), sự kiện đoán số 1-100 trúng VIP (/guess), drop quà (/drop), challenge (/challenge), random cầu thủ (/random-player), mẹo edit (/tip), phát nhạc (/play, /stop), tìm Google (/search).`;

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

function extractDriveFileId(raw) {
  const s = raw.trim();
  const match =
    s.match(/\/folders\/([a-zA-Z0-9_-]+)/) ||
    s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    s.match(/\/d\/([a-zA-Z0-9_-]+)/) ||
    s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : s;
}

// --- KHO DỮ LIỆU SÁNG TẠO CHO FOOTBALL EDITOR ---
const PLAYERS = [
  'Kylian Mbappé', 'Jude Bellingham', 'Erling Haaland', 'Vinícius Jr', 'Lamine Yamal',
  'Lionel Messi', 'Cristiano Ronaldo', 'Neymar Jr', 'Kevin De Bruyne', 'Cole Palmer',
  'Jamal Musiala', 'Pedri', 'Phil Foden', 'Bukayo Saka', 'Rodri'
];
const STYLES = [
  'Phonk chậm + CC tối', 'Velocity 60fps + Shake nhẹ', 'Clean Aesthetic + Tông màu lạnh',
  'Old School Retro + Film Grain', 'Hype Beat Drop + Flash trắng', 'Storytelling + Slow-mo Twixtor'
];
const TIPS = [
  '💡 **After Effects:** Dùng `Ctrl + Alt + H` (Fit to Comp) và bật `Motion Blur` cho layer text/scale để chuyển động mượt hơn.',
  '💡 **Xuất file nét:** Export 1080x1920, 60fps, Bitrate từ 15–25 Mbps (H.264) để TikTok hạn chế bóp chất lượng.',
  '💡 **Graph Editor:** Trong velocity edit, kéo thanh handle dốc ở giữa để tạo cảm giác giật nhịp dứt khoát theo bass.',
  '💡 **Alight Motion:** Đặt keyframe cách nhau 10–15 frame trước khi vào drop, thêm Gaussian Blur nhẹ ở đỉnh chuyển cảnh.',
  '💡 **Âm thanh:** Hạ nhẹ âm gốc sân vận động xuống `-12dB` khi tiếng crowd hòa vào đoạn build-up nhạc.'
];
const EMOJI_QUIZZES = [
  { hint: '🇫🇷 🐢 ⚡ ⚪', answer: 'Kylian Mbappé' },
  { hint: '🇦🇷 🐐 8️⃣ 🏆', answer: 'Lionel Messi' },
  { hint: '🇵🇹 7️⃣ 💪 👑', answer: 'Cristiano Ronaldo' },
  { hint: '🇳🇴 🤖 ⚽ 💙', answer: 'Erling Haaland' },
  { hint: '🇧🇷 🪄 🕺 🎯', answer: 'Neymar Jr' },
  { hint: '🇪🇸 💎 1️⃣7️⃣ 🔵🔴', answer: 'Lamine Yamal' }
];

// --- BỘ NHỚ TẠM ---
const eventParticipants = new Map();
const activeGuessEvents = new Map();
const activeDrops = new Map(); // msgId -> { title, reward, slots, winners: Set }
const guildPlayers = new Map();
const guildAutoRoles = new Map();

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
    console.log('✅ Đã đăng ký toàn bộ Slash Commands mới nhất!');
  } catch (err) {
    console.error('❌ Lỗi đăng ký Slash Commands:', err);
  }
});

// ==========================================
// 2. WELCOME, AUTOROLE & GOODBYE
// ==========================================
client.on(Events.GuildMemberAdd, async (member) => {
  const autoRoleId = guildAutoRoles.get(member.guild.id) || process.env.AUTO_ROLE_ID;
  if (autoRoleId) {
    await member.roles.add(autoRoleId).catch(err =>
      console.error('Lỗi autorole:', err.message)
    );
  }

  const channel = member.guild.channels.cache.get(process.env.WELCOME_CHANNEL_ID);
  if (!channel) return;

  const welcomeEmbed = new EmbedBuilder()
    .setColor('#00b0f4')
    .setTitle(`👋 Chào mừng ${member.user.username} đã đến với Server!`)
    .setDescription(
      `Chào mừng ${member} gia nhập cộng đồng **Football Editing**!\n` +
      `• Đọc nội quy tại kênh **📕┃rules**\n` +
      `• Xem nhá hàng comp & preset mới tại **TEASER**\n` +
      `• Mua **Premium VIP**: ghé ngay **👑┃buy-premium** hoặc gõ \`/qr\`!`
    )
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `Thành viên thứ #${member.guild.memberCount}` })
    .setTimestamp();

  await channel.send({ embeds: [welcomeEmbed] });
});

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
// 3. XỬ LÝ TIN NHẮN (!setup-ticket, !dangky, AUTO-FAQ, TAG AI)
// ==========================================
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  // Auto-FAQ nhẹ cho khách hỏi giá / mua VIP / chuyển khoản (không cần tag)
  const lower = message.content.toLowerCase();
  if (
    !message.mentions.has(client.user) &&
    !message.content.startsWith('!') &&
    !message.content.startsWith('/') &&
    (lower === 'mua vip' || lower === 'giá vip' || lower === 'xin qr' || lower === 'stk')
  ) {
    return message.reply(
      '👑 **Hướng dẫn mua Premium VIP nhanh:**\n' +
      '1. Gõ `/qr` để lấy mã thanh toán.\n' +
      '2. Bấm nút **Mở Ticket** ở kênh hỗ trợ để gửi bill & `/register <email>`.'
    );
  }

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
        '• Đăng ký Email nhận quyền Google Drive (`/register`)\n' +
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

  if (message.content.startsWith('!dangky ')) {
    const email = message.content.split(' ')[1]?.trim();
    if (!email || !email.includes('@')) {
      return message.reply('Vui lòng nhập đúng định dạng: `!dangky emailcuaban@gmail.com`');
    }

    const approveEmbed = new EmbedBuilder()
      .setColor('#2ecc71')
      .setTitle('📩 Yêu cầu đăng ký Email nhận Google Drive')
      .addFields(
        { name: 'Khách hàng', value: `${message.author} (${message.author.id})`, inline: true },
        { name: 'Email Google', value: `\`${email}\``, inline: true }
      )
      .setFooter({ text: 'Admin dùng lệnh /duyet user:@khach email:... links:... để cấp từng link lẻ' });

    return message.reply({ embeds: [approveEmbed] });
  }

  if (message.mentions.has(client.user)) {
    const userQuestion = message.content.replace(`<@${client.user.id}>`, '').trim();
    if (!userQuestion) {
      return message.reply('Chào bạn! Bạn cần hỗ trợ gì về comp, preset hay mua Premium VIP? Tag mình kèm câu hỏi nhé!');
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
      await message.reply('Mình đang gặp chút sự cố kết nối AI, bạn thử lại hoặc mở ticket nhé!');
    }
  }
});

// ==========================================
// 4. XỬ LÝ NÚT BẤM & SLASH COMMANDS (/)
// ==========================================
client.on(Events.InteractionCreate, async (interaction) => {
  // ---------- A. NÚT BẤM ----------
  if (interaction.isButton()) {
    // MỞ TICKET (Đã sửa lỗi không phản hồi kịp thời)
    if (interaction.customId === 'open_ticket_btn') {
      await interaction.deferReply({ ephemeral: true });

      try {
        const parentId = process.env.TICKET_CATEGORY_ID;
        const validCategory =
          parentId && interaction.guild.channels.cache.get(parentId)?.type === ChannelType.GuildCategory
            ? parentId
            : null;

        const ticketChannel = await interaction.guild.channels.create({
          name: `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}`,
          type: ChannelType.GuildText,
          parent: validCategory,
          permissionOverwrites: [
            { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
            ...(process.env.ADMIN_ROLE_ID
              ? [{ id: process.env.ADMIN_ROLE_ID, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] }]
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
          content: `Chào ${interaction.user}, vui lòng gõ \`/qr\` để lấy mã chuyển khoản, gửi bill và dùng \`/register <email>\` để Admin duyệt nhé!`,
          components: [closeRow],
        });

        return interaction.editReply({ content: `✅ Đã mở ticket của bạn tại: ${ticketChannel}` });
      } catch (err) {
        console.error('Lỗi mở ticket:', err);
        return interaction.editReply({
          content: `❌ Không thể tạo ticket: \`${err.message}\`\n(Hãy kiểm tra bot đã có quyền **Manage Channels** chưa.)`,
        });
      }
    }

    if (interaction.customId === 'close_ticket_btn') {
      await interaction.reply('Ticket sẽ được đóng và xóa sau 5 giây...');
      setTimeout(() => interaction.channel.delete().catch(() => {}), 5000);
      return;
    }

    // NÚT NHẬN QUÀ /DROP
    if (interaction.customId.startsWith('claim_drop_')) {
      const drop = activeDrops.get(interaction.message.id);
      if (!drop) return interaction.reply({ content: 'Hộp quà này đã hết hạn hoặc không còn tồn tại.', ephemeral: true });
      if (drop.winners.has(interaction.user.id)) return interaction.reply({ content: 'Bạn đã nhận phần quà này rồi!', ephemeral: true });
      if (drop.winners.size >= drop.slots) return interaction.reply({ content: 'Rất tiếc, đã đủ người nhận quà nhanh nhất!', ephemeral: true });

      drop.winners.add(interaction.user.id);
      await interaction.user.send(`🎁 **Chúc mừng bạn đã nhận được "${drop.title}"!**\nPhần quà của bạn: ${drop.reward}`).catch(() => {});

      const updatedEmbed = EmbedBuilder.from(interaction.message.embeds[0])
        .setFooter({ text: `Đã nhận: ${drop.winners.size}/${drop.slots}` });
      await interaction.message.edit({
        embeds: [updatedEmbed],
        components: drop.winners.size >= drop.slots ? [] : interaction.message.components,
      });

      return interaction.reply({ content: '✅ Chúc mừng! Bot đã **IB riêng** phần quà cho bạn.', ephemeral: true });
    }

    // NÚT THAM GIA EVENT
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

  // ---------- B. SLASH COMMANDS (/) ----------
  if (!interaction.isChatInputCommand()) return;
  const { commandName } = interaction;

  try {
    // /welcome
    if (commandName === 'welcome') {
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const welcomeEmbed = new EmbedBuilder()
        .setColor('#00b0f4')
        .setTitle(`👋 Chào mừng ${interaction.user.username} đã đến với Server!`)
        .setDescription(
          `Chào mừng ${interaction.user} gia nhập cộng đồng **Football Editing**!\n` +
          `• Đọc nội quy tại kênh **📕┃rules**\n` +
          `• Xem nhá hàng comp & preset mới tại **TEASER**\n` +
          `• Mua **Premium VIP**: ghé **👑┃buy-premium** hoặc gõ \`/qr\`!`
        )
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: `Thành viên thứ #${interaction.guild.memberCount}` })
        .setTimestamp();
      await targetChannel.send({ embeds: [welcomeEmbed] });
      return interaction.reply({ content: `✅ Đã gửi thử tin chào mừng vào ${targetChannel}.`, ephemeral: true });
    }

    // /goodbye
    if (commandName === 'goodbye') {
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const goodbyeEmbed = new EmbedBuilder()
        .setColor('#e74c3c')
        .setTitle(`👋 Tạm biệt ${interaction.user.username}!`)
        .setDescription(`**${interaction.user.tag}** đã rời khỏi server. Hẹn gặp lại!`)
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: `Thành viên còn lại: ${interaction.guild.memberCount}` })
        .setTimestamp();
      await targetChannel.send({ embeds: [goodbyeEmbed] });
      return interaction.reply({ content: `✅ Đã gửi thử tin tạm biệt vào ${targetChannel}.`, ephemeral: true });
    }

    // /role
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

    // /autorole
    if (commandName === 'autorole') {
      const role = interaction.options.getRole('role');
      if (!role) {
        guildAutoRoles.delete(interaction.guild.id);
        return interaction.reply('✅ Đã **tắt** autorole tạm thời trên server.');
      }
      guildAutoRoles.set(interaction.guild.id, role.id);
      return interaction.reply(`✅ Đã cài **autorole**: thành viên mới vào sẽ tự động nhận role **${role.name}**!`);
    }

    // /ticket-setup
    if (commandName === 'ticket-setup') {
      const channel = interaction.options.getChannel('channel');
      const embed = new EmbedBuilder()
        .setColor('#f1c40f')
        .setTitle('🎫 HỖ TRỢ & MUA PREMIUM VIP')
        .setDescription(
          'Nhấn nút bên dưới để mở phòng chat riêng với Admin khi bạn cần:\n' +
          '• Mua gói **Premium VIP** / gửi bill thanh toán\n' +
          '• Đăng ký Email nhận quyền Google Drive (`/register`)\n' +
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

    // /kick, /ban, /mute, /message
    if (commandName === 'kick') {
      const user = interaction.options.getMember('user');
      const reason = interaction.options.getString('reason') || 'Không có lý do';
      await user.kick(reason);
      return interaction.reply(`👢 Đã **kick** ${user.user.tag} | Lý do: ${reason}`);
    }

    if (commandName === 'ban') {
      const user = interaction.options.getMember('user');
      const reason = interaction.options.getString('reason') || 'Không có lý do';
      await user.ban({ reason });
      return interaction.reply(`🔨 Đã **ban** ${user.user.tag} | Lý do: ${reason}`);
    }

    if (commandName === 'mute') {
      const user = interaction.options.getMember('user');
      const minutes = interaction.options.getInteger('minutes');
      const reason = interaction.options.getString('reason') || 'Không có lý do';
      await user.timeout(minutes * 60 * 1000, reason);
      return interaction.reply(`🔇 Đã **mute** ${user.user.tag} trong **${minutes} phút** | Lý do: ${reason}`);
    }

    if (commandName === 'message') {
      const content = interaction.options.getString('content');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      await targetChannel.send({ content });
      return interaction.reply({ content: `✅ Đã gửi tin nhắn vào ${targetChannel}.`, ephemeral: true });
    }

    // /game (bao gồm Emoji Quiz đoán cầu thủ)
    if (commandName === 'game') {
      const type = interaction.options.getString('type');
      if (type === 'dice') return interaction.reply(`🎲 Bạn tung được **${Math.floor(Math.random() * 6) + 1} nút**!`);
      if (type === 'coin') return interaction.reply(`🪙 Kết quả tung đồng xu: **${Math.random() < 0.5 ? 'Sấp' : 'Ngửa'}**!`);
      if (type === 'lucky') return interaction.reply(`🎰 Con số may mắn của bạn hôm nay là: **${Math.floor(Math.random() * 100) + 1}**!`);
      if (type === 'quiz') {
        const quizzes = [
          '❓ **Đố nhanh:** Phần mềm nào thường dùng làm comp football edit mượt trên PC? → *After Effects!*',
          '❓ **Đố nhanh:** Chế độ khung hình phổ biến cho clip TikTok dọc là tỉ lệ nào? → *9:16!*',
          '❓ **Đố nhanh:** Plugin Twixtor dùng để làm gì? → *Làm slow-motion mượt!*',
        ];
        return interaction.reply(quizzes[Math.floor(Math.random() * quizzes.length)]);
      }
      if (type === 'emoji_quiz') {
        const q = EMOJI_QUIZZES[Math.floor(Math.random() * EMOJI_QUIZZES.length)];
        return interaction.reply(`⚽ **Đoán cầu thủ qua Emoji:** ${q.hint}\n*(Đáp án ẩn: ||${q.answer}||)*`);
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

    // /event & /guess
    if (commandName === 'event') {
      const type = interaction.options.getString('type');
      const title = interaction.options.getString('title');
      const time = interaction.options.getString('time');
      const desc = interaction.options.getString('desc');

      if (type === 'guess_100') {
        const secret = Math.floor(Math.random() * 100) + 1;
        activeGuessEvents.set(interaction.channel.id, {
          title,
          secret,
          ended: false,
          guesses: new Map(),
        });
        console.log(`[EVENT ${title}] Số bí mật kênh ${interaction.channel.id}: ${secret}`);

        const embed = new EmbedBuilder()
          .setTitle(`🔢 SỰ KIỆN ĐOÁN SỐ 1-100: ${title}`)
          .setDescription(`${desc}\n\n👉 Gõ lệnh **` + '`/guess number:<1-100>`' + `** để tham gia!\n🏆 Ai đoán đúng **bot sẽ tự nhắn tin riêng (IB)** để nhận **Premium VIP**!`)
          .addFields({ name: '⏰ Thời gian / Hạn', value: time })
          .setColor('#2ecc71');
        return interaction.reply({ embeds: [embed] });
      }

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

    if (commandName === 'guess') {
      const ev = activeGuessEvents.get(interaction.channel.id);
      if (!ev || ev.ended) {
        return interaction.reply({ content: 'Hiện tại không có sự kiện đoán số nào đang mở ở kênh này!', ephemeral: true });
      }
      const num = interaction.options.getInteger('number');
      ev.guesses.set(interaction.user.id, num);

      if (num === ev.secret) {
        ev.ended = true;
        await interaction.user.send(
          `🎉 **CHÚC MỪNG BẠN ĐÃ TRÚNG THƯỞNG SỰ KIỆN "${ev.title}"!**\n` +
          `Con số bí mật chính xác là **${ev.secret}**.\n` +
          `Vui lòng mở Ticket trên server để Admin cấp role **Premium VIP** cho bạn nhé!`
        ).catch(() => {});
        return interaction.reply(`🎊 **CHÚC MỪNG ${interaction.user}!** Bạn đã đoán đúng số bí mật **${ev.secret}**! Bot đã **IB riêng** cho bạn để nhận **Premium VIP**!`);
      }

      return interaction.reply({
        content: `Bạn đã chọn số **${num}** (${num < ev.secret ? 'Gợi ý: Số bí mật LỚN hơn!' : 'Gợi ý: Số bí mật NHỎ hơn!'}).`,
        ephemeral: true,
      });
    }

    // /drop (Hộp quà bí ẩn)
    if (commandName === 'drop') {
      const title = interaction.options.getString('title');
      const reward = interaction.options.getString('reward');
      const slots = interaction.options.getInteger('slots') || 3;

      const embed = new EmbedBuilder()
        .setColor('#e91e63')
        .setTitle(`🎁 HỘP QUÀ BÍ ẨN: ${title}`)
        .setDescription(`Nhanh tay bấm nút bên dưới! **${slots} người đầu tiên** sẽ nhận được quà tự động qua **IB riêng**.`)
        .setFooter({ text: `Đã nhận: 0/${slots}` });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`claim_drop_${Date.now()}`)
          .setLabel('Nhận quà ngay')
          .setEmoji('🎁')
          .setStyle(ButtonStyle.Success)
      );

      const sent = await interaction.reply({ embeds: [embed], components: [row], fetchReply: true });
      activeDrops.set(sent.id, { title, reward, slots, winners: new Set() });
      return;
    }

    // /challenge, /random-player, /tip
    if (commandName === 'challenge') {
      const player = PLAYERS[Math.floor(Math.random() * PLAYERS.length)];
      const style = STYLES[Math.floor(Math.random() * STYLES.length)];
      const embed = new EmbedBuilder()
        .setColor('#9b59b6')
        .setTitle('🔥 ĐỀ BÀI EDIT TUẦN NÀY')
        .addFields(
          { name: '⚽ Cầu thủ', value: player, inline: true },
          { name: '🎬 Phong cách', value: style, inline: true },
          { name: '⏱️ Thời lượng gợi ý', value: '12 – 20 giây (9:16)', inline: false }
        )
        .setFooter({ text: 'Chúc anh em editor ra sản phẩm chất lượng!' });
      return interaction.reply({ embeds: [embed] });
    }

    if (commandName === 'random-player') {
      const player = PLAYERS[Math.floor(Math.random() * PLAYERS.length)];
      const style = STYLES[Math.floor(Math.random() * STYLES.length)];
      return interaction.reply(`🎲 Gợi ý cho clip tiếp theo của bạn: **${player}** × *${style}*!`);
    }

    if (commandName === 'tip') {
      return interaction.reply(TIPS[Math.floor(Math.random() * TIPS.length)]);
    }

    // /play & /stop
    if (commandName === 'play') {
      const voiceChannel = interaction.member.voice.channel;
      if (!voiceChannel) {
        return interaction.reply({ content: '⚠️ Bạn cần vào một kênh thoại (Voice Channel) trước khi gọi `/play`!', ephemeral: true });
      }

      let query = interaction.options.getString('url').trim();
      await interaction.deferReply();

      try {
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
          const searchResults = await play.search(query, { limit: 1, source: { youtube: 'video' } });
          if (!searchResults.length) {
            return interaction.editReply('❌ Không tìm thấy bài hát phù hợp trên YouTube.');
          }
          targetUrl = searchResults[0].url;
          songTitle = searchResults[0].title;
        }

        const stream = await play.stream(targetUrl, { discordPlayerCompatibility: true });
        const resource = createAudioResource(stream.stream, { inputType: stream.type });

        const oldSession = guildPlayers.get(interaction.guild.id);
        if (oldSession) {
          oldSession.player.stop();
          oldSession.connection.destroy();
          guildPlayers.delete(interaction.guild.id);
        }

        const player = createAudioPlayer({
          behaviors: { noSubscriber: NoSubscriberBehavior.Pause },
        });
        const connection = joinVoiceChannel({
          channelId: voiceChannel.id,
          guildId: interaction.guild.id,
          adapterCreator: interaction.guild.voiceAdapterCreator,
          selfDeaf: true,
        });

        player.play(resource);
        connection.subscribe(player);
        guildPlayers.set(interaction.guild.id, { connection, player });

        player.on(AudioPlayerStatus.Idle, () => {
          connection.destroy();
          guildPlayers.delete(interaction.guild.id);
        });

        player.on('error', (err) => {
          console.error('Lỗi phát nhạc:', err);
          connection.destroy();
          guildPlayers.delete(interaction.guild.id);
        });

        return interaction.editReply(`🎵 Đang phát nhạc: **${songTitle}**\n${targetUrl}`);
      } catch (err) {
        console.error('Lỗi lệnh /play:', err);
        return interaction.editReply(`❌ Không thể phát bài này: \`${err.message}\``);
      }
    }

    if (commandName === 'stop') {
      const session = guildPlayers.get(interaction.guild.id);
      if (!session) return interaction.reply({ content: 'Không có nhạc nào đang phát.', ephemeral: true });
      session.player.stop();
      session.connection.destroy();
      guildPlayers.delete(interaction.guild.id);
      return interaction.reply('⏹️ Đã dừng nhạc và rời kênh thoại.');
    }

    // /register
    if (commandName === 'register') {
      const email = interaction.options.getString('email').trim();
      if (!email.includes('@')) return interaction.reply({ content: 'Email không hợp lệ!', ephemeral: true });
      const embed = new EmbedBuilder()
        .setColor('#2ecc71')
        .setTitle('📩 Đăng ký Email nhận quyền Google Drive')
        .addFields(
          { name: 'Khách hàng', value: `${interaction.user} (${interaction.user.id})`, inline: true },
          { name: 'Email Google', value: `\`${email}\``, inline: true }
        )
        .setFooter({ text: 'Admin dùng /duyet để cấp từng link Drive lẻ cho khách' });
      return interaction.reply({ embeds: [embed] });
    }

    // /duyet (kèm tự động gửi Log nếu có LOG_VIP_CHANNEL_ID)
    if (commandName === 'duyet') {
      const targetMember = interaction.options.getMember('user');
      const email = interaction.options.getString('email').trim();
      const linksInput = interaction.options.getString('links').trim();
      const capVip = interaction.options.getBoolean('cap_vip') ?? true;

      if (!email.includes('@')) return interaction.reply({ content: 'Email không hợp lệ!', ephemeral: true });
      const linkList = linksInput.split(',').map(l => l.trim()).filter(Boolean);
      if (!linkList.length) return interaction.reply({ content: 'Vui lòng nhập ít nhất 1 link Drive!', ephemeral: true });

      await interaction.deferReply();
      const ok = [];
      const fail = [];

      for (const rawLink of linkList) {
        const fileId = extractDriveFileId(rawLink);
        try {
          await drive.permissions.create({
            fileId,
            requestBody: { type: 'user', role: 'reader', emailAddress: email },
            sendNotificationEmail: true,
          });
          ok.push(fileId);
        } catch (err) {
          fail.push(`${fileId} (${err.message})`);
        }
      }

      if (capVip && process.env.VIP_ROLE_ID) {
        await targetMember.roles.add(process.env.VIP_ROLE_ID).catch(() => {});
      }

      let msg = `✅ Đã xử lý duyệt cho ${targetMember} (\`${email}\`):\n`;
      if (ok.length) msg += `• **Thành công (${ok.length} link):** ${ok.map(id => `\`${id}\``).join(', ')}\n`;
      if (fail.length) msg += `• **Lỗi (${fail.length} link):** ${fail.join('; ')}\n`;
      if (capVip) msg += `• Đã cấp role **Premium VIP**.`;

      // Gửi log vào kênh LOG_VIP_CHANNEL_ID nếu đã cài trên Railway
      if (process.env.LOG_VIP_CHANNEL_ID && ok.length) {
        const logCh = interaction.guild.channels.cache.get(process.env.LOG_VIP_CHANNEL_ID);
        if (logCh) {
          const logEmbed = new EmbedBuilder()
            .setColor('#2ecc71')
            .setTitle('🧾 LOG DUYỆT VIP & DRIVE')
            .addFields(
              { name: 'Khách', value: `${targetMember} (${targetMember.id})`, inline: true },
              { name: 'Email', value: `\`${email}\``, inline: true },
              { name: 'Admin duyệt', value: `${interaction.user}`, inline: true },
              { name: 'Link ID thành công', value: ok.map(id => `\`${id}\``).join(', ') }
            )
            .setTimestamp();
          await logCh.send({ embeds: [logEmbed] }).catch(() => {});
        }
      }

      return interaction.editReply(msg);
    }

    // /thuhoi (Thu hồi quyền Drive lẻ & gỡ VIP)
    if (commandName === 'thuhoi') {
      const targetMember = interaction.options.getMember('user');
      const email = interaction.options.getString('email').trim().toLowerCase();
      const linksInput = interaction.options.getString('links').trim();
      const goVip = interaction.options.getBoolean('go_vip') ?? true;

      const linkList = linksInput.split(',').map(l => l.trim()).filter(Boolean);
      if (!linkList.length) return interaction.reply({ content: 'Vui lòng nhập ít nhất 1 link Drive!', ephemeral: true });

      await interaction.deferReply();
      const ok = [];
      const fail = [];

      for (const rawLink of linkList) {
        const fileId = extractDriveFileId(rawLink);
        try {
          const perms = await drive.permissions.list({ fileId, fields: 'permissions(id,emailAddress)' });
          const targetPerm = perms.data.permissions?.find(p => p.emailAddress?.toLowerCase() === email);
          if (!targetPerm) {
            fail.push(`${fileId} (Không tìm thấy email này)`);
            continue;
          }
          await drive.permissions.delete({ fileId, permissionId: targetPerm.id });
          ok.push(fileId);
        } catch (err) {
          fail.push(`${fileId} (${err.message})`);
        }
      }

      if (goVip && process.env.VIP_ROLE_ID) {
        await targetMember.roles.remove(process.env.VIP_ROLE_ID).catch(() => {});
      }

      let msg = `🗑️ Đã xử lý thu hồi cho ${targetMember} (\`${email}\`):\n`;
      if (ok.length) msg += `• **Đã gỡ (${ok.length} link):** ${ok.map(id => `\`${id}\``).join(', ')}\n`;
      if (fail.length) msg += `• **Lỗi (${fail.length} link):** ${fail.join('; ')}\n`;
      if (goVip) msg += `• Đã gỡ role **Premium VIP**.`;

      return interaction.editReply(msg);
    }

    // /search (Tìm kiếm Google)
    if (commandName === 'search') {
      const query = interaction.options.getString('query').trim();
      const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      const embed = new EmbedBuilder()
        .setColor('#4285F4')
        .setTitle(`🔍 Kết quả tìm kiếm Google cho: "${query}"`)
        .setDescription(`[👉 Bấm vào đây để xem kết quả trên Google](${url})`)
        .setTimestamp();
      return interaction.reply({ embeds: [embed] });
    }

    // /qr (Gửi QR của Admin)
    if (commandName === 'qr') {
      const qrUrl = process.env.ADMIN_QR_URL;
      const note = interaction.options.getString('note') || 'Quét mã QR để thanh toán, sau đó gửi bill vào Ticket và dùng `/register <email>`.';
      if (!qrUrl) {
        return interaction.reply({
          content: '⚠️ Chưa cài biến **`ADMIN_QR_URL`** trên Railway (dán link ảnh mã QR vào tab Variables).',
          ephemeral: true,
        });
      }
      const embed = new EmbedBuilder()
        .setColor('#f1c40f')
        .setTitle('💳 MÃ QR THANH TOÁN ADMIN')
        .setDescription(note)
        .setImage(qrUrl)
        .setTimestamp();
      return interaction.reply({ embeds: [embed] });
    }
  } catch (err) {
    console.error(err);
    const msg = `❌ Lỗi: ${err.message}`;
    if (interaction.replied || interaction.deferred) return interaction.followUp({ content: msg, ephemeral: true });
    return interaction.reply({ content: msg, ephemeral: true });
  }
});

client.login(process.env.DISCORD_TOKEN);
