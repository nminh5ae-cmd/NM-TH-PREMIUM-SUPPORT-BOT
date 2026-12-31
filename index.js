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
  '💡 **Alight
