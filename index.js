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

  // 5. HỆ THỐNG XU (ECONOMY) & TRÒ CHƠI CƯỢC VUI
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

  // 6. MINIGAME ĐA DẠNG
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

  // 7. EVENT & DROP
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

  // 8. DỊCH VỤ & CÔNG CỤ CHO FOOTBALL EDITOR
  new SlashCommandBuilder()
    .setName('challenge')
    .setDescription('Tạo đề bài Edit ngẫu nhiên hàng tuần cho cộng đồng'),

  new SlashCommandBuilder()
    .setName('random-player')
    .setDescription('Random 1 cầu thủ + phong cách nhạc để làm edit'),

  new SlashCommandBuilder()
    .setName('tip')
    .setDescription('Xem ngẫu nhiên 1 mẹo vặt edit After Effects / Alight Motion'),

  new SlashCommandBuilder()
    .setName('export-preset')
    .setDescription('Gợi ý thông số xuất video nét không bị nền tảng nén')
    .addStringOption(opt =>
      opt.setName('platform')
        .setDescription('Chọn nền tảng đăng video')
        .setRequired(true)
        .addChoices(
          { name: 'TikTok (9:16)', value: 'tiktok' },
          { name: 'Instagram Reels (9:16)', value: 'reels' },
          { name: 'YouTube Shorts / 4K (9:16 / 16:9)', value: 'youtube' }
        )
    ),

  new SlashCommandBuilder()
    .setName('font')
    .setDescription('Gợi ý các font chữ đẹp dùng cho Football Editing'),

  new SlashCommandBuilder()
    .setName('status')
    .setDescription('Xem trạng thái bot & thông tin server'),

  // 9. NHẠC: PLAY & STOP
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Phát nhạc từ link YouTube hoặc tên bài hát')
    .addStringOption(opt => opt.setName('url').setDescription('Link YouTube hoặc tên bài hát').setRequired(true)),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Dừng phát nhạc và thoát kênh thoại'),

  // 10. ĐĂNG KÝ EMAIL, KIỂM TRA, DUYỆT (PREMIUM VIP & ADMIN) & THU HỒI DRIVE
  new SlashCommandBuilder()
    .setName('
