import { ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { hashPassword } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { MeModule } from './me.module';

describe('/me profile and password', () => {
  let app: any;
  let cookie: (id: number) => string;
  const users: Record<number, any> = { 1: { id: 1, name: null }, 2: { id: 2, name: null } };
  const prisma: any = {
    user: {
      findUnique: jest.fn(async ({ where }: any) => users[where.id]),
      update: jest.fn(async ({ where, data }: any) => Object.assign(users[where.id], data)),
    },
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret';
    users[1].passwordHash = await hashPassword('old-pass');
    const mod = await Test.createTestingModule({ imports: [MeModule] })
      .useMocker((t) => (t === PrismaService ? prisma : undefined))
      .compile();
    app = mod.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(new ValidationPipe());
    await app.init();
    const jwt = app.get(JwtService, { strict: false });
    const tokens: Record<number, string> = {};
    for (const id of [1, 2]) tokens[id] = await jwt.signAsync({ sub: id }, { secret: 'test-secret' });
    cookie = (id) => `session=${tokens[id]}`;
  });
  afterAll(() => app.close());

  const patch = (path: string, id: number | null, body: any) => {
    const r = request(app.getHttpServer()).patch(path).send(body);
    return id ? r.set('Cookie', cookie(id)) : r;
  };

  it('needs a session', async () => {
    await patch('/me/profile', null, { name: 'x' }).expect(401);
    await patch('/me/password', null, { current: 'a', password: 'abcdef' }).expect(401);
  });

  it('changes the display name for the caller only, trimmed; blank is refused', async () => {
    await patch('/me/profile', 1, { name: '  Mai  ' }).expect(200);
    expect(users[1].name).toBe('Mai');
    expect(users[2].name).toBeNull();
    await patch('/me/profile', 1, { name: '   ' }).expect(400);
  });

  it('changes the password only with the right current one', async () => {
    await patch('/me/password', 1, { current: 'wrong-pass', password: 'new-pass1' }).expect(401);
    await patch('/me/password', 1, { current: 'old-pass', password: '123' }).expect(400);
    await patch('/me/password', 1, { current: 'old-pass', password: 'new-pass1' }).expect(200);
    await patch('/me/password', 1, { current: 'old-pass', password: 'again-1' }).expect(401); // old one is dead now
  });

  it('Google accounts (no password) cannot set one this way', async () => {
    await patch('/me/password', 2, { current: 'x', password: 'abcdef' }).expect(400);
  });
});
