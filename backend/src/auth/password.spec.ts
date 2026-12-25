import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { AuthModule } from './auth.module';

describe('password auth', () => {
  let app: any;
  const users: any[] = [];
  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    process.env.ADMIN_USERNAMES = 'boss';
    const prisma = {
      user: {
        create: async ({ data }: any) => {
          if (users.some((u) => u.username === data.username)) throw Object.assign(new Error(), { code: 'P2002' });
          const u = { id: users.length + 1, email: null, name: null, picture: null, ...data };
          users.push(u);
          return u;
        },
        findUnique: async ({ where }: any) => users.find((u) => u.username === where.username || u.id === where.id) ?? null,
      },
    };
    const mod = await Test.createTestingModule({ imports: [AuthModule] })
      .useMocker((t) => (t === PrismaService ? prisma : undefined))
      .compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe());
    app.use(cookieParser());
    await app.init();
  });
  afterAll(() => app.close());
  const post = (path: string, body: any) => request(app.getHttpServer()).post(path).send(body);

  it('registers, rejects duplicates (case-insensitive) and bad input', async () => {
    const res = await post('/auth/register', { username: 'Mai', password: 'secret1' }).expect(200);
    expect(res.body).toMatchObject({ username: 'mai', role: 'user' });
    expect(res.headers['set-cookie'][0]).toMatch(/^session=.+HttpOnly/i);
    expect(JSON.stringify(res.body)).not.toMatch(/hash|secret1/i);
    await post('/auth/register', { username: 'MAI', password: 'secret1' }).expect(409);
    await post('/auth/register', { username: 'x', password: 'secret1' }).expect(400);
    await post('/auth/register', { username: 'okname', password: '123' }).expect(400);
  });

  it('logs in with the right password only', async () => {
    await post('/auth/login', { username: 'mai', password: 'secret1' }).expect(200);
    await post('/auth/login', { username: 'mai', password: 'wrong11' }).expect(401);
    await post('/auth/login', { username: 'nobody', password: 'secret1' }).expect(401);
  });

  it('promotes ADMIN_USERNAMES to admin', async () => {
    const res = await post('/auth/register', { username: 'boss', password: 'secret1' }).expect(200);
    expect(res.body.role).toBe('admin');
  });

  it('answers 429 after 10 tries from the same IP, and counts real client IPs separately', async () => {
    const from = (ip: string) => request(app.getHttpServer()).post('/auth/login').set('X-Forwarded-For', ip).send({ username: 'mai', password: 'wrong11' });
    for (let i = 0; i < 10; i++) await from('9.9.9.9').expect(401);
    const res = await from('9.9.9.9').expect(429);
    expect(res.body.message).toMatch(/Thử quá nhiều lần/);
    await from('8.8.8.8').expect(401); // someone else behind the same proxy is not locked out
  });
});
