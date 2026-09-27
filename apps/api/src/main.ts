// 必须最先加载 .env：JWT_SECRET 防呆检查依赖它（ConfigModule 在 NestFactory 内才加载，晚于检查）
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import helmet from 'helmet';
import { AppModule } from './app.module';

const DEFAULT_JWT_SECRETS = ['dev-secret-key', 'dev-secret-key-change-in-production'];

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const jwtSecret = process.env.JWT_SECRET;
  // 仅显式声明 development 时允许公开默认密钥（本地无 .env 的场景）；
  // 其余任何环境（含 NODE_ENV 漏配）一律拒绝，防止用可预测密钥伪造 admin JWT
  if (process.env.NODE_ENV !== 'development' && (!jwtSecret || DEFAULT_JWT_SECRETS.includes(jwtSecret))) {
    console.error('FATAL: JWT_SECRET is missing or using a default value. Set a secure JWT_SECRET (NODE_ENV=development only allows the default).');
    process.exit(1);
  }

  app.enableShutdownHooks();

  app.setGlobalPrefix('api/v1', {
    exclude: ['health'],
  });

  const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:5173';

  // 反向代理部署时必须设置 TRUST_PROXY（代理跳数或 true），
  // 否则 req.ip 恒为代理 IP，限流按 IP 统计会坍缩成全局共享桶
  const trustProxy = process.env.TRUST_PROXY;
  if (trustProxy) {
    app.set('trust proxy', trustProxy === 'true' ? true : Number.parseInt(trustProxy, 10) || trustProxy);
  }

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || origin === allowedOrigin) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 86400,
  });

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        fontSrc: ["'self'", 'data:'],
        connectSrc: ["'self'", allowedOrigin],
        mediaSrc: ["'self'"],
        frameSrc: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: false,
  }));

  app.useStaticAssets(join(__dirname, '..', '..', 'uploads'), {
    prefix: '/uploads',
    maxAge: '7d',
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`API running on http://localhost:${port}`);
}
bootstrap();
