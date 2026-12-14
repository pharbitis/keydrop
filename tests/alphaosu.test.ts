import { describe, expect, it } from 'vitest';
import { AlphaOsuService } from '../electron/main/services/alphaosu';

describe('AlphaOsuService', () => {
  it('stores session cookies on login and sends them on recommend queries', async () => {
    const seenHeaders: Array<string | null> = [];
    const seenUrls: string[] = [];

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      seenUrls.push(url);
      const headers = new Headers(init?.headers);
      seenHeaders.push(headers.get('cookie'));

      if (url.endsWith('/api/v1/login')) {
        return new Response(
          JSON.stringify({
            success: true,
            code: 200,
            data: { username: 'TopManiaPlayer', userId: 12345, pp: 8200, globalRank: 3500 },
          }),
          {
            status: 200,
            headers: {
              'Content-Type': 'application/json',
              'Set-Cookie': 'session_id=abc123; Path=/; HttpOnly',
            },
          }
        );
      }

      if (url.includes('/api/v1/self/maps/recommend')) {
        return new Response(
          JSON.stringify({
            success: true,
            code: 200,
            data: {
              total: 1,
              list: [
                {
                  beatmapId: 767046,
                  beatmapSetId: 347650,
                  title: 'Triumph & Regret',
                  artist: 'typeMARS',
                  version: 'Regret',
                  mods: '-',
                  difficulty: 5.48,
                  keyCount: 4,
                  passPercent: 0.88,
                  newRecordPercent: 0.65,
                  ppIncrement: 32.5,
                  predictPp: 310,
                },
              ],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response('{}', { status: 404 });
    };

    const svc = new AlphaOsuService(fakeFetch);
    const loginRes = await svc.login('TopManiaPlayer');
    expect(loginRes.success).toBe(true);
    expect(loginRes.user?.username).toBe('TopManiaPlayer');

    const recRes = await svc.getRecommendations({
      minStars: 4.5,
      maxStars: 6.5,
      minPassPercent: 50,
      maxPassPercent: 100,
      keyCount: [4],
    });

    expect(recRes.success).toBe(true);
    expect(recRes.items).toHaveLength(1);
    expect(recRes.items[0].sid).toBe(347650);
    expect(recRes.items[0].alphaMeta?.passPercent).toBeCloseTo(88);
    expect(recRes.items[0].alphaMeta?.expectedPpGain).toBeCloseTo(32.5);
    expect(seenHeaders[1]).toContain('session_id=abc123');
    expect(seenUrls[1]).toContain('passPercent=0.5%2C1');
  });

  it('returns rankRestricted guidance when AlphaOsu rejects an unranked user', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          code: 404,
          message: 'User not found in top 10000 leaderboard',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const svc = new AlphaOsuService(fakeFetch);
    const loginRes = await svc.login('NewPlayer123');
    expect(loginRes.success).toBe(false);
    expect(loginRes.rankRestricted).toBe(true);
    expect(loginRes.message).toContain('段位精选库');
  });
});
