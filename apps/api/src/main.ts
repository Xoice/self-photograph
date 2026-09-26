import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import helmet from 'helmet';
import { AppModule } from './app.module';

const DEFAULT_JWT_SECRETS = ['dev-secret-key', 'dev-secret-key-change-in-production'];

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const jwtSecret = process.env.JWT_SECRET;
  // 生产环境：未配置 JWT_SECRET 与配置成公开默认值同等危险（运行时会回退到源码中的密钥），一并拦截
  if (process.env.NODE_ENV === 'production' && (!jwtSecret || DEFAULT_JWT_SECRETS.includes(jwtSecret))) {
    console.error('FATAL: JWT_SECRET is missing or using a default value. Set a secure JWT_SECRET in production.');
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
