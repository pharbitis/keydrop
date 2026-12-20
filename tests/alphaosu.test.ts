import { describe, expect, it } from 'vitest';
import { AlphaOsuService } from '../electron/main/services/alphaosu';

describe('AlphaOsuService', () => {
  it('authenticates using uid header from login response and parses real AlphaOsu recommend payload', async () => {
    const seenUidHeaders: Array<string | null> = [];
    const seenUrls: string[] = [];

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      seenUrls.push(url);
      const headers = new Headers(init?.headers);
      seenUidHeaders.push(headers.get('uid'));

      if (url.endsWith('/api/v1/login')) {
        return new Response(
          JSON.stringify({
            success: true,
            code: 200,
            message: '',
            data: {
              uid: '758406',
              keyCount: 4,
              gameMode: 3,
              mod: ['NM'],
            },
          }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }

      if (url.includes('/api/v1/self/maps/recommend')) {
        if (headers.get('uid') !== '758406') {
          return new Response(
            JSON.stringify({ success: false, code: 10403, message: 'invalid uid' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            success: true,
            code: 200,
            message: '',
            data: {
              prev: -1,
              next: 2,
              total: 87,
              list: [
                {
                  id: '5225428/DT/4/3',
                  mapName: 'Zero-Risk Syndrome - [4K] Expert',
                  mapLink: 'https://osu.ppy.sh/beatmaps/5225428',
                  mapCoverUrl: 'https://assets.ppy.sh/beatmaps/2400282/covers/cover.jpg',
                  mod: ['DT'],
                  difficulty: 5.9965,
                  keyCount: 4,
                  currentAccuracy: null,
                  currentPP: null,
                  predictAccuracy: 0.9642,
                  predictPP: 312.5,
                  newRecordPercent: 0.85,
                  ppIncrement: 42.1,
                  passPercent: 0.78,
                  ppIncrementExpect: 32.84,
                  length: 95,
                  bpm: 270,
                  sliderRatio: 0.2493,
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
    const loginRes = await svc.login('TestMania4K');
    expect(loginRes.success).toBe(true);
    expect(loginRes.user?.username).toBe('TestMania4K');
    expect(loginRes.user?.uid).toBe('758406');
    expect(loginRes.user?.keyCount).toBe(4);

    const recRes = await svc.getRecommendations({
      minStars: 4.5,
      maxStars: 7.5,
      minPassPercent: 50,
      maxPassPercent: 100,
      keyCount: [4],
      mods: ['DT'],
    });

    expect(recRes.success).toBe(true);
    expect(recRes.total).toBe(87);
    expect(recRes.items).toHaveLength(1);
    expect(seenUidHeaders[1]).toBe('758406');
    expect(seenUrls[1]).toContain('passPercent=0.5%2C1');
    expect(seenUrls[1]).toContain('keyCount=4');
    expect(seenUrls[1]).toContain('mod=DT');

    const item = recRes.items[0];
    expect(item.sid).toBe(2400282);
    expect(item.title).toBe('Zero-Risk Syndrome');
    expect(item.diffs[0].bid).toBe(5225428);
    expect(item.diffs[0].version).toBe('[4K] Expert');
    expect(item.diffs[0].patternCategory).toBe('hb');
    expect(item.diffs[0].lnRatio).toBeCloseTo(0.2493, 3);
    expect(item.alphaMeta?.mod).toBe('DT');
    expect(item.alphaMeta?.passPercent).toBeCloseTo(78);
    expect(item.alphaMeta?.newRecordPercent).toBeCloseTo(85);
    expect(item.alphaMeta?.expectedPpGain).toBeCloseTo(32.84);
    expect(item.alphaMeta?.estimatedPp).toBeCloseTo(312.5);
    expect(item.alphaMeta?.predictAccuracy).toBeCloseTo(96.42);
  });

  it('maps code 10404 to rankRestricted Chinese guidance', async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          success: false,
          code: 10404,
          message: 'user not found',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const svc = new AlphaOsuService(fakeFetch);
    const loginRes = await svc.login('NewPlayer123');
    expect(loginRes.success).toBe(false);
    expect(loginRes.rankRestricted).toBe(true);
    expect(loginRes.message).toContain('段位精选库');
  });

  it('restores persisted session without re-logging in and auto-reauths if uid expires', async () => {
    let loginCalls = 0;
    let recCalls = 0;

    const fakeFetch: typeof fetch = async (input, init) => {
      const url = String(input);
      const headers = new Headers(init?.headers);

      if (url.endsWith('/api/v1/login')) {
        loginCalls++;
        return new Response(
          JSON.stringify({
            success: true,
            code: 200,
            data: { uid: '999888', keyCount: 4, gameMode: 3, mod: ['NM'] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/v1/self/maps/recommend')) {
        recCalls++;
        if (headers.get('uid') === 'stale_uid') {
          return new Response(
            JSON.stringify({ success: false, code: 10403, message: 'invalid uid' }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }
          );
        }
        return new Response(
          JSON.stringify({
            success: true,
            code: 200,
            data: { total: 1, list: [] },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response('{}', { status: 404 });
    };

    const svc = new AlphaOsuService(fakeFetch);
    svc.restoreSession({ username: 'SavedPlayer', uid: 'stale_uid', keyCount: 4, gameMode: 3 });
    expect(svc.getCurrentUser()?.username).toBe('SavedPlayer');

    const res = await svc.getRecommendations({ keyCount: [4] });
    expect(res.success).toBe(true);
    expect(loginCalls).toBe(1);
    expect(recCalls).toBe(2);
    expect(svc.getCurrentUser()?.uid).toBe('999888');
  });
});
