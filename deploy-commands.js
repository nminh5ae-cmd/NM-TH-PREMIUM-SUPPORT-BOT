const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

const commands = [
  // 1. ROLE
  new SlashCommandBuilder()
    .setName('role')
    .setDescription('Cấp hoặc gỡ role cho thành viên')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addUserOption(opt => opt.setName('user').setDescription('Thành viên').setRequired(true))
    .addRoleOption(opt => opt.setName('role').setDescription('Role cần gán/gỡ').setRequired(true))
    .addStringOption(opt => opt.setName('action').setDescription('Hành động').setRequired(true)
      .addChoices({ name: 'Cấp role (add)', value: 'add' }, { name: 'Gỡ role (remove)', value: 'remove' })),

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

  // 6. PHÁT NHẠC
  new SlashCommandBuilder()
    .setName('play')
    .setDescription('Phát nhạc từ link YouTube trong kênh thoại')
    .addStringOption(opt => opt.setName('url').setDescription('Link YouTube bài hát').setRequired(true)),
  new SlashCommandBuilder()
    .setName('stop')
    .setDescription('Dừng phát nhạc và thoát kênh thoại'),

  // 7. GAME (Tài xỉu / Oẳn tù tì nhanh)
  new SlashCommandBuilder()
    .setName('game')
    .setDescription('Chơi minigame giải trí')
    .addStringOption(opt => opt.setName('type').setDescription('Chọn trò chơi').setRequired(true)
      .addChoices(
        { name: 'Tung xúc xắc (1-6)', value: 'dice' },
        { name: 'Tung đồng xu (Sấp/Ngửa)', value: 'coin' },
        { name: 'Oẳn tù tì (Kéo)', value: 'keo' },
        { name: 'Oẳn tù tì (Búa)', value: 'bua' },
        { name: 'Oẳn tù tì (Bao)', value: 'bao' }
      )),

  // 8. EVENT (Tạo sự kiện có nút Tham gia)
  new SlashCommandBuilder()
    .setName('event')
    .setDescription('Tạo thông báo sự kiện có nút đăng ký tham gia')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageEvents)
    .addStringOption(opt => opt.setName('title').setDescription('Tên sự kiện').setRequired(true))
    .addStringOption(opt => opt.setName('time').setDescription('Thời gian diễn ra').setRequired(true))
    .addStringOption(opt => opt.setName('desc').setDescription('Mô tả chi tiết').setRequired(true)),
].map(cmd => cmd.toJSON());

module.exports = { commands };
