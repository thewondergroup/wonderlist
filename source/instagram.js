#!/usr/bin/env node
/* Pulls the latest posts from the Instagram account into the site.

   It writes source/content/instagram.json and saves each post's picture into source/assets/img/
   (as ig-<id>.jpg), so the site serves its own copies and never depends on Instagram's servers.
   Run the build afterwards and the sign-up page shows the posts:

     IG_TOKEN=your-token node source/instagram.js && node source/build.js

   Two kinds of token work, and the script tells them apart by itself. Keep either one out of the repository.

   a) A system user token (it starts "EAA"). This is what Meta's app dashboard gives apps made since
      late 2026, under Instagram API > API setup with Unified login. It does not expire. The script
      reads through graph.facebook.com and finds the Instagram account the token was given.
      Set IG_USER_ID only if the token can see several accounts and it picks the wrong one.

   b) An Instagram token (it starts "IG"), from older apps set up for "Instagram API with Instagram
      Login". It lasts 60 days; refresh it before then or the posts stop updating.

        IG_TOKEN=your-token node source/instagram.js --refresh     prints a fresh 60-day token

   Either way the account has to be a professional (business or creator) account.
   .github/workflows/instagram.yml runs this every hour and publishes the result.

   The newest reels also get a short silent clip (source/assets/video/ig-<id>.mp4) so the page can play
   them. Clips are made fresh on every run and are not kept in the repository. With ffmpeg installed a
   clip is the reel's first seconds, made small; without it, only reels that are already small are used.
   Instagram does not hand over the video for some reels (those with licensed music, for one): they
   show their cover picture instead.

   A carousel post becomes a list: all its slides are saved, and its tile opens them on the page.
   Each tile uses the caption: its first line is the heading, the second line the text under it.
   Start a carousel's caption with the name of the list and it reads well on the page. */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = __dirname;
const token = process.env.IG_TOKEN;
const HOW_MANY = 9;
const MAX_SLIDES = 10;
const MAX_CLIPS = 2;        // how many of the newest reels get a clip
const CLIP_SECONDS = 12;    // how much of each reel the page plays
const CLIP_MAX_MB = 80;     // bigger downloads than this are left alone
const viaFacebook = !!process.env.IG_USER_ID || !/^IG/.test(token || '');
const API = viaFacebook ? 'https://graph.facebook.com' : 'https://graph.instagram.com';

// Every list (carousel) ever pulled in is kept in content/lists.json, with its pictures, so each one can have a
// page of its own on the site that stays put after the post has dropped out of the newest few. A list's address
// is made from its title the first time it is seen and never changes after that.
const listsFile = path.join(root, 'content/lists.json');
function plain(text) {
  return String(text || '').replace(/#[^\s#]+/g, '').replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
}
function slugOf(caption) {
  const first = plain(String(caption || '').split(/\n+/)[0] || '');
  return first.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, '').replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').split('-').slice(0, 9).join('-')
    // An address cut short should not end on a loose word such as "in" or "of".
    .replace(/(-(in|of|the|a|an|to|and|on|for|at|with|is|might|this|that))+$/, '') || 'list';
}
function archive(posts) {
  const saved = fs.existsSync(listsFile) ? JSON.parse(fs.readFileSync(listsFile, 'utf8')) : { lists: [] };
  const before = JSON.stringify(saved);
  posts.filter((p) => (p.slides || []).length > 1 && !p.video).forEach((p) => {
    const entry = { id: p.id, permalink: p.permalink, caption: p.caption, timestamp: p.timestamp, image: p.image, slides: p.slides };
    const old = saved.lists.find((l) => l.id === p.id);
    if (old) { Object.assign(old, entry); return; }
    let slug = slugOf(p.caption);
    for (let n = 2; saved.lists.some((l) => l.slug === slug); n += 1) slug = slugOf(p.caption) + '-' + n;
    saved.lists.push(Object.assign({ slug }, entry));
  });
  saved.lists.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
  if (JSON.stringify(saved) !== before) fs.writeFileSync(listsFile, JSON.stringify(saved, null, 2) + '\n');
  return saved.lists;
}

async function get(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error((body.error && body.error.message) || 'Instagram answered ' + res.status);
  return body;
}

// Which Instagram account to read, and its name.
async function account(q) {
  if (!viaFacebook) return get(`${API}/me?fields=user_id,username&${q}`);
  if (process.env.IG_USER_ID) {
    return Object.assign({ user_id: process.env.IG_USER_ID }, await get(`${API}/${process.env.IG_USER_ID}?fields=username&${q}`));
  }
  // A system user token: the accounts it was given. Failing that, accounts linked to its Facebook Pages.
  let found = [];
  try {
    found = ((await get(`${API}/me/assigned_instagram_accounts?fields=id,username&${q}`)).data || []);
  } catch (e) { /* fall through to Pages */ }
  if (!found.length) {
    const pages = (await get(`${API}/me/accounts?fields=instagram_business_account{id,username}&${q}`)).data || [];
    found = pages.map((p) => p.instagram_business_account).filter(Boolean);
  }
  if (!found.length) throw new Error('This token cannot see any Instagram account. Check the account was added when the token was made.');
  const wanted = JSON.parse(fs.readFileSync(path.join(root, 'content/site.json'), 'utf8')).instagram;
  const pick = found.find((a) => a.username === wanted) || found[0];
  return { user_id: pick.id, username: pick.username };
}

async function main() {
  // node source/instagram.js --lists  files the lists already saved here, without asking Instagram for anything.
  if (process.argv.includes('--lists')) {
    const file = path.join(root, 'content/instagram.json');
    const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    console.log(`Lists kept: ${saved.sample ? 0 : archive(saved.posts || []).length}.`);
    return;
  }
  if (!token) { console.error('Set IG_TOKEN to the Instagram access token first.'); process.exit(1); }
  const q = 'access_token=' + encodeURIComponent(token);

  if (process.argv.includes('--refresh') && viaFacebook) {
    console.error('This kind of token does not expire, so there is nothing to refresh.');
    return;
  }
  if (process.argv.includes('--refresh')) {
    const fresh = await get(`${API}/refresh_access_token?grant_type=ig_refresh_token&${q}`);
    console.log(fresh.access_token);
    console.error('Good for ' + Math.round(fresh.expires_in / 86400) + ' days.');
    return;
  }

  const me = await account(q);

  // How many people follow the account, rounded down to the thousand, for the line on the grid page. It is
  // rounded so the file only changes when the figure passes a thousand, not every hour. If Instagram will not
  // say, the last figure is kept.
  let followers = null;
  try {
    const who = await get(`${API}/${viaFacebook ? me.user_id : 'me'}?fields=followers_count&${q}`);
    if (who.followers_count >= 1000) followers = Math.floor(who.followers_count / 1000) * 1000;
  } catch (e) {
    console.error('Follower count not available: ' + e.message);
  }
  const fields = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,children{id,media_type,media_url,thumbnail_url}';
  const media = await get(`${API}/${me.user_id}/media?fields=${fields}&limit=${HOW_MANY * 2}&${q}`);

  const imgDir = path.join(root, 'assets/img');
  // A reel has a still (thumbnail_url); a photo is its own picture.
  const picture = (m) => (m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url);
  async function save(m) {
    const pic = picture(m);
    if (!pic) return null;
    const file = 'ig-' + String(m.id).replace(/[^0-9a-z]/gi, '') + '.jpg';
    // A picture already saved on an earlier run is kept as it is.
    if (fs.existsSync(path.join(imgDir, file))) return file;
    const res = await fetch(pic);
    if (!res.ok) return null;
    fs.writeFileSync(path.join(imgDir, file), Buffer.from(await res.arrayBuffer()));
    return file;
  }

  // A short silent clip of a reel, for the page to play. Returns the file name, or null when there is no video to use.
  const vidDir = path.join(root, 'assets/video');
  async function clip(m) {
    if (m.media_type !== 'VIDEO' || !m.media_url) return null;
    const file = 'ig-' + String(m.id).replace(/[^0-9a-z]/gi, '') + '.mp4';
    const out = path.join(vidDir, file);
    if (fs.existsSync(out)) return file;
    const res = await fetch(m.media_url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > CLIP_MAX_MB * 1e6) return null;
    fs.mkdirSync(vidDir, { recursive: true });
    const raw = out + '.download';
    fs.writeFileSync(raw, buf);
    const made = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-t', String(CLIP_SECONDS), '-an',
      '-vf', 'scale=720:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-f', 'mp4', out]);
    if (made.status === 0 && fs.existsSync(out) && fs.statSync(out).size > 10000) { fs.rmSync(raw); return file; }
    // No ffmpeg, or it could not read the file: use the reel as it came, but only when it is small enough for a web page.
    fs.rmSync(out, { force: true });
    if (buf.length > 9e6) { fs.rmSync(raw); return null; }
    fs.renameSync(raw, out);
    return file;
  }

  const posts = [];
  let clips = 0;
  for (const m of media.data || []) {
    if (posts.length >= HOW_MANY) break;
    if (!m.permalink) continue;
    const post = { id: m.id, type: m.media_type, permalink: m.permalink, caption: m.caption || '', timestamp: m.timestamp || '' };
    if (m.media_type === 'CAROUSEL_ALBUM') {
      const slides = [];
      for (const child of ((m.children && m.children.data) || []).slice(0, MAX_SLIDES)) {
        const file = await save(child);
        if (file) slides.push(file);
      }
      if (!slides.length) continue;
      post.image = slides[0];
      post.slides = slides;
    } else {
      post.image = await save(m);
      if (!post.image) continue;
      if (clips < MAX_CLIPS) {
        const video = await clip(m).catch(() => null);
        if (video) { post.video = video; clips += 1; }
      }
    }
    posts.push(post);
  }
  if (!posts.length) throw new Error('No posts came back, so nothing was changed.');

  // The list chosen to lead the grid page (grid.lead in site.json: the code from its Instagram address) stays
  // after it has dropped out of the newest posts. It is carried over from the copy already saved here, pictures
  // and all, so nothing more is asked of Instagram.
  const file = path.join(root, 'content/instagram.json');
  const before = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const grid = JSON.parse(fs.readFileSync(path.join(root, 'content/site.json'), 'utf8')).grid || {};
  if (grid.lead && !before.sample && !posts.some((p) => p.permalink.includes(grid.lead))) {
    const kept = (before.posts || []).find((p) => p.permalink && p.permalink.includes(grid.lead));
    if (kept) { posts.push(kept); console.log('Kept the lead list: ' + grid.lead + '.'); }
  }

  const lists = archive(posts);
  console.log(`Lists kept: ${lists.length}.`);

  // Clear out pictures from posts that have dropped off the end. Pictures of the kept lists stay.
  const keep = new Set(posts.concat(lists).flatMap((p) => [p.image].concat(p.slides || [])));
  fs.readdirSync(imgDir).filter((f) => /^ig-.*\.jpg$/.test(f) && !keep.has(f)).forEach((f) => fs.rmSync(path.join(imgDir, f)));
  const keepClips = new Set(posts.map((p) => p.video).filter(Boolean));
  if (fs.existsSync(vidDir)) fs.readdirSync(vidDir).filter((f) => /^ig-/.test(f) && !keepClips.has(f)).forEach((f) => fs.rmSync(path.join(vidDir, f)));
  console.log(`Reel clips: ${keepClips.size}.`);

  // Nothing new since the last run: leave the file alone, so nothing changes in the repository.
  if (followers == null && !before.sample && before.followers) followers = before.followers;
  if (!before.sample && JSON.stringify(before.posts) === JSON.stringify(posts) && (before.followers || null) === followers) {
    console.log(`No new posts from @${me.username}.`);
    return;
  }
  const out = { sample: false, account: me.username, updated: new Date().toISOString() };
  if (followers) out.followers = followers;
  out.posts = posts;
  fs.writeFileSync(file, JSON.stringify(out, null, 2) + '\n');
  console.log(`Saved ${posts.length} posts from @${me.username}.`);
}

main().catch((e) => { console.error('Instagram: ' + e.message); process.exit(1); });
