# The Wonder List website

A guide to places of quality and style. Static site, built from a small set of content files.

## How it works

Everything on the site comes from five files in `source/content/`:

| File | What it holds |
|---|---|
| `places.json` | Every venue: name, area, verdict, review, price, perk, practical details |
| `guides.json` | Monthly edits and Wonder Lists, each with its list of places |
| `areas.json` | Neighbourhoods and their introductions |
| `news.json` | Short items for "The latest" on the homepage |
| `site.json` | Site name, categories, occasions, Gold Card copy, Instagram and contact details |

Run the build and it writes the finished site to the top level of this repository, which is where GitHub Pages serves it from:

```
node source/build.js
```

It also writes a spare copy to `docs/`, for a Pages setup that points at that folder.

No packages to install; it only needs Node.

The build stops with a clear message if a guide points at a place that does not exist, or a place uses an image, area or occasion that is missing.

## What gets built

- A page for every place, guide, area, occasion and category, plus the homepage, Places, Guides, Roulette, Gold Card and a "Start here" page for the Instagram bio (`links.html`)
- `sitemap.xml`, `robots.txt` (search engines and AI search crawlers allowed) and `feed.xml`
- Structured data on every page for Google

## The feed for the app

The same content is published as plain JSON, so the app can read it and nothing is entered twice:

- `api/places.json`
- `api/guides.json`
- `api/areas.json`
- `api/site.json`

## Photos and reels

- Photos go in `source/assets/img/` and are referenced by file name in the content files.
- Reel videos go in `source/assets/video/`. Set `"video": "file-name.mp4"` on a guide and it plays in place of the still.

## The sign-up page

The page where people join as a founding member or for news only. Its wording lives under `founding` in `source/content/site.json`.

While `"holding"` is `true` in `site.json`, a sign-up page is the front door (`index.html`): the grid page when `"front"` is `"grid"`, otherwise this page. The sign-up page that is not the front door stays at `join.html`, kept out of search. When the grid is the front door, `grid.html` is not a page of its own: it only sends old links on to the top of the site, and links to the front page point at the folder (`./`), never at `index.html`, so the address bar shows just the domain. Nothing of the guide is published while holding: not its pages, its data, its feed or the copy of `site.json`, because it is sample content and holds things that are under wraps until launch. Only the front page is offered to search engines. Unknown addresses get a plain not-found page with a link home. To see the guide pages beside it again for testing, set `"showGuide": true`. The preview (`source/preview/`) always holds everything.

Set `"holding"` to `false` when the guide is ready, and the guide becomes the homepage with the sign-up pages at `join.html` and `grid.html`.

Links shared on social media show `source/assets/img/share.jpg` (the logo on black), set by `founding.share`.

The grid page uses one type scale: four sizes (headings, plain-tile words, text, small print), set as `--t-xl`, `--t-l`, `--t-m` and `--t-s` at the end of `source/src/site.css`. Change a size there and nowhere else.

The tab icon is the W mark on black. The files are in `source/assets/icons/` and the build copies them to the top of the site. To remake them from a new mark: `python3 source/assets/icons/make.py source/assets/icons/mark-source.png source/assets/icons` (needs Pillow). The 16, 32 and 48 pixel sizes have slightly thicker lines so the mark stays readable in a browser tab.

The sheet script can also email you each time someone new signs up: set `notifyTo` near the top of `source/signup/google-sheet.gs` (it is left empty in this public repository).

Sign-ups that look automated get no emails and go on a "Held" tab in the sheet, with the reason. The form sends four signs with each sign-up (`t` how long the page had been open, `h` keys and taps, `k` a code from the email and the day, `w` a browser driven by a program), and the script checks them, plus Gmail addresses scattered with dots and first names that are a jumble of letters. `proof()` in `source/src/site.js` and in the script must stay identical. The site must be live with this form before a script that checks is deployed, or real sign-ups are held. `checkForBots: false` in the script switches the checks off.

Sign-ups are posted to the address in `signup.endpoint` in `site.json`. Until that is set, the form sends nothing and says so. `source/signup/google-sheet.gs` is a ready-made receiver that writes each sign-up to a Google Sheet, with the steps at the top of the file. Any service that accepts a posted form (email, name, type, source, page) works too. The form cannot see the receiver's reply, so test a sign-up yourself after connecting it.

Set `signup.privacyUrl` to the privacy notice and a link to it appears under the form.

### Instagram posts on the sign-up page

`source/instagram.js` pulls the latest posts from the Instagram account into `source/content/instagram.json` and saves their pictures into the site. It needs an access token for the account, and the steps are at the top of that file. Once real posts are in, the sign-up page shows them as a row of tiles, each opening the post. Each tile's heading is the first line of the caption, so captions that start with the place and area read best.

`.github/workflows/instagram.yml` does this by itself: every hour, and whenever the site is pushed, it pulls the latest posts, rebuilds the site and publishes it. It needs two things set once, both listed at the top of that file: the token saved as a repository secret, and Pages set to publish from GitHub Actions. If Instagram cannot be reached on a run, the page keeps the posts it already had.

The posts in `instagram.json` right now are samples (`"sample": true`). While `"showSamples"` is `true` in `site.json` they show on the built site as well, labelled as samples, and the sign-up page asks search engines not to list it. Set `showSamples` to `false` before real visitors arrive if real posts are not in yet; the page then shows a slow row of pictures in their place. The script has not been run against the live account yet.

## Putting it live

In the repository settings, open Pages and choose branch `main`, folder `/ (root)`. To use thewonderlist.com, enter it as the custom domain there and point the domain's DNS at GitHub Pages.

Page addresses in the sitemap and in the share tags use the `url` in `source/content/site.json`. Change it there if the site lives somewhere else.

While `"indexable"` is `false` in `source/content/site.json`, every page except the sign-up page asks search engines not to list it. Set it to `true` and rebuild when the real content is in.

## Before it goes public

The venue descriptions, perks and practical details are sample content, and so are three of the venues. Replace them with real, agreed content first. The footer note comes from `sampleNotice` in `source/content/site.json`.

The sign-up forms are not connected to a list yet (see The sign-up page), and there is no privacy notice to link to. The founding member wording is a draft.

## The founding offer and the 500 places

The offer shown above the sign-up fields is in `source/content/site.json` under `founding.offer` (the limit, the
wording, and what the page says once the places have gone). The sign-up sheet script enforces the same limit
(`foundingLimit` in `source/signup/google-sheet.gs`) and tells the page how many places have gone, so the page can
show how many are left. If the script does not answer, the page still names the limit and the form still works.
Change the limit in both places.

## Reels

The hourly job saves a short silent clip of the two newest reels (first 12 seconds, made small with ffmpeg) and the
newest one leads the deck at the top of the sign-up page. Clips are made fresh on each run and are not kept in the
repository, so a build made on your own machine shows the reel's cover picture instead. Instagram does not hand over
the video for some reels (those with licensed music, for one); those show their cover too.

## The lists as pages

Every Instagram carousel is kept in `source/content/lists.json` (the hourly job adds new ones and never removes
any), and each gets a page of its own at `lists/<address>.html`, with all of them at `lists.html`. A page shows the
slides to swipe through and, beside them, the caption written out as an article: its first line becomes the title,
a short line above a long paragraph becomes a heading, and hashtags, emoji and lines of account names are dropped.
A list's address is made from its title the first time it is seen and does not change afterwards.

These pages are what search engines and AI search can read, since the slides themselves are pictures. Each has
its own title and description, article details for search engines, and a place in `sitemap.xml`. The front page
lists the newest six with their opening lines, and answers the usual questions (`grid.faq` in `site.json`).
`llms.txt` gives AI assistants a plain-text account of the site and its lists. `robots.txt` welcomes search and
AI crawlers by name.

Instagram cuts captions off at about 2,200 characters, so a long list is only written out as far as its caption
goes; the rest is in the slides. `node source/instagram.js --lists` files the lists already saved, without
asking Instagram for anything.

## The grid page

`grid.html` is the first Wonder List site rebuilt: four columns of tiles on black with thin lines between them
(two on a phone), pictures mixed with short lines of text. Its wording is in `source/content/site.json` under `grid`.

- **The first row is the invitation.** The name and strapline, then a double tile with a headline and what
  members get (`grid.promise`), then the form. A line saying how many follow on Instagram is switched off; to
  show it, add `"proof": "Followed by {n} on Instagram"` under `grid` (the hourly job already saves the figure,
  rounded down to the thousand, with the posts).
- **On a phone** the order changes so the page opens with something moving: the name as a slim bar, the headline
  and its sentence, then the first big tile (the newest reel) across the full width, then the form. The gold
  button stays at the foot of the screen until a form is in view.
- **Sign-up in the grid.** The last tile of the first row is a short form (first name and email), and a wide band
  halfway down has the same with a mobile number and the list of what you get. Both pass what was typed to the
  full sign-up form, which opens in a window, sends it and shows the thank-you. After that the forms in the grid
  are replaced by a line saying the person is on the list.
- **Big tiles.** Three tiles are four times the size. The first is the lead list, shown slide by slide: a strip
  you can swipe that also moves on by itself, with a bar per slide along the top. Which list leads is set by
  `grid.lead` in `site.json`: the code from the post's Instagram address (`instagram.com/p/DhFlIA5pOoF/` gives
  `DhFlIA5pOoF`). The hourly job keeps that post after it drops out of the newest nine. With no `lead`, or if
  it cannot be found, the newest list leads. The other two big tiles are reels that have a clip, playing
  silently while on screen, or lists if there are no clips.
- **Pictures.** The other ten are the Instagram lists (covers first, then second slides), newest first, so they
  change by themselves. Each has a small mark (stacked squares for a list, a triangle for a reel) and shows the
  list's name on hover. A list opens in the viewer; a reel opens on Instagram.
- **Opening a list.** A list opens over the page on the slide that was chosen: that slide in the middle and
  lit, its neighbours dimmed (choose one to move to it). Arrows beside the slide and the arrow keys on a
  computer, a swipe on a phone; Escape, the cross or the phone's back button close it. The last card is a short
  sign-up form (wording under `founding.listEnd`). The sign-up page opens lists the same way.
- **Movement.** What is in each tile slides up from behind its own bottom edge, each tile after its own wait,
  on load and on scroll.
- **Layout.** Tiles pack themselves (`grid-auto-flow: dense`) and rows have a set height, so there are no holes
  at any width. Below 1100px the sign-up tile takes two columns and the tile marked `mz-spare` is dropped to
  keep the count even.

It sits beside the sign-up page while it is being tried and is hidden from search engines.
