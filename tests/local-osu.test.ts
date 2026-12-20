import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';
import {
  LocalOsuService,
  isValidZipBuffer,
  sanitizeFolderName,
} from '../electron/main/services/local-osu';

describe('LocalOsuService', () => {
  let tmpDir: string;
  let songsDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'keydrop-osu-'));
    songsDir = path.join(tmpDir, 'Songs');
    fs.mkdirSync(songsDir, { recursive: true });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('sanitizes Windows forbidden characters and trailing dots', () => {
    expect(sanitizeFolderName('347650 typeMARS - Triumph: <Regret>?...  ')).toBe(
      '347650 typeMARS - Triumph_ _Regret_'
    );
  });

  it('scans numeric folder prefixes and non-numeric .osu metadata fallback', async () => {
    fs.mkdirSync(path.join(songsDir, '347650 typeMARS - Triumph & Regret'));
    fs.mkdirSync(path.join(songsDir, '519080 Camellia - Galaxy Collapse'));

    const customFolder = path.join(songsDir, 'My Custom Practice Map');
    fs.mkdirSync(customFolder);
    fs.writeFileSync(
      path.join(customFolder, 'chart.osu'),
      'osu file format v14\n[Metadata]\nTitle:Custom\nBeatmapID:123456\nBeatmapSetID:654321\n',
      'utf-8'
    );

    const service = new LocalOsuService();
    const status = await service.scanSongsDir(songsDir, tmpDir);

    expect(status.detected).toBe(true);
    expect(status.ownedCount).toBe(3);
    expect(service.hasSid(347650)).toBe(true);
    expect(service.hasSid(519080)).toBe(true);
    expect(service.hasSid(654321)).toBe(true);
  });

  it('validates ZIP magic bytes accurately', () => {
    expect(isValidZipBuffer(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]))).toBe(true);
    expect(isValidZipBuffer(Buffer.from('<html>503 Service Unavailable</html>'))).toBe(false);
  });

  it('safely extracts a valid .osz archive into Songs and updates owned index', async () => {
    const zip = new AdmZip();
    zip.addFile('map.osu', Buffer.from('osu file format v14\n[Metadata]\nBeatmapSetID:777888\n'));
    zip.addFile('audio.mp3', Buffer.from('fake-mp3-data'));
    const oszPath = path.join(tmpDir, '777888.osz.part');
    zip.writeZip(oszPath);

    const service = new LocalOsuService();
    await service.scanSongsDir(songsDir, tmpDir);
    const extractedDir = await service.extractOszToSongs(oszPath, songsDir, {
      sid: 777888,
      artist: 'Artist/Name',
      title: 'Title:Test',
    });

    expect(fs.existsSync(path.join(extractedDir, 'map.osu'))).toBe(true);
    expect(service.hasSid(777888)).toBe(true);
  });

  it('rejects malicious ZIP entries attempting path traversal (Zip Slip)', async () => {
    const zip = new AdmZip();
    zip.addFile('aa/evil.txt', Buffer.from('pwned'));
    const rawBuf = Buffer.from(zip.toBuffer());
    // Replace same-length 'aa/evil.txt' with '../evil.txt' in both local & central headers
    const needle = Buffer.from('aa/evil.txt', 'utf-8');
    const replacement = Buffer.from('../evil.txt', 'utf-8');
    let idx = rawBuf.indexOf(needle);
    while (idx !== -1) {
      replacement.copy(rawBuf, idx);
      idx = rawBuf.indexOf(needle, idx + replacement.length);
    }
    const oszPath = path.join(tmpDir, 'evil.osz');
    fs.writeFileSync(oszPath, rawBuf);

    const service = new LocalOsuService();
    await expect(
      service.extractOszToSongs(oszPath, songsDir, {
        sid: 999999,
        artist: 'Bad',
        title: 'Map',
      })
    ).rejects.toThrow(/unsafe/i);
    expect(fs.existsSync(path.join(songsDir, 'evil.txt'))).toBe(false);
  });

  it('tracks owned beatmaps in osu!lazer mode from downloadDir .osz files and imported sid history', async () => {
    const dlDir = path.join(tmpDir, 'lazer-osz');
    fs.mkdirSync(dlDir, { recursive: true });
    fs.writeFileSync(path.join(dlDir, '347650 typeMARS - Triumph.osz'), Buffer.from('PK\x03\x04'));

    const service = new LocalOsuService();
    const status = await service.scanLazerLibrary(dlDir, [514461], 'C:\\fake\\osu!.exe');

    expect(status.clientType).toBe('lazer');
    expect(status.ownedCount).toBe(2);
    expect(service.hasSid(347650)).toBe(true);
    expect(service.hasSid(514461)).toBe(true);
  });
});
