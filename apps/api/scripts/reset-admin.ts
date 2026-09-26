import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEFAULT_ADMIN_PASSWORD = 'admin123';

async function main() {
  // 生产环境禁止把管理员密码重置为公开已知的默认值
  const password = process.env.SEED_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  if (process.env.NODE_ENV === 'production' && password === DEFAULT_ADMIN_PASSWORD) {
    console.error('FATAL: 生产环境必须通过 SEED_ADMIN_PASSWORD 指定重置后的密码。');
    process.exit(1);
  }

  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, role: true, createdAt: true },
  });
  console.log('--- 当前用户列表 ---');
  console.log(JSON.stringify(users, null, 2));

  const admin = users.find((u) => u.email === 'admin@xoice.com');
  if (admin) {
    const newHash = await bcrypt.hash(password, 10);
    await prisma.user.update({
      where: { id: admin.id },
      data: { passwordHash: newHash },
    });
    console.log(password === DEFAULT_ADMIN_PASSWORD
      ? '--- 已重置 admin@xoice.com 密码为 admin123，请立即修改！---'
      : '--- 已重置 admin@xoice.com 密码为 SEED_ADMIN_PASSWORD 指定值 ---');
  } else {
    console.log('--- 数据库中无 admin@xoice.com，正在创建 ---');
    const newHash = await bcrypt.hash(password, 10);
    await prisma.user.create({
      data: {
        email: 'admin@xoice.com',
        passwordHash: newHash,
        name: 'Xoice',
        role: 'admin',
      },
    });
    console.log(`--- 已创建 admin@xoice.com，初始密码${password === DEFAULT_ADMIN_PASSWORD ? '为 admin123，请立即修改！' : '取自 SEED_ADMIN_PASSWORD'} ---`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
