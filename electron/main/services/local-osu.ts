import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';
import type { ClientType, LocalOsuStatus } from '../../../shared/types';

const FORBIDDEN_WIN_CHARS = /[<>:"/\\|?*\x00-\x1f]+/g;
const LEADING_SID_RE = /^(\d{2,9})(?:\s+|$)/;
const OSU_SET_ID_RE = /^BeatmapSetID\s*:\s*(\d+)/m;
const OSU_BEATMAP_ID_RE = /^BeatmapID\s*:\s*(\d+)/m;

export function sanitizeFolderName(raw: string): string {
  const cleaned = raw
    .replace(FORBIDDEN_WIN_CHARS, '_')
    .replace(/[\s.]+$/g, '')
    .trim();
  const capped = cleaned.slice(0, 120).replace(/[\s.]+$/g, '').trim();
  return capped || 'beatmap';
}

export function isValidZipBuffer(buf: Buffer): boolean {
  return (
    buf.length >= 4 &&
    buf[0] === 0x50 &&
    buf[1] === 0x4b &&
    (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07) &&
    (buf[3] === 0x04 || buf[3] === 0x06 || buf[3] === 0x08)
  );
}

export function isValidZipFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (stat.size < 64) return false;
    const fd = fs.openSync(filePath, 'r');
    try {
      const header = Buffer.alloc(4);
      fs.readSync(fd, header, 0, 4, 0);
      return isValidZipBuffer(header);
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return false;
  }
}

export function detectOsuInstallation(): { osuDir: string; songsDir: string } | null {
  const candidates: string[] = [];
  if (process.env.LOCALAPPDATA) {
    candidates.push(path.join(process.env.LOCALAPPDATA, 'osu!'));
  }
  const home = os.homedir();
  candidates.push(
    path.join(home, 'AppData', 'Local', 'osu!'),
    'C:\\osu!',
    'D:\\osu!',
    'E:\\osu!',
    'D:\\Games\\osu!',
    'E:\\Games\\osu!'
  );

  for (const dir of candidates) {
    const songs = path.join(dir, 'Songs');
    if (fs.existsSync(songs) && fs.statSync(songs).isDirectory()) {
      return { osuDir: dir, songsDir: songs };
    }
  }
  return null;
}

export function detectLazerInstallation(): { exePath: string; dataDir: string } | null {
  const localAppData = process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  const roamingAppData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');

  const exeCandidates = [
    path.join(localAppData, 'osulazer', 'current', 'osu!.exe'),
    path.join(localAppData, 'osulazer', 'osu!.exe'),
    path.join(localAppData, 'Programs', 'osulazer', 'osu!.exe'),
    'C:\\osulazer\\current\\osu!.exe',
    'D:\\osulazer\\current\\osu!.exe',
  ];

  const dataDir = path.join(roamingAppData, 'osu');
  const foundExe = exeCandidates.find((p) => fs.existsSync(p));
  if (foundExe) {
    return { exePath: foundExe, dataDir: fs.existsSync(dataDir) ? dataDir : '' };
  }
  if (fs.existsSync(path.join(dataDir, 'client.realm'))) {
    return { exePath: '', dataDir };
  }
  return null;
}

export function spawnOszInLazer(oszPath: string, lazerExePath?: string): void {
  if (!oszPath || !fs.existsSync(oszPath)) {
    throw new Error(`找不到 .osz 文件：${oszPath}`);
  }
  if (lazerExePath && fs.existsSync(lazerExePath)) {
    const child = spawn(lazerExePath, [oszPath], {
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
    });
    child.unref();
    return;
  }
  throw new Error('未配置有效的 osu!lazer 可执行文件路径');
}

export class LocalOsuService {
  private clientType: ClientType = 'stable';
  private osuDir = '';
  private songsDir = '';
  private lazerExePath = '';
  private ownedSids = new Set<number>();
  private ownedBids = new Set<number>();
  private lastScannedAt = 0;

  getStatus(): LocalOsuStatus {
    const stableDetected = Boolean(this.songsDir && fs.existsSync(this.songsDir));
    const lazerDetected = Boolean(this.lazerExePath && fs.existsSync(this.lazerExePath));
    return {
      clientType: this.clientType,
      detected: this.clientType === 'lazer' ? lazerDetected : stableDetected,
      osuDir: this.osuDir,
      songsDir: this.songsDir,
      lazerDetected,
      lazerExePath: this.lazerExePath,
      ownedCount: this.ownedSids.size,
      ownedSids: [...this.ownedSids],
      lastScannedAt: this.lastScannedAt,
    };
  }

  hasSid(sid: number): boolean {
    return this.ownedSids.has(sid);
  }

  hasBid(bid: number): boolean {
    return this.ownedBids.has(bid);
  }

  markOwned(sid: number, bids: number[] = []): void {
    if (sid > 0) this.ownedSids.add(sid);
    for (const b of bids) {
      if (b > 0) this.ownedBids.add(b);
    }
  }

  async scanSongsDir(songsDir: string, osuDir = ''): Promise<LocalOsuStatus> {
    this.clientType = 'stable';
    this.songsDir = songsDir;
    this.osuDir = osuDir || (songsDir ? path.dirname(songsDir) : '');
    this.ownedSids.clear();
    this.ownedBids.clear();

    if (!songsDir || !fs.existsSync(songsDir)) {
      this.lastScannedAt = Date.now();
      return this.getStatus();
    }

    const entries = await fs.promises.readdir(songsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        const prefix = entry.name.match(LEADING_SID_RE);
        if (prefix) {
          this.ownedSids.add(Number(prefix[1]));
          continue;
        }
        // Fallback: inspect first .osu file inside non-numeric folder
        const folderPath = path.join(songsDir, entry.name);
        await this.scanOsuMetadataInFolder(folderPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.osz')) {
        const prefix = entry.name.match(LEADING_SID_RE);
        if (prefix) {
          this.ownedSids.add(Number(prefix[1]));
        }
      }
    }

    this.lastScannedAt = Date.now();
    return this.getStatus();
  }

  async scanLazerLibrary(
    downloadDir: string,
    importedSids: number[],
    lazerExePath: string
  ): Promise<LocalOsuStatus> {
    this.clientType = 'lazer';
    this.lazerExePath = lazerExePath;
    this.ownedSids.clear();
    this.ownedBids.clear();

    for (const sid of importedSids) {
      if (Number.isFinite(sid) && sid > 0) this.ownedSids.add(sid);
    }

    if (downloadDir && fs.existsSync(downloadDir)) {
      const entries = await fs.promises.readdir(downloadDir, { withFileTypes: true });
      for (const entry of entries) {
        if (entry.isFile() && entry.name.toLowerCase().endsWith('.osz')) {
          const prefix = entry.name.match(LEADING_SID_RE);
          if (prefix) {
            this.ownedSids.add(Number(prefix[1]));
          }
        }
      }
    }

    this.lastScannedAt = Date.now();
    return this.getStatus();
  }

  private async scanOsuMetadataInFolder(folderPath: string): Promise<void> {
    try {
      const files = await fs.promises.readdir(folderPath);
      const osuFile = files.find((f) => f.toLowerCase().endsWith('.osu'));
      if (!osuFile) return;

      const handle = await fs.promises.open(path.join(folderPath, osuFile), 'r');
      try {
        const buf = Buffer.alloc(4096);
        const { bytesRead } = await handle.read(buf, 0, 4096, 0);
        const text = buf.subarray(0, bytesRead).toString('utf-8');
        const sidMatch = text.match(OSU_SET_ID_RE);
        if (sidMatch) {
          const sid = Number(sidMatch[1]);
          if (sid > 0) this.ownedSids.add(sid);
        }
        const bidMatch = text.match(OSU_BEATMAP_ID_RE);
        if (bidMatch) {
          const bid = Number(bidMatch[1]);
          if (bid > 0) this.ownedBids.add(bid);
        }
      } finally {
        await handle.close();
      }
    } catch {
      // Ignore unreadable individual folders
    }
  }

  async extractOszToSongs(
    oszPath: string,
    songsDir: string,
    meta: { sid: number; artist: string; title: string }
  ): Promise<string> {
    if (!songsDir) {
      throw new Error('未配置 osu! Songs 目录');
    }
    fs.mkdirSync(songsDir, { recursive: true });

    const folderName = sanitizeFolderName(`${meta.sid} ${meta.artist} - ${meta.title}`);
    const targetDir = path.resolve(songsDir, folderName);

    const zip = new AdmZip(oszPath);
    const entries = zip.getEntries();
    for (const entry of entries) {
      const rawName = entry.rawEntryName
        ? entry.rawEntryName.toString('utf-8').replace(/\\/g, '/')
        : entry.entryName.replace(/\\/g, '/');
      const entryName = entry.entryName.replace(/\\/g, '/');
      if (
        rawName.startsWith('/') ||
        rawName.includes('..') ||
        /^[a-zA-Z]:/.test(rawName) ||
        entryName.startsWith('/') ||
        entryName.includes('..') ||
        /^[a-zA-Z]:/.test(entryName)
      ) {
        throw new Error(`检测到不安全的压缩包路径 (Unsafe ZIP entry): ${rawName}`);
      }
      const destPath = path.resolve(targetDir, entryName);
      if (!destPath.startsWith(targetDir + path.sep) && destPath !== targetDir) {
        throw new Error(`检测到不安全的压缩包路径 (Unsafe ZIP path): ${entryName}`);
      }
    }

    fs.mkdirSync(targetDir, { recursive: true });
    for (const entry of entries) {
      const destPath = path.resolve(targetDir, entry.entryName);
      if (entry.isDirectory) {
        fs.mkdirSync(destPath, { recursive: true });
      } else {
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        await fs.promises.writeFile(destPath, entry.getData());
      }
    }

    this.markOwned(meta.sid);
    return targetDir;
  }

  async saveOszFile(
    partPath: string,
    destDir: string,
    meta: { sid: number; artist: string; title: string },
    markAsOwned: boolean
  ): Promise<string> {
    fs.mkdirSync(destDir, { recursive: true });
    const fileName = `${sanitizeFolderName(`${meta.sid} ${meta.artist} - ${meta.title}`)}.osz`;
    const destPath = path.join(destDir, fileName);
    try {
      await fs.promises.rename(partPath, destPath);
    } catch {
      await fs.promises.copyFile(partPath, destPath);
      await fs.promises.unlink(partPath).catch(() => undefined);
    }
    if (markAsOwned) {
      this.markOwned(meta.sid);
    }
    return destPath;
  }
}
