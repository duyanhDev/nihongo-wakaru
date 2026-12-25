import { AuditService, clientIp } from './audit.service';

describe('audit', () => {
  const create = jest.fn();
  const svc = new AuditService({ auditLog: { create } } as any);
  beforeEach(() => {
    create.mockReset();
    process.env.DATABASE_URL = 'x';
  });

  it('takes the first X-Forwarded-For entry and strips the IPv4-mapped prefix', () => {
    expect(clientIp({ headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } })).toBe('203.0.113.7');
    expect(clientIp({ headers: {}, socket: { remoteAddress: '::ffff:127.0.0.1' } })).toBe('127.0.0.1');
  });

  it('records who, what, where, with the user agent cut to 300 chars; falls back to req.userId', async () => {
    const req = { userId: 4, headers: { 'x-forwarded-for': '1.2.3.4', 'user-agent': 'U'.repeat(500) } };
    await svc.log(req, 'item_edit', { target: 'a' });
    const { data } = create.mock.calls[0][0];
    expect(data).toMatchObject({ userId: 4, action: 'item_edit', target: 'a', ip: '1.2.3.4' });
    expect(data.userAgent).toHaveLength(300);
  });

  it('never throws when the DB write fails', async () => {
    create.mockRejectedValue(new Error('db down'));
    await expect(svc.log({ headers: {} }, 'login')).resolves.toBeUndefined();
  });
});
