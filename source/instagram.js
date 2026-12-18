#!/usr/bin/env node
/* Pulls the latest posts from the Instagram account into the site.

   It writes source/content/instagram.json and saves each post's picture into source/assets/img/
   (as ig-<id>.jpg), so the site serves its own copies and never depends on Instagram's servers.
   Run the build afterwards and the sign-up page shows the posts:

     IG_TOKEN=your-token node source/instagram.js && node source/build.js

   Two kinds of token work. Keep either one out of the repository.

   a) An Instagram token: from a Meta app set up for "Instagram API with Instagram Login" with the
      instagram_business_basic permission. It lasts 60 days; refresh it before then or the posts
      stop updating.

        IG_TOKEN=your-token node source/instagram.js --refresh     prints a fresh 60-day token

   b) A Facebook Page or system user token, for an Instagram account linked to a Facebook Page.
      Set IG_USER_ID to the Instagram account's ID as well, and the script reads through
      graph.facebook.com instead. These tokens can be made without an expiry date.

   Either way the account has to be a professional (business or creator) account.
   .github/workflows/instagram.yml runs this every hour and publishes the result.

   A carousel post becomes a list: all its slides are saved, and its tile opens them on the page.
   Each tile uses the caption: its first line is the heading, the second line the text under it.
   Start a carousel's caption with the name of the list and it reads well on the page. */
const fs = require('fs');
const path = require('path');

const root = __dirname;
const token = process.env.IG_TOKEN;
const HOW_MANY = 9;
const MAX_SLIDES = 10;
const viaFacebook = !!process.env.IG_USER_ID;
const API = viaFacebook ? 'https://graph.facebook.com' : 'https://graph.instagram.com';

async function get(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error((body.error && body.error.message) || 'Instagram answered ' + res.status);
  return body;
}

async function main() {
  if (!token) { console.error('Set IG_TOKEN to the Instagram access token first.'); process.exit(1); }
  const q = 'access_token=' + encodeURIComponent(token);

  if (process.argv.includes('--refresh')) {
    const fresh = await get(`${API}/refresh_access_token?grant_type=ig_refresh_token&${q}`);
    console.log(fresh.access_token);
    console.error('Good for ' + Math.round(fresh.expires_in / 86400) + ' days.');
    return;
  }

  const me = viaFacebook
    ? Object.assign({ user_id: process.env.IG_USER_ID }, await get(`${API}/${process.env.IG_USER_ID}?fields=username&${q}`))
    : await get(`${API}/me?fields=user_id,username&${q}`);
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

  const posts = [];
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
    }
    posts.push(post);
  }
  if (!posts.length) throw new Error('No posts came back, so nothing was changed.');

  // Clear out pictures from posts that have dropped off the end.
  const keep = new Set(posts.flatMap((p) => [p.image].concat(p.slides || [])));
  fs.readdirSync(imgDir).filter((f) => /^ig-.*\.jpg$/.test(f) && !keep.has(f)).forEach((f) => fs.rmSync(path.join(imgDir, f)));

  // Nothing new since the last run: leave the file alone, so nothing changes in the repository.
  const file = path.join(root, 'content/instagram.json');
  const before = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  if (!before.sample && JSON.stringify(before.posts) === JSON.stringify(posts)) {
    console.log(`No new posts from @${me.username}.`);
    return;
  }
  fs.writeFileSync(file, JSON.stringify({ sample: false, account: me.username, updated: new Date().toISOString(), posts }, null, 2) + '\n');
  console.log(`Saved ${posts.length} posts from @${me.username}.`);
}

main().catch((e) => { console.error('Instagram: ' + e.message); process.exit(1); });
