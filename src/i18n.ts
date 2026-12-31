import { createContext, useContext } from 'react';
import type { CustomTag, Language } from '@shared/types';
import { englishNotes } from './curatedNotes';

const labels = new Map<string, string>([
  ['萌新 0–1k', 'Beginner 0–1k'], ['进阶 1k–4k', 'Intermediate 1k–4k'],
  ['6~8 段', 'Dan 6–8'], ['9~10 段', 'Dan 9–10'], ['α~β 段', 'Dan α–β'], ['γ~δ 段', 'Dan γ–δ'],
  ['常规', 'Rice'], ['常规(米)', 'Rice'], ['HB(混合)', 'Hybrid'], ['LN(面)', 'Long notes'],
  ['高密爆发', 'Dense bursts'], ['高速BPM', 'High BPM'], ['耐力长图', 'Stamina'],
  ['短小水图', 'Short farm'], ['高通过率', 'High pass rate'], ['水图', 'Farm'],
  ['散点', 'Singles'], ['入门', 'Beginner'], ['轻面', 'Light LN'], ['双押', 'Jumps'],
  ['节奏稳', 'Steady rhythm'], ['楼梯', 'Stairs'], ['交互', 'Trills'], ['耐力', 'Endurance'],
  ['面入门', 'Intro to LN'], ['小切', 'Light streams'], ['高速', 'Speed'], ['轻切', 'Light JS'],
  ['反键', 'Inverse'], ['面切', 'LN streams'], ['对拍', 'Jacks'], ['切', 'Streams'],
  ['小叠', 'Light jacks'], ['面叠', 'LN jacks'], ['协调', 'Coordination'], ['拍拍拍', 'Repeated hits'],
  ['叠', 'Chordjacks'], ['对切', 'Jumpstreams'], ['爆发', 'Bursts'], ['手速', 'Speed'],
  ['LN切', 'LN streams'], ['面海', 'Dense LN'], ['切叠', 'Streams + jacks'], ['尾杀', 'Hard ending'],
  ...englishNotes,
]);

const presets = new Map([
  ['tag_pp', ['待刷PP', 'PP goals']], ['tag_warmup', ['热手图', 'Warm-up']],
  ['tag_goodfeel', ['手感极佳', 'Feels great']], ['tag_stamina', ['耐力练习', 'Stamina practice']],
]);

// Translate only known service messages. Leave third-party diagnostics intact.
const messages = new Map([
  ['谱面快照与曲包 ID 不匹配', 'The saved map does not match this set ID.'],
  ['无效的 Tag 备份文件格式', 'Invalid tag backup format.'],
  ['导入失败', 'Import failed'],
  ['未配置有效的 osu!lazer 可执行文件路径', 'Select a valid osu!lazer executable.'],
  ['未配置 osu! Songs 目录', 'Select your osu! Songs folder.'],
  ['请先切换至 osu!lazer', 'Switch to osu!lazer first.'],
  ['文件已移动或删除，请重新下载', 'The file was moved or deleted. Download it again.'],
  ['未配置 osu!lazer 导入启动器', 'The osu!lazer import launcher is not configured.'],
  ['所有镜像源均下载失败', 'All mirrors failed.'], ['响应流为空', 'Empty response stream.'],
  ['osu.direct 暂不可达，已自动切换至 Sayobot（小夜镜像）检索', 'osu.direct is unavailable. Switched to Sayobot.'],
  ['连接 AlphaOsu 失败', 'Could not connect to AlphaOsu.'],
  ['拉取推荐列表失败', 'Could not load recommendations.'], ['拉取失败', 'Could not refresh recommendations.'],
  ['检索失败，请检查网络连接', 'Search failed. Check your connection.'],
  ['谱面解析失败，请稍后重试', 'Could not look up beatmaps. Try again later.'],
  ['请输入 osu! 用户名', 'Enter an osu! username.'], ['请先输入 osu! 用户名登录 AlphaOsu', 'Enter your osu! username to use AlphaOsu.'],
  ['AlphaOsu 会话 UID 无效，请重新输入用户名连接。', 'Invalid AlphaOsu session. Reconnect with your username.'],
  ['AlphaOsu 刷新过于频繁，请稍后再试。', 'AlphaOsu rate limit reached. Try again later.'],
  ['AlphaOsu 暂时无法连接到 osu! 服务，请稍后重试。', 'AlphaOsu cannot reach osu!. Try again later.'],
  ['AlphaOsu 服务器开小差了，请稍后重试。', 'AlphaOsu server error. Try again later.'],
  ['AlphaOsu 请求失败', 'AlphaOsu request failed.'],
  ['AlphaOsu 登录响应未返回有效 UID，请确认用户名正确后重试。', 'AlphaOsu returned no valid user ID. Check your username.'],
]);

function englishMessage(raw: string): string {
  const msg = raw.replace(/^Error invoking remote method .*?: Error: /, '');
  if (messages.has(msg)) return messages.get(msg)!;
  if (msg.startsWith('AlphaOsu 暂未收录')) {
    return 'AlphaOsu covers the top 9,999 mania players worldwide or top 10,000 in China. Try another player or browse Curated 4K.';
  }
  if (msg.startsWith('导入失败：')) return 'Import failed: ' + englishMessage(msg.slice(5));
  return msg
    .replace(/^有 (\d+) 个导入请求未发送，请查看下载队列$/, 'Unsent import requests: $1. Check the queue.')
    .replace(/^镜像 (.+) 返回的不是有效 .osz 压缩包$/, '$1 returned an invalid .osz file.')
    .replace(/^镜像返回非压缩包内容/, 'Mirror returned non-archive content')
    .replace(/^检测到不安全的压缩包路径 \(Unsafe ZIP (entry|path)\)/, 'Unsafe ZIP $1')
    .replace(/^找不到 .osz 文件：/, '.osz file not found: ')
    .replace(/^无法连接 AlphaOsu：(.+)，可先使用内置段位精选库。$/, 'Could not connect to AlphaOsu: $1. Try Curated 4K.')
    .replace(/^AlphaOsu 请求超时或失败：/, 'AlphaOsu request failed or timed out: ')
    .replace('网络异常', 'Network error');
}

function makeLocale(language: Language) {
  const isEnglish = language === 'en';
  return {
    language,
    t: (zh: string, en: string) => isEnglish ? en : zh,
    label: (key: string) => isEnglish ? labels.get(key) ?? key : key,
    tagName: ({ id, name }: CustomTag) => {
      const preset = presets.get(id);
      return isEnglish && preset && name === preset[0] ? preset[1] : name;
    },
    message: (raw: string) => isEnglish ? englishMessage(raw) : raw,
  };
}

const chinese = makeLocale('zh-CN');
const english = makeLocale('en');
export const localeFor = (language?: Language) => language === 'en' ? english : chinese;
export const LocaleContext = createContext(chinese);
export const useLocale = () => useContext(LocaleContext);
