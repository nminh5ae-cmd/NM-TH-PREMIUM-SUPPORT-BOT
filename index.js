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
const { GoogleGenAI } = require('@google/genai');
const { google } = require('googleapis');

// ==========================================
// 0. KHAI BÁO TOÀN BỘ SLASH COMMANDS (/)
// ==========================================
const commands = [
  // 1. WELCOME, WELCOME PREMIUM, GOODBYE & POST IMAGE
  new SlashCommandBuilder()
    .setName('welcome')
    .setDescription('Gửi thử tin nhắn chào mừng thành viên mới')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  new SlashCommandBuilder()
    .setName('welcome-premium')
    .setDescription('Gửi thông báo chào mừng thành viên Premium (dạng blockquote kèm tag kênh)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên Premium mới').setRequired(true))
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  new SlashCommandBuilder()
    .setName('post-image')
    .setDescription('Đăng ảnh dạng khung Embed tối giản (poster comp/scp)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addAttachmentOption(opt => opt.setName('image').setDescription('Tải ảnh poster trực tiếp lên').setRequired(true))
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh muốn đăng (để trống nếu đăng tại đây)'))
    .addStringOption(opt => opt.setName('color').setDescription('Mã màu viền (mặc định: #95a5a6)')),

  new SlashCommandBuilder()
    .setName('goodbye')
    .setDescription('Gửi thử tin nhắn tạm biệt thành viên rời server')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh gửi (để trống nếu gửi tại đây)')),

  // 2. TẠO BÀI ĐĂNG MỚI TRONG DIỄN ĐÀN #comp + NÚT APPROVE LINK
  new SlashCommandBuilder()
    .setName('access-post')
    .setDescription('Tự tạo bài đăng mới trong diễn đàn #comp kèm poster & nút Approve Link')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt => opt.setName('link').setDescription('Link Google Drive').setRequired(true))
    .addAttachmentOption(opt => opt.setName('image').setDescription('Ảnh poster / thumbnail bài đăng'))
    .addStringOption(opt => opt.setName('title').setDescription('Tiêu đề bài viết trong #comp (bỏ trống bot tự lấy tên file)'))
    .addStringOption(opt => opt.setName('duration').setDescription('Thời lượng, vd: 23:58 (bỏ trống bot tự lấy từ Drive)'))
    .addStringOption(opt => opt.setName('size').setDescription('Dung lượng, vd: 2.72 GB (bỏ trống bot tự lấy từ Drive)'))
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh diễn đàn #comp (bỏ trống tự tìm theo COMP_CHANNEL_ID)')),

  // 3. ROLE & AUTOROLE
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

  // 4. TICKET SETUP
  new SlashCommandBuilder()
    .setName('ticket-setup')
    .setDescription('Gửi bảng nút bấm mở Ticket hỗ trợ')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addChannelOption(opt => opt.setName('channel').setDescription('Kênh đặt bảng Ticket').setRequired(true)),

  // 5. QUẢN TRỊ: KICK, BAN, MUTE, MESSAGE, QR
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

  new SlashCommandBuilder()
    .setName('qr')
    .setDescription('Gửi mã QR thanh toán của Admin')
    .addStringOption(opt => opt.setName('note').setDescription('Ghi chú thêm (vd: số tiền, nội dung CK)')),

  // 6. HỆ THỐNG XU (ECONOMY) & TRÒ CHƠI CƯỢC VUI
  new SlashCommandBuilder()
    .setName('daily')
    .setDescription('Điểm danh nhận xu server mỗi ngày'),

  new SlashCommandBuilder()
    .setName('balance')
    .setDescription('Xem số xu server hiện có')
    .addUserOption(opt => opt.setName('user').setDescription('Xem xu của người khác (tùy chọn)')),

  new SlashCommandBuilder()
    .setName('top')
    .setDescription('Xem bảng xếp hạng đại gia xu server'),

  new SlashCommandBuilder()
    .setName('give')
    .setDescription('Tặng xu server cho thành viên khác')
    .addUserOption(opt => opt.setName('user').setDescription('Người nhận').setRequired(true))
    .addIntegerOption(opt => opt.setName('amount').setDescription('Số xu muốn tặng').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('taixiu')
    .setDescription('Chơi Tài Xỉu bằng xu server (3 xúc xắc)')
    .addStringOption(opt =>
      opt.setName('choice')
        .setDescription('Chọn cửa')
        .setRequired(true)
        .addChoices(
          { name: 'Tài (11–18)', value: 'tai' },
          { name: 'Xỉu (3–10)', value: 'xiu' }
        )
    )
    .addIntegerOption(opt => opt.setName('amount').setDescription('Số xu đặt cược').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('baucua')
    .setDescription('Chơi Bầu Cua Tôm Cá bằng xu server')
    .addStringOption(opt =>
      opt.setName('choice')
        .setDescription('Chọn con vật')
        .setRequired(true)
        .addChoices(
          { name: '🎃 Bầu', value: 'bau' },
          { name: '🦀 Cua', value: 'cua' },
          { name: '🦐 Tôm', value: 'tom' },
          { name: '🐟 Cá', value: 'ca' },
          { name: '🐓 Gà', value: 'ga' },
          { name: '🦌 Nai', value: 'nai' }
        )
    )
    .addIntegerOption(opt => opt.setName('amount').setDescription('Số xu đặt cược').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('slot')
    .setDescription('Quay máy xèng (Slot Machine) bằng xu server')
    .addIntegerOption(opt => opt.setName('amount').setDescription('Số xu đặt cược').setRequired(true).setMinValue(1)),

  new SlashCommandBuilder()
    .setName('coinflip')
    .setDescription('Cược xu Sấp / Ngửa x2')
    .addStringOption(opt =>
      opt.setName('choice')
        .setDescription('Chọn mặt')
        .setRequired(true)
        .addChoices(
          { name: 'Sấp', value: 'sap' },
          { name: 'Ngửa', value: 'ngua' }
        )
    )
    .addIntegerOption(opt => opt.setName('amount').setDescription('Số xu đặt cược').setRequired(true).setMinValue(1)),

  // 7. MINIGAME ĐA DẠNG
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
          { name: '⚽ Sút Penalty (Trái/Giữa/Phải)', value: 'penalty' },
          { name: '🃏 Gacha mở thẻ cầu thủ (UR/SSR/SR/R)', value: 'gacha' },
          { name: '🧠 Câu hỏi nhanh bóng đá / edit', value: 'quiz' },
          { name: '🧩 Đoán cầu thủ qua Emoji', value: 'emoji_quiz' },
          { name: '🏟️ Đoán CLB qua Emoji', value: 'club_quiz' }
        )
    ),

  // 8. EVENT & DROP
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

  new SlashCommandBuilder()
    .setName('drop')
    .setDescription('Thả hộp quà bí ẩn: ai bấm nhanh nhất nhận quà qua IB')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption(opt => opt.setName('title').setDescription('Tên phần quà').setRequired(true))
    .addStringOption(opt => opt.setName('reward').setDescription('Nội dung quà/link sẽ gửi riêng qua IB').setRequired(true))
    .addIntegerOption(opt => opt.setName('slots').setDescription('Số người trúng nhanh nhất (mặc định 3)')),

  // 9. ĐĂNG KÝ EMAIL, KIỂM TRA, DUYỆT & THU HỒI DRIVE
  new SlashCommandBuilder()
    .setName('register')
    .setDescription('Đăng ký Email Google Drive (hoặc gõ thẳng email vào kênh #show-email)')
    .addStringOption(opt => opt.setName('email').setDescription('Gmail nhận quyền Google Drive').setRequired(true)),

  new SlashCommandBuilder()
    .setName('my-email')
    .setDescription('Xem lại Gmail bạn đã đăng ký với bot'),

  new SlashCommandBuilder()
    .setName('check-vip')
    .setDescription('Kiểm tra trạng thái Premium VIP & lượt duyệt link hôm nay'),

  new SlashCommandBuilder()
    .setName('duyet')
    .setDescription('Tự động duyệt link Drive lẻ (Premium VIP tối đa 3 link/ngày, Admin không giới hạn)')
    .addStringOption(opt =>
      opt.setName('links')
        .setDescription('1 hoặc nhiều link Drive lẻ (cách nhau bằng dấu phẩy ,)')
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName('email')
        .setDescription('Gmail nhận quyền (để trống sẽ tự lấy email bạn đã đăng ký)')
    )
    .addUserOption(opt =>
      opt.setName('user')
        .setDescription('(Chỉ Admin) Chọn khách hàng cần duyệt')
    )
    .addBooleanOption(opt =>
      opt.setName('cap_vip')
        .setDescription('(Chỉ Admin) Có cấp thêm role Premium VIP không?')
    ),

  new SlashCommandBuilder()
    .setName('thuhoi')
    .setDescription('Thu hồi quyền Google Drive lẻ & tùy chọn gỡ role Premium VIP')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(opt => opt.setName('user').setDescription('Khách hàng').setRequired(true))
    .addStringOption(opt => opt.setName('email').setDescription('Email Google cần gỡ quyền').setRequired(true))
    .addStringOption(opt => opt.setName('links').setDescription('1 hoặc nhiều link Drive lẻ (cách nhau bằng dấu phẩy ,)').setRequired(true))
    .addBooleanOption(opt => opt.setName('go_vip').setDescription('Gỡ luôn role Premium VIP? (Mặc định: Có)')),
].map(cmd => cmd.toJSON());

// ==========================================
// 1. CẤU HÌNH AI GEMINI & GOOGLE DRIVE API
// ==========================================
const DAILY_LINK_LIMIT = 3; // Giới hạn 3 link / ngày / người (Admin không giới hạn)

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const SYSTEM_PROMPT = `Bạn là trợ lý AI của server Discord hỗ trợ Premium VIP.
Trả lời ngắn gọn, thân thiện, rõ ràng bằng tiếng Việt.
Thông tin mới nhất của server:
- Xác nhận Email: khách chỉ cần gõ thẳng Gmail của mình vào kênh #show-email (hoặc dùng /register email:<gmail>).
- Tự động duyệt link: thành viên có role Premium VIP bấm nút "Approve Link" trong các bài viết của diễn đàn #comp hoặc dùng lệnh /duyet links:<link> (giới hạn ${DAILY_LINK_LIMIT} link/ngày).
- Mua Premium VIP: gõ /qr lấy mã chuyển khoản, mở Ticket gửi bill.
- Hệ thống xu & minigame: /daily, /balance, /top, /give, /taixiu, /baucua, /slot, /coinflip, /game, /guess, /drop.`;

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

function formatBytes(bytes) {
  const num = Number(bytes);
  if (!num || Number.isNaN(num)) return 'N/A';
  if (num >= 1024 ** 3) return `${(num / 1024 ** 3).toFixed(2)} GB`;
  if (num >= 1024 ** 2) return `${(num / 1024 ** 2).toFixed(2)} MB`;
  return `${(num / 1024).toFixed(1)} KB`;
}

function formatDuration(ms) {
  const totalSec = Math.floor(Number(ms) / 1000);
  if (!totalSec || Number.isNaN(totalSec)) return 'N/A';
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = n => String(n).padStart(2, '0');
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

async function fetchDriveFileMeta(fileId) {
  try {
    const res = await drive.files.get({
      fileId,
      fields: 'name,size,videoMediaMetadata(durationMillis)',
    });
    return {
      name: res.data.name || fileId,
      size: res.data.size ? formatBytes(res.data.size) : 'Folder / N/A',
      duration: res.data.videoMediaMetadata?.durationMillis
        ? formatDuration(res.data.videoMediaMetadata.durationMillis)
        : 'N/A',
    };
  } catch {
    return { name: fileId, size: 'N/A', duration: 'N/A' };
  }
}

function buildAccessRequestMessage({ uploader, itemName, link, duration, size, fileId }) {
  const content =
    `✅ **DRIVE ACCESS REQUEST**\n` +
    `> 👤 **Upload by:** ${uploader}\n` +
    `> 📁 **Item:** [${itemName}](${link})\n` +
    `> ⏳ **Duration:** \`${duration}\`\n` +
    `> ⚖️ **Size:** \`${size}\`\n` +
    `Select the button below to approve the link`;

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`approve_drive_${fileId}`)
      .setLabel('Approve Link')
      .setEmoji('✅')
      .setStyle(ButtonStyle.Success)
  );

  return { content, components: [row] };
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getDailyUsed(userId) {
  const today = getTodayKey();
  const record = userDailyLinks.get(userId);
  if (!record || record.date !== today) return 0;
  return record.count;
}

function addDailyUsed(userId, amount) {
  const today = getTodayKey();
  const current = getDailyUsed(userId);
  userDailyLinks.set(userId, { date: today, count: current + amount });
}

// --- KHO DỮ LIỆU TRÒ CHƠI ---
const EMOJI_QUIZZES = [
  { hint: '🇫🇷 🐢 ⚡ ⚪', answer: 'Kylian Mbappé' },
  { hint: '🇦🇷 🐐 8️⃣ 🏆', answer: 'Lionel Messi' },
  { hint: '🇵🇹 7️⃣ 💪 👑', answer: 'Cristiano Ronaldo' },
  { hint: '🇳🇴 🤖 ⚽ 💙', answer: 'Erling Haaland' },
  { hint: '🇧🇷 🪄 🕺 🎯', answer: 'Neymar Jr' },
  { hint: '🇪🇸 💎 1️⃣7️⃣ 🔵🔴', answer: 'Lamine Yamal' }
];
const CLUB_QUIZZES = [
  { hint: '⚪ 👑 1️⃣5️⃣ 🇪🇸', answer: 'Real Madrid' },
  { hint: '🔵 🔴 🏟️ 🇪🇸', answer: 'FC Barcelona' },
  { hint: '🩵 🌙 💰 🏴󠁧󠁢󠁥󠁮󠁧󠁿', answer: 'Manchester City' },
  { hint: '🔴 😈 2️⃣0️⃣ 🏴󠁧󠁢󠁥󠁮󠁧󠁿', answer: 'Manchester United' },
  { hint: '🔴 🐦 🔥 🏴󠁧󠁢󠁥󠁮󠁧󠁿', answer: 'Liverpool' }
];
const GACHA_POOL = [
  { rarity: 'UR (Cực Hiếm) 🌟', card: 'Lionel Messi (Prime 2012)', weight: 5 },
  { rarity: 'UR (Cực Hiếm) 🌟', card: 'Cristiano Ronaldo (Prime 2008)', weight: 5 },
  { rarity: 'SSR (Siêu Hiếm) 🔥', card: 'Jude Bellingham', weight: 15 },
  { rarity: 'SSR (Siêu Hiếm) 🔥', card: 'Kylian Mbappé', weight: 15 },
  { rarity: 'SR (Hiếm) 💜', card: 'Lamine Yamal', weight: 30 },
  { rarity: 'R (Thường) 💙', card: 'Phil Foden', weight: 30 }
];
const BAUCUA_MAP = {
  bau: '🎃 Bầu',
  cua: '🦀 Cua',
  tom: '🦐 Tôm',
  ca: '🐟 Cá',
  ga: '🐓 Gà',
  nai: '🦌 Nai',
};
const SLOT_SYMBOLS = ['⚽', '👑', '🔥', '💎', '🏆', '7️⃣'];

// --- BỘ NHỚ TẠM ---
const userEmails = new Map();
const userApprovedCount = new Map();
const userDailyLinks = new Map();
const userCoins = new Map();
const userDaily = new Map();
const eventParticipants = new Map();
const activeGuessEvents = new Map();
const activeDrops = new Map();
const guildAutoRoles = new Map();

function getBalance(userId) {
  if (!userCoins.has(userId)) userCoins.set(userId, 500);
  return userCoins.get(userId);
}
function addBalance(userId, amount) {
  userCoins.set(userId, Math.max(0, getBalance(userId) + amount));
  return userCoins.get(userId);
}

// --- KHỞI TẠO DISCORD CLIENT ---
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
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
      `Chào mừng ${member} gia nhập server!\n` +
      `• Đọc nội quy tại kênh **📕┃rules**\n` +
      `• Mua **Premium VIP**: ghé **👑┃buy-premium** hoặc gõ \`/qr\`!`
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
    .setDescription(`**${member.user.tag}** đã rời khỏi server. Hẹn gặp lại!`)
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setFooter({ text: `Thành viên còn lại: ${member.guild.memberCount}` })
    .setTimestamp();

  await channel.send({ embeds: [goodbyeEmbed] });
});

// ==========================================
// 3. XỬ LÝ TIN NHẮN (#SHOW-EMAIL, DIỄN ĐÀN #COMP, !setup-ticket, !dangky, AI)
// ==========================================
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;

  // --- A. TỰ ĐỘNG XÁC NHẬN EMAIL KHI KHÁCH GÕ VÀO KÊNH #show-email (AI CŨNG THẤY ĐƯỢC) ---
  const isShowEmailChannel =
    (process.env.SHOW_EMAIL_CHANNEL_ID && message.channel.id === process.env.SHOW_EMAIL_CHANNEL_ID) ||
    message.channel.name?.toLowerCase().includes('show-email') ||
    message.channel.name?.toLowerCase().includes('show-mail');

  if (isShowEmailChannel) {
    const emailMatch = message.content.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    if (emailMatch) {
      const email = emailMatch[0].trim();
      userEmails.set(message.author.id, email);
      return message.reply(`✅ **Đã xác nhận email:** \`${email}\` cho ${message.author}!`);
    }
  }

  // --- B. DIỄN ĐÀN #comp: TỰ TẠO THẺ "DRIVE ACCESS REQUEST" + NÚT "Approve Link" ---
  const isCompForumThread =
    message.channel.isThread() && (
      (process.env.COMP_CHANNEL_ID && message.channel.parentId === process.env.COMP_CHANNEL_ID) ||
      message.channel.parent?.name?.toLowerCase().includes('comp')
    );

  const driveLinks = message.content.match(/https?:\/\/drive\.google\.com\/[^\s]+/gi);
  if (isCompForumThread && driveLinks && driveLinks.length > 0) {
    const firstImage = message.attachments.find(a => a.contentType?.startsWith('image/'));

    for (const rawLink of driveLinks) {
      const fileId = extractDriveFileId(rawLink);
      const meta = await fetchDriveFileMeta(fileId);
      const payload = buildAccessRequestMessage({
        uploader: message.author,
        itemName: meta.name,
        link: rawLink,
        duration: meta.duration,
        size: meta.size,
        fileId,
      });

      if (firstImage) {
        payload.files = [{ attachment: firstImage.url, name: firstImage.name || 'poster.png' }];
      }

      await message.channel.send(payload);
    }

    return message.delete().catch(() => {});
  }

  // --- C. Auto-FAQ nhẹ (không ping) ---
  const lower = message.content.toLowerCase().trim();
  if (
    !message.mentions.everyone &&
    !message.content.startsWith('!') &&
    !message.content.startsWith('/') &&
    (lower === 'mua vip' || lower === 'giá vip' || lower === 'xin qr' || lower === 'stk')
  ) {
    return message.reply(
      '👑 **Hướng dẫn mua Premium VIP nhanh:**\n' +
      '1. Gõ `/qr` để lấy mã thanh toán.\n' +
      '2. Bấm nút **Mở Ticket** để gửi bill và gõ Gmail vào **#show-email**.\n' +
      `3. Sau khi có VIP, bấm nút **Approve Link** trong các bài viết ở diễn đàn **#comp** hoặc dùng \`/duyet\` (tối đa **${DAILY_LINK_LIMIT} link/ngày**)!`
    );
  }

  // --- D. Admin gõ !setup-ticket ---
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

  // --- E. Khách gõ !dangky email@gmail.com ---
  if (message.content.startsWith('!dangky ')) {
    const email = message.content.split(' ')[1]?.trim();
    if (!email || !email.includes('@')) {
      return message.reply('Vui lòng nhập đúng định dạng: `!dangky emailcuaban@gmail.com`');
    }

    userEmails.set(message.author.id, email);
    return message.reply(`✅ **Đã xác nhận email:** \`${email}\` cho ${message.author}!`);
  }

  // --- F. BOT AI CHỈ TRẢ LỜI KHI TAG TRỰC TIẾP BOT (BỎ QUA @everyone, @here, @Member/Role) ---
  const isDirectlyMentioned =
    message.mentions.users.has(client.user.id) &&
    !message.mentions.everyone &&
    message.mentions.roles.size === 0;

  if (isDirectlyMentioned) {
    const userQuestion = message.content.replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim();
    if (!userQuestion) {
      return message.reply('Chào bạn! Bạn cần hỗ trợ gì về xác nhận email `#show-email`, nút `Approve Link` ở diễn đàn `#comp` hay mua Premium VIP?');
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
    // NÚT "Approve Link" TRONG BÀI VIẾT DIỄN ĐÀN #comp
    if (interaction.customId.startsWith('approve_drive_')) {
      const fileId = interaction.customId.replace('approve_drive_', '');

      const isAdmin =
        interaction.member.permissions.has(PermissionFlagsBits.Administrator) ||
        (process.env.ADMIN_ROLE_ID && interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID));
      const isVip =
        process.env.VIP_ROLE_ID && interaction.member.roles.cache.has(process.env.VIP_ROLE_ID);

      if (!isAdmin && !isVip) {
        return interaction.reply({
          content: '⛔ Nút này chỉ dành cho **Premium VIP** hoặc **Admin**! Hãy mua VIP để mở khóa.',
          ephemeral: true,
        });
      }

      const email = userEmails.get(interaction.user.id);
      if (!email) {
        return interaction.reply({
          content: '⚠️ Bạn chưa xác nhận Gmail! Vui lòng gõ thẳng Gmail của bạn vào kênh **#show-email** (hoặc dùng `/register`) trước rồi bấm lại nút nhé.',
          ephemeral: true,
        });
      }

      if (!isAdmin) {
        const usedToday = getDailyUsed(interaction.user.id);
        if (usedToday >= DAILY_LINK_LIMIT) {
          return interaction.reply({
            content: `⛔ Bạn đã dùng hết **${DAILY_LINK_LIMIT}/${DAILY_LINK_LIMIT} lượt duyệt link hôm nay**. Vui lòng quay lại vào ngày mai nhé!`,
            ephemeral: true,
          });
        }
      }

      await interaction.deferReply({ ephemeral: true });

      try {
        await drive.permissions.create({
          fileId,
          requestBody: { type: 'user', role: 'reader', emailAddress: email },
          sendNotificationEmail: true,
        });

        const prevCount = userApprovedCount.get(interaction.user.id) || 0;
        userApprovedCount.set(interaction.user.id, prevCount + 1);
        if (!isAdmin) addDailyUsed(interaction.user.id, 1);

        if (process.env.LOG_VIP_CHANNEL_ID) {
          const logCh = interaction.guild.channels.cache.get(process.env.LOG_VIP_CHANNEL_ID);
          if (logCh) {
            const logEmbed = new EmbedBuilder()
              .setColor('#2ecc71')
              .setTitle('🧾 LOG APPROVE LINK (#COMP)')
              .addFields(
                { name: 'Khách', value: `${interaction.user} (${interaction.user.id})`, inline: true },
                { name: 'Email', value: `\`${email}\``, inline: true },
                { name: 'Hôm nay', value: `${isAdmin ? 'Admin' : `${getDailyUsed(interaction.user.id)}/${DAILY_LINK_LIMIT}`}`, inline: true },
                { name: 'Link ID', value: `\`${fileId}\`` }
              )
              .setTimestamp();
            await logCh.send({ embeds: [logEmbed] }).catch(() => {});
          }
        }

        const limitInfo = isAdmin ? '' : ` (Hôm nay: **${getDailyUsed(interaction.user.id)}/${DAILY_LINK_LIMIT}** link)`;
        return interaction.editReply(`✅ **Đã duyệt link thành công** cho email \`${email}\`${limitInfo}!`);
      } catch (err) {
        return interaction.editReply(`❌ Lỗi duyệt link \`${fileId}\`: ${err.message}`);
      }
    }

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
          content: `Chào ${interaction.user}, vui lòng gõ \`/qr\` để lấy mã chuyển khoản, gửi bill và gõ Gmail vào kênh **#show-email** nhé!`,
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

    if (interaction.customId.startsWith('claim_drop_')) {
      const drop = activeDrops.get(interaction.message.id);
      if (!drop) return interaction.reply({ content: 'Hộp quà này đã hết hạn.', ephemeral: true });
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
    // /access-post (Tự tạo bài đăng mới trong diễn đàn #comp + ảnh thumbnail + nút Approve Link)
    if (commandName === 'access-post') {
      const rawLink = interaction.options.getString('link').trim();
      const attachment = interaction.options.getAttachment('image');
      const customTitle = interaction.options.getString('title');
      const customDuration = interaction.options.getString('duration');
      const customSize = interaction.options.getString('size');

      const targetChannel =
        interaction.options.getChannel('channel') ||
        (process.env.COMP_CHANNEL_ID ? interaction.guild.channels.cache.get(process.env.COMP_CHANNEL_ID) : null) ||
        interaction.guild.channels.cache.find(
          c => c.type === ChannelType.GuildForum && c.name.toLowerCase().includes('comp')
        ) ||
        interaction.channel;

      await interaction.deferReply({ ephemeral: true });
      const fileId = extractDriveFileId(rawLink);
      const meta = await fetchDriveFileMeta(fileId);
      const postTitle = (customTitle || meta.name || 'New Comp').slice(0, 100);

      const payload = buildAccessRequestMessage({
        uploader: interaction.user,
        itemName: meta.name,
        link: rawLink,
        duration: customDuration || meta.duration,
        size: customSize || meta.size,
        fileId,
      });

      if (attachment) {
        payload.files = [{ attachment: attachment.url, name: attachment.name || 'poster.png' }];
      }

      if (targetChannel.type === ChannelType.GuildForum) {
        const thread = await targetChannel.threads.create({
          name: postTitle,
          message: payload,
        });
        return interaction.editReply(`✅ Đã tạo bài đăng mới trong diễn đàn **#${targetChannel.name}**: ${thread}`);
      }

      await targetChannel.send(payload);
      return interaction.editReply(`✅ Đã đăng bài **DRIVE ACCESS REQUEST** vào ${targetChannel}.`);
    }

    // /welcome
    if (commandName === 'welcome') {
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const welcomeEmbed = new EmbedBuilder()
        .setColor('#00b0f4')
        .setTitle(`👋 Chào mừng ${interaction.user.username} đã đến với Server!`)
        .setDescription(
          `Chào mừng ${interaction.user} gia nhập server!\n` +
          `• Đọc nội quy tại kênh **📕┃rules**\n` +
          `• Mua **Premium VIP**: ghé **👑┃buy-premium** hoặc gõ \`/qr\`!`
        )
        .setThumbnail(interaction.user.displayAvatarURL({ dynamic: true }))
        .setFooter({ text: `Thành viên thứ #${interaction.guild.memberCount}` })
        .setTimestamp();
      await targetChannel.send({ embeds: [welcomeEmbed] });
      return interaction.reply({ content: `✅ Đã gửi thử tin chào mừng vào ${targetChannel}.`, ephemeral: true });
    }

    // /welcome-premium
    if (commandName === 'welcome-premium') {
      const member = interaction.options.getMember('user');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;

      const rulesCh = process.env.PREMIUM_RULES_CHANNEL_ID ? `<#${process.env.PREMIUM_RULES_CHANNEL_ID}>` : '#premium-rules';
      const emailCh = process.env.SHOW_EMAIL_CHANNEL_ID ? `<#${process.env.SHOW_EMAIL_CHANNEL_ID}>` : '#show-email';
      const tiktokCh = process.env.SHOW_TIKTOK_CHANNEL_ID ? `<#${process.env.SHOW_TIKTOK_CHANNEL_ID}>` : '#show-tiktok';
      const editsCh = process.env.EDITS_CHANNEL_ID ? `<#${process.env.EDITS_CHANNEL_ID}>` : '#edits';

      const content =
        `👑 **WELCOME TO OUR PREMIUM** ${member}\n` +
        `> 📜 **Read Rules:** ${rulesCh}\n` +
        `> 📩 **Show Mail & TikTok:** ${emailCh} ${tiktokCh}\n` +
        `> 🎬 **Show Edit:** ${editsCh}\n` +
        `> ⚠️ **Notice:** You **will not be allowed to use Premium** until all steps above are completed.`;

      await targetChannel.send({ content });
      return interaction.reply({ content: `✅ Đã gửi chào mừng Premium cho ${member} vào ${targetChannel}.`, ephemeral: true });
    }

    // /post-image
    if (commandName === 'post-image') {
      const attachment = interaction.options.getAttachment('image');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const color = interaction.options.getString('color') || '#95a5a6';

      const imgEmbed = new EmbedBuilder()
        .setColor(color)
        .setImage(attachment.url);

      await targetChannel.send({ embeds: [imgEmbed] });
      return interaction.reply({ content: `✅ Đã đăng ảnh Embed vào ${targetChannel}.`, ephemeral: true });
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

    // /role & /autorole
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

    // /kick, /ban, /mute, /message, /qr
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

    if (commandName === 'qr') {
      const qrUrl = process.env.ADMIN_QR_URL;
      const note = interaction.options.getString('note') || 'Quét mã QR để thanh toán, sau đó gửi bill vào Ticket và gõ Gmail vào **#show-email**.';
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

    // /daily, /balance, /top, /give
    if (commandName === 'daily') {
      const last = userDaily.get(interaction.user.id) || 0;
      const cooldown = 24 * 60 * 60 * 1000;
      if (Date.now() - last < cooldown) {
        const remainHrs = Math.ceil((cooldown - (Date.now() - last)) / (60 * 60 * 1000));
        return interaction.reply({ content: `⏳ Bạn đã điểm danh hôm nay rồi! Quay lại sau **${remainHrs} giờ** nữa nhé.`, ephemeral: true });
      }
      const reward = 200 + Math.floor(Math.random() * 151);
      userDaily.set(interaction.user.id, Date.now());
      const bal = addBalance(interaction.user.id, reward);
      return interaction.reply(`🎁 Điểm danh thành công! Bạn nhận được **+${reward} xu** (Hiện có: **${bal} xu**).`);
    }

    if (commandName === 'balance') {
      const target = interaction.options.getUser('user') || interaction.user;
      return interaction.reply(`💰 Số xu hiện tại của ${target}: **${getBalance(target.id)} xu**.`);
    }

    if (commandName === 'top') {
      const sorted = [...userCoins.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
      if (!sorted.length) return interaction.reply('Chưa có ai trong bảng xếp hạng. Hãy gõ `/daily` để bắt đầu!');
      const lines = sorted.map(([uid, coins], i) => `**#${i + 1}** <@${uid}> — **${coins} xu**`);
      const embed = new EmbedBuilder()
        .setColor('#f1c40f')
        .setTitle('🏆 BẢNG XẾP HẠNG ĐẠI GIA XU')
        .setDescription(lines.join('\n'));
      return interaction.reply({ embeds: [embed] });
    }

    if (commandName === 'give') {
      const target = interaction.options.getUser('user');
      const amount = interaction.options.getInteger('amount');
      if (target.id === interaction.user.id) return interaction.reply({ content: 'Không thể tự tặng xu cho chính mình!', ephemeral: true });
      if (getBalance(interaction.user.id) < amount) return interaction.reply({ content: 'Bạn không đủ xu!', ephemeral: true });
      addBalance(interaction.user.id, -amount);
      addBalance(target.id, amount);
      return interaction.reply(`💸 ${interaction.user} đã tặng **${amount} xu** cho ${target}!`);
    }

    // /taixiu, /baucua, /slot, /coinflip
    if (commandName === 'taixiu') {
      const choice = interaction.options.getString('choice');
      const amount = interaction.options.getInteger('amount');
      if (getBalance(interaction.user.id) < amount) return interaction.reply({ content: 'Bạn không đủ xu để cược!', ephemeral: true });

      const d1 = Math.floor(Math.random() * 6) + 1;
      const d2 = Math.floor(Math.random() * 6) + 1;
      const d3 = Math.floor(Math.random() * 6) + 1;
      const sum = d1 + d2 + d3;
      const result = sum >= 11 ? 'tai' : 'xiu';
      const win = choice === result;
      const newBal = addBalance(interaction.user.id, win ? amount : -amount);
      return interaction.reply(
        `🎲 Xúc xắc: **${d1} + ${d2} + ${d3} = ${sum}** (${result === 'tai' ? 'TÀI' : 'XỈU'})\n` +
        `${win ? `🎉 Bạn THẮNG **+${amount} xu**!` : `😢 Bạn THUA **-${amount} xu**.`} | Số dư: **${newBal} xu**`
      );
    }

    if (commandName === 'baucua') {
      const choice = interaction.options.getString('choice');
      const amount = interaction.options.getInteger('amount');
      if (getBalance(interaction.user.id) < amount) return interaction.reply({ content: 'Bạn không đủ xu để cược!', ephemeral: true });

      const keys = Object.keys(BAUCUA_MAP);
      const roll = [
        keys[Math.floor(Math.random() * keys.length)],
        keys[Math.floor(Math.random() * keys.length)],
        keys[Math.floor(Math.random() * keys.length)],
      ];
      const matches = roll.filter(k => k === choice).length;
      const delta = matches > 0 ? amount * matches : -amount;
      const newBal = addBalance(interaction.user.id, delta);
      return interaction.reply(
        `🎲 Kết quả: ${roll.map(k => BAUCUA_MAP[k]).join(' | ')}\n` +
        `${matches > 0 ? `🎉 Trúng **${matches}x** ${BAUCUA_MAP[choice]} (**+${delta} xu**)!` : `😢 Trượt rồi (**-${amount} xu**).`} | Số dư: **${newBal} xu**`
      );
    }

    if (commandName === 'slot') {
      const amount = interaction.options.getInteger('amount');
      if (getBalance(interaction.user.id) < amount) return interaction.reply({ content: 'Bạn không đủ xu để quay!', ephemeral: true });

      const s1 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      const s2 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      const s3 = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      let delta = -amount;
      let status = '😢 Chúc bạn may mắn lần sau!';
      if (s1 === s2 && s2 === s3) {
        delta = amount * 5;
        status = `💥 **NỔ HŨ!** Trúng **+${delta} xu**!`;
      } else if (s1 === s2 || s2 === s3 || s1 === s3) {
        delta = amount;
        status = `🎉 Trùng 2 hình! **+${delta} xu**!`;
      }
      const newBal = addBalance(interaction.user.id, delta);
      return interaction.reply(`🎰 **[ ${s1} | ${s2} | ${s3} ]**\n${status} | Số dư: **${newBal} xu**`);
    }

    if (commandName === 'coinflip') {
      const choice = interaction.options.getString('choice');
      const amount = interaction.options.getInteger('amount');
      if (getBalance(interaction.user.id) < amount) return interaction.reply({ content: 'Bạn không đủ xu để cược!', ephemeral: true });

      const res = Math.random() < 0.5 ? 'sap' : 'ngua';
      const win = choice === res;
      const newBal = addBalance(interaction.user.id, win ? amount : -amount);
      return interaction.reply(
        `🪙 Kết quả: **${res === 'sap' ? 'Sấp' : 'Ngửa'}** → ${win ? `🎉 Bạn THẮNG **+${amount} xu**!` : `😢 Bạn THUA **-${amount} xu**.`} | Số dư: **${newBal} xu**`
      );
    }

    // /game
    if (commandName === 'game') {
      const type = interaction.options.getString('type');
      if (type === 'dice') return interaction.reply(`🎲 Bạn tung được **${Math.floor(Math.random() * 6) + 1} nút**!`);
      if (type === 'coin') return interaction.reply(`🪙 Kết quả tung đồng xu: **${Math.random() < 0.5 ? 'Sấp' : 'Ngửa'}**!`);
      if (type === 'lucky') return interaction.reply(`🎰 Con số may mắn của bạn hôm nay là: **${Math.floor(Math.random() * 100) + 1}**!`);
      if (type === 'penalty') {
        const dirs = ['Trái ⬅️', 'Giữa ⬆️', 'Phải ➡️'];
        const shoot = dirs[Math.floor(Math.random() * dirs.length)];
        const keeper = dirs[Math.floor(Math.random() * dirs.length)];
        return interaction.reply(
          shoot === keeper
            ? `🧤 Bạn sút **${shoot}** nhưng thủ môn đoán trúng hướng **${keeper}** → **KHÔNG VÀO!**`
            : `⚽ Bạn sút **${shoot}**, thủ môn đổ hướng **${keeper}** → **VÀO! SIUUU 🎉**`
        );
      }
      if (type === 'gacha') {
        const roll = Math.random() * 100;
        let sum = 0;
        let pick = GACHA_POOL[GACHA_POOL.length - 1];
        for (const item of GACHA_POOL) {
          sum += item.weight;
          if (roll <= sum) { pick = item; break; }
        }
        return interaction.reply(`🃏 **Mở thẻ cầu thủ:** [${pick.rarity}] **${pick.card}**!`);
      }
      if (type === 'quiz') {
        const quizzes = [
          '❓ **Đố nhanh:** Phần mềm nào thường dùng làm comp football edit mượt trên PC? → *After Effects!*',
          '❓ **Đố nhanh:** Tỉ lệ khung hình phổ biến cho clip TikTok dọc là gì? → *9:16!*',
          '❓ **Đố nhanh:** Plugin Twixtor dùng để làm gì? → *Làm slow-motion mượt!*',
        ];
        return interaction.reply(quizzes[Math.floor(Math.random() * quizzes.length)]);
      }
      if (type === 'emoji_quiz') {
        const q = EMOJI_QUIZZES[Math.floor(Math.random() * EMOJI_QUIZZES.length)];
        return interaction.reply(`⚽ **Đoán cầu thủ qua Emoji:** ${q.hint}\n*(Đáp án ẩn: ||${q.answer}||)*`);
      }
      if (type === 'club_quiz') {
        const q = CLUB_QUIZZES[Math.floor(Math.random() * CLUB_QUIZZES.length)];
        return interaction.reply(`🏟️ **Đoán CLB qua Emoji:** ${q.hint}\n*(Đáp án ẩn: ||${q.answer}||)*`);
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

    // /event, /guess, /drop
    if (commandName === 'event') {
      const type = interaction.options.getString('type');
      const title = interaction.options.getString('title');
      const time = interaction.options.getString('time');
      const desc = interaction.options.getString('desc');

      if (type === 'guess_100') {
        const secret = Math.floor(Math.random() * 100) + 1;
        activeGuessEvents.set(interaction.channel.id, { title, secret, ended: false, guesses: new Map() });
        const embed = new EmbedBuilder()
          .setTitle(`🔢 SỰ KIỆN ĐOÁN SỐ 1-100: ${title}`)
          .setDescription(`${desc}\n\n👉 Gõ lệnh **` + '`/guess number:<1-100>`' + `** để tham gia!\n🏆 Ai đoán đúng **bot sẽ tự IB riêng** để nhận **Premium VIP**!`)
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
      if (!ev || ev.ended) return interaction.reply({ content: 'Không có sự kiện đoán số nào đang mở ở kênh này!', ephemeral: true });
      const num = interaction.options.getInteger('number');
      ev.guesses.set(interaction.user.id, num);

      if (num === ev.secret) {
        ev.ended = true;
        await interaction.user.send(
          `🎉 **CHÚC MỪNG BẠN ĐÃ TRÚNG THƯỞNG SỰ KIỆN "${ev.title}"!**\n` +
          `Con số bí mật chính xác là **${ev.secret}**.\n` +
          `Vui lòng mở Ticket trên server để nhận role **Premium VIP** nhé!`
        ).catch(() => {});
        return interaction.reply(`🎊 **CHÚC MỪNG ${interaction.user}!** Bạn đã đoán đúng số **${ev.secret}**! Bot đã **IB riêng** cho bạn để nhận **Premium VIP**!`);
      }

      return interaction.reply({
        content: `Bạn chọn số **${num}** (${num < ev.secret ? 'Gợi ý: Số bí mật LỚN hơn!' : 'Gợi ý: Số bí mật NHỎ hơn!'}).`,
        ephemeral: true,
      });
    }

    if (commandName === 'drop') {
      const title = interaction.options.getString('title');
      const reward = interaction.options.getString('reward');
      const slots = interaction.options.getInteger('slots') || 3;
      const embed = new EmbedBuilder()
        .setColor('#e91e63')
        .setTitle(`🎁 HỘP QUÀ BÍ ẨN: ${title}`)
        .setDescription(`Nhanh tay bấm nút bên dưới! **${slots} người đầu tiên** sẽ nhận quà tự động qua **IB riêng**.`)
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

    // /register
    if (commandName === 'register') {
      const email = interaction.options.getString('email').trim();
      if (!email.includes('@')) return interaction.reply({ content: 'Email không hợp lệ!', ephemeral: true });
      userEmails.set(interaction.user.id, email);
      return interaction.reply(`✅ **Đã xác nhận email:** \`${email}\` cho ${interaction.user}!`);
    }

    if (commandName === 'my-email') {
      const email = userEmails.get(interaction.user.id);
      return interaction.reply({
        content: email
          ? `📧 Gmail bạn đã xác nhận: \`${email}\``
          : 'Bạn chưa xác nhận Gmail. Hãy gõ Gmail vào kênh **#show-email** hoặc dùng `/register` nhé!',
        ephemeral: true,
      });
    }

    if (commandName === 'check-vip') {
      const isVip = process.env.VIP_ROLE_ID && interaction.member.roles.cache.has(process.env.VIP_ROLE_ID);
      const email = userEmails.get(interaction.user.id) || 'Chưa xác nhận';
      const total = userApprovedCount.get(interaction.user.id) || 0;
      const usedToday = getDailyUsed(interaction.user.id);
      const embed = new EmbedBuilder()
        .setColor(isVip ? '#f1c40f' : '#95a5a6')
        .setTitle(`👑 THÔNG TIN THÀNH VIÊN: ${interaction.user.username}`)
        .addFields(
          { name: 'Trạng thái VIP', value: isVip ? '✅ Đang là Premium VIP' : '❌ Chưa có VIP', inline: true },
          { name: 'Email Drive', value: `\`${email}\``, inline: true },
          { name: 'Lượt duyệt hôm nay', value: `${usedToday}/${DAILY_LINK_LIMIT} link`, inline: true },
          { name: 'Tổng link đã duyệt', value: `${total}`, inline: true }
        );
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    // /duyet (Admin không giới hạn, Premium VIP tối đa 3 link/ngày)
    if (commandName === 'duyet') {
      const isAdmin =
        interaction.member.permissions.has(PermissionFlagsBits.Administrator) ||
        (process.env.ADMIN_ROLE_ID && interaction.member.roles.cache.has(process.env.ADMIN_ROLE_ID));
      const isVip =
        process.env.VIP_ROLE_ID && interaction.member.roles.cache.has(process.env.VIP_ROLE_ID);

      if (!isAdmin && !isVip) {
        return interaction.reply({
          content: '⛔ Lệnh này chỉ dành cho **Premium VIP** hoặc **Admin**! Hãy mua VIP để mở khóa tự động duyệt link.',
          ephemeral: true,
        });
      }

      const targetMember = isAdmin
        ? (interaction.options.getMember('user') || interaction.member)
        : interaction.member;
      const inputEmail = interaction.options.getString('email')?.trim();
      const email = inputEmail || userEmails.get(targetMember.id);
      const linksInput = interaction.options.getString('links').trim();
      const capVip = isAdmin ? (interaction.options.getBoolean('cap_vip') ?? false) : false;

      if (!email || !email.includes('@')) {
        return interaction.reply({
          content: '⚠️ Bạn chưa xác nhận Gmail! Vui lòng gõ Gmail vào kênh **#show-email** (hoặc dùng `/register`) trước.',
          ephemeral: true,
        });
      }

      const linkList = linksInput.split(',').map(l => l.trim()).filter(Boolean);
      if (!linkList.length) {
        return interaction.reply({ content: 'Vui lòng nhập ít nhất 1 link Drive!', ephemeral: true });
      }

      if (!isAdmin) {
        const usedToday = getDailyUsed(targetMember.id);
        const remaining = DAILY_LINK_LIMIT - usedToday;
        if (remaining <= 0) {
          return interaction.reply({
            content: `⛔ Bạn đã dùng hết **${DAILY_LINK_LIMIT}/${DAILY_LINK_LIMIT} lượt duyệt link hôm nay**. Vui lòng quay lại vào ngày mai nhé!`,
            ephemeral: true,
          });
        }
        if (linkList.length > remaining) {
          return interaction.reply({
            content: `⚠️ Bạn nhập **${linkList.length} link** nhưng hôm nay chỉ còn **${remaining}/${DAILY_LINK_LIMIT} lượt**! Vui lòng nhập tối đa **${remaining} link**.`,
            ephemeral: true,
          });
        }
      }

      await interaction.deferReply({ ephemeral: !isAdmin });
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

      if (ok.length > 0) {
        const prevCount = userApprovedCount.get(targetMember.id) || 0;
        userApprovedCount.set(targetMember.id, prevCount + ok.length);
        if (!isAdmin) addDailyUsed(targetMember.id, ok.length);

        if (process.env.LOG_VIP_CHANNEL_ID) {
          const logCh = interaction.guild.channels.cache.get(process.env.LOG_VIP_CHANNEL_ID);
          if (logCh) {
            const logEmbed = new EmbedBuilder()
              .setColor('#2ecc71')
              .setTitle('🧾 LOG DUYỆT LINK DRIVE (/duyet)')
              .addFields(
                { name: 'Người dùng', value: `${targetMember} (${targetMember.id})`, inline: true },
                { name: 'Email', value: `\`${email}\``, inline: true },
                { name: 'Hôm nay', value: `${isAdmin ? 'Admin' : `${getDailyUsed(targetMember.id)}/${DAILY_LINK_LIMIT}`}`, inline: true },
                { name: 'Link ID thành công', value: ok.map(id => `\`${id}\``).join(', ') }
              )
              .setTimestamp();
            await logCh.send({ embeds: [logEmbed] }).catch(() => {});
          }
        }
      }

      if (capVip && process.env.VIP_ROLE_ID) {
        await targetMember.roles.add(process.env.VIP_ROLE_ID).catch(() => {});
      }

      const limitInfo = isAdmin ? '' : ` (Hôm nay: **${getDailyUsed(targetMember.id)}/${DAILY_LINK_LIMIT}** link)`;
      let msg = `✅ **Đã duyệt** cho ${targetMember} (\`${email}\`)${limitInfo}:\n`;
      if (ok.length) msg += `• **Thành công (${ok.length} link):** ${ok.map(id => `\`${id}\``).join(', ')}\n`;
      if (fail.length) msg += `• **Lỗi (${fail.length} link):** ${fail.join('; ')}\n`;
      if (capVip) msg += `• Đã cấp role **Premium VIP**.`;

      return interaction.editReply(msg);
    }

    // /thuhoi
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
          if (!targetPerm) { fail.push(`${fileId} (Không tìm thấy email này)`); continue; }
          await drive.permissions.delete({ fileId, permissionId: targetPerm.id });
          ok.push(fileId);
        } catch (err) {
          fail.push(`${fileId} (${err.message})`);
        }
      }

      if (goVip && process.env.VIP_ROLE_ID) {
        await targetMember.roles.remove(process.env.VIP_ROLE_ID).catch(() => {});
      }

      let msg = `🗑️ Đã thu hồi của ${targetMember} (\`${email}\`):\n`;
      if (ok.length) msg += `• **Đã gỡ (${ok.length} link):** ${ok.map(id => `\`${id}\``).join(', ')}\n`;
      if (fail.length) msg += `• **Lỗi (${fail.length} link):** ${fail.join('; ')}\n`;
      if (goVip) msg += `• Đã gỡ role **Premium VIP**.`;
      return interaction.editReply(msg);
    }
  } catch (err) {
    console.error(err);
    const msg = `❌ Lỗi: ${err.message}`;
    if (interaction.replied || interaction.deferred) return interaction.followUp({ content: msg, ephemeral: true });
    return interaction.reply({ content: msg, ephemeral: true });
  }
});

client.login(process.env.DISCORD_TOKEN);
