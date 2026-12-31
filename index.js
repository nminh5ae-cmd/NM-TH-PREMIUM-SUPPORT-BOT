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

  // 2. ROLE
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
          { name: '🧠 Câu hỏi nhanh bóng đá / edit', value: 'quiz' }
        )
    ),

  // 6. EVENT (Hỗ trợ nhiều sự kiện song song)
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

  // 7. NHẠC: PLAY & STOP
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Phát nhạc từ link YouTube hoặc tên bài hát')
    .addStringOption(opt => opt.setName('url').setDescription('Link YouTube hoặc tên bài hát').setRequired(true)),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Dừng phát nhạc và thoát kênh thoại'),

  // 8. ĐĂNG KÝ EMAIL & DUYỆT TỪNG LINK DRIVE LẺ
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

  // 9. TÌM KIẾM GOOGLE
  new SlashCommandBuilder()
    .setName('search')
    .setDescription('Tìm kiếm thông tin nhanh trên Google')
    .addStringOption(opt => opt.setName('query').setDescription('Từ khóa cần tìm').setRequired(true)),

  // 10. GỬI QR THANH TOÁN CỦA ADMIN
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
- Admin duyệt quyền từng link Google Drive lẻ qua lệnh /duyet.
- Server có autorole tự động, minigame (/game), sự kiện đoán số 1-100 trúng VIP (/guess), phát nhạc (/play, /stop), tìm Google (/search).`;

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

// --- HÀM TÁCH ID TỪ MỌI DẠNG LINK GOOGLE DRIVE ---
function extractDriveFileId(raw) {
  const s = raw.trim();
  const match =
    s.match(/\/folders\/([a-zA-Z0-9_-]+)/) ||
    s.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    s.match(/\/d\/([a-zA-Z0-9_-]+)/) ||
    s.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match ? match[1] : s;
}

// --- BỘ NHỚ TẠM ---
const eventParticipants = new Map();
const activeGuessEvents = new Map(); // channelId -> { title, secret, winners: Set, guesses: Map }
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
    console.log('✅ Đã đăng ký toàn bộ Slash Commands mới nhất!');
  } catch (err) {
    console.error('❌ Lỗi đăng ký Slash Commands:', err);
  }
});

// ==========================================
// 2. WELCOME, AUTOROLE & GOODBYE
// ==========================================
client.on(Events.GuildMemberAdd, async (member) => {
  // Tự động cấp Autorole nếu có biến AUTO_ROLE_ID trên Railway
  if (process.env.AUTO_ROLE_ID) {
    await member.roles.add(process.env.AUTO_ROLE_ID).catch(err =>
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
      `• Muốn mở khóa kho Comp, SCP, AM/AE Preset? Ghé ngay **👑┃buy-premium** hoặc gõ \`/qr\`!`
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
// 3. XỬ LÝ TIN NHẮN (!setup-ticket, !dangky, TAG AI)
// ==========================================
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  // Admin gõ !setup-ticket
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

  // Khách gõ !dangky email@gmail.com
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

  // Bot AI Gemini tự trả lời khi khách tag (@TênBot)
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
    if (interaction.customId === 'open_ticket_btn') {
      const ticketChannel = await interaction.guild.channels.
