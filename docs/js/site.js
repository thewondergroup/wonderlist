/* The Wonder List: page templates and behaviour.
   The same templates build the static pages (Node, see build.js) and run the hash-routed preview (browser). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) { module.exports = factory(); }
  else { root.WL = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function slugify(s) {
    return String(s).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }
  function lower(s) { return s.charAt(0).toLowerCase() + s.slice(1); }
  function listWords(arr) {
    if (arr.length < 2) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];
  }
  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  /* While "holding" is on in site.json, the sign-up page is the front door (index.html)
     and the guide's own homepage moves to home.html. */
  /* A short code from an email address and a day number. The sign-up form sends it and the sheet's script works
     out the same code, so a sign-up that never ran this page's own form does not match. Keep it identical to
     proof() in source/signup/google-sheet.gs. */
  function proof(email, day) {
    var text = String(email || '').trim().toLowerCase() + '|wl|' + day, h = 5381;
    for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }

  function makeCtx(mode, base, site) {
    base = base || '';
    var holding = !!(site && site.holding);
    // While holding, the front page is one of the two sign-up pages; the other keeps its own address.
    var front = holding ? (site.front === 'grid' && site.grid ? 'grid' : 'join') : 'home';
    return {
      mode: mode,
      base: base,
      img: function (name) { return base + 'img/' + name; },
      link: function (route, slug) {
        if (mode === 'app') {
          if (slug) return '#' + route + '-' + slug;
          return '#' + route;
        }
        if (route === 'home') return base + (holding && site.showGuide ? 'home.html' : 'index.html');
        // The front page is linked by the folder, not by index.html, so its address stays clean.
        if (route === 'join' || route === 'grid') return route === front ? (base || './') : base + route + '.html';
        if (route === 'list') return base + 'lists/' + slug + '.html';
        if (route === 'place') return base + 'places/' + slug + '.html';
        if (route === 'guide') return base + 'guides/' + slug + '.html';
        if (route === 'area' || route === 'occasion' || route === 'category' || route === 'feature') return base + 'london/' + slug + '.html';
        return base + route + '.html';
      }
    };
  }

  function logo() {
    return '<svg viewBox="0 0 1080 635" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d="M318 632C316 630 308 618 287 582C272 555 255 525 249 516C238 497 229 480 216 459C213 452 205 439 200 430C195 421 188 409 185 404C181 398 153 348 120 292C88 237 60 187 56 182C53 176 46 164 41 155C20 118 16 112 9 100C5 93 1 87 1 86C1 85 13 85 35 85L68 86 L71 90C76 98 86 117 157 239C192 300 225 356 228 363C236 375 253 406 265 427C310 505 329 538 330 538C331 538 496 316 497 315C497 314 494 311 491 306C424 226 401 182 401 136C401 71 446 16 509 3C524 -0 556 -0 571 3C634 16 679 71 679 136C679 182 656 226 589 306C586 311 583 314 583 315C584 316 749 538 750 538C751 538 770 505 815 427C827 406 844 375 852 363C855 356 888 300 923 239C994 117 1004 98 1009 90L1012 86 L1045 85C1067 85 1079 85 1079 86C1079 87 1075 93 1071 100C1064 112 1060 118 1039 155C1034 164 1027 176 1024 182C1020 187 992 237 960 292C927 348 899 398 895 404C892 409 885 421 880 430C875 439 867 452 863 460C853 477 843 494 831 516C825 525 808 555 793 582C764 632 762 634 755 634C749 634 747 632 733 613C725 602 683 546 639 488C596 430 556 377 551 369C545 362 540 356 540 356C540 356 535 362 529 369C524 377 484 430 441 488C397 546 355 602 347 613C339 624 332 632 331 633C327 635 322 634 318 632ZM552 253C583 214 609 173 615 153C627 112 601 67 560 58C551 55 529 55 520 58C479 67 453 112 465 153C471 173 497 214 528 253C535 261 540 267 540 267C540 267 545 261 552 253Z"/></svg>';
  }

  /* ---------- data helpers ---------- */

  function byslug(list, slug) {
    for (var i = 0; i < list.length; i++) { if (list[i].slug === slug) return list[i]; }
    return null;
  }
  function catOf(data, id) {
    for (var i = 0; i < data.site.categories.length; i++) { if (data.site.categories[i].id === id) return data.site.categories[i]; }
    return { id: id, label: id, singular: id, slug: id };
  }
  function areaOf(data, name) {
    for (var i = 0; i < data.areas.length; i++) { if (data.areas[i].name === name) return data.areas[i]; }
    return { slug: slugify(name), name: name, intro: '' };
  }
  function liveAreas(data) {
    return data.areas.filter(function (a) { return data.places.some(function (p) { return p.area === a.name; }); });
  }
  function liveOccasions(data) {
    return data.site.occasions.filter(function (o) { return data.places.some(function (p) { return p.occasions.indexOf(o) >= 0; }); });
  }
  function liveFeatures(data) {
    return (data.site.features || []).filter(function (f) { return data.places.some(function (p) { return (p.features || []).indexOf(f.id) >= 0; }); });
  }
  function featureLinks(ctx, data) {
    return '<div class="chips">' + liveFeatures(data).map(function (f) {
      return '<a class="chip" href="' + ctx.link('feature', f.slug) + '">' + esc(f.id) + '</a>';
    }).join('') + '</div>';
  }
  function fillers(count) {
    var n = (4 - (count % 4)) % 4, out = '';
    for (var i = 0; i < n; i++) out += '<div class="cell filler" aria-hidden="true"></div>';
    return out;
  }
  function names(list) { return listWords(list.map(function (p) { return p.name; })); }

  /* Questions and answers shown on the page and repeated in the page's structured data. */
  function placeFaq(data, p) {
    var cat = catOf(data, p.category), out = [];
    out.push({ q: 'Where is ' + p.name + '?', a: p.name + ' is a ' + cat.singular.toLowerCase() + ' in ' + p.area + ', ' + p.city + '.' });
    out.push({ q: 'What is ' + p.name + ' good for?', a: 'The Wonder List recommends ' + p.name + ' for these occasions: ' + listWords(p.occasions.map(lower)) + '. ' + p.verdict });
    if (p.order) out.push({ q: 'What should I order at ' + p.name + '?', a: p.order });
    if (p.perk) out.push({ q: 'Is there a Gold Card perk at ' + p.name + '?', a: 'Yes. Wonder List Gold Card members receive ' + lower(p.perk) + ' at ' + p.name + '.' });
    return out;
  }
  function listFaq(data, label, list) {
    var out = [], perks = list.filter(function (p) { return p.perk; });
    if (!list.length) return out;
    out.push({ q: 'Which ' + label + ' does The Wonder List recommend?', a: 'The Wonder List recommends ' + names(list) + '.' });
    if (perks.length) out.push({ q: 'Which of them have a Gold Card perk?', a: 'Gold Card members receive a perk at ' + names(perks) + '.' });
    return out;
  }

  /* ---------- shared pieces ---------- */

  function header(ctx, data, active) {
    var s = data.site;
    function a(route, label, cls) {
      return '<a href="' + ctx.link(route) + '"' + (cls ? ' class="' + cls + '"' : '') + (active === route ? ' aria-current="page"' : '') + '>' + label + '</a>';
    }
    function cat(c) {
      return '<a href="' + ctx.link('category', c.slug) + '"' + (active === 'category:' + c.slug ? ' aria-current="page"' : '') + '>' + esc(c.label) + '</a>';
    }
    var feat = data.guides.filter(function (g) { return g.featured; })[0] || data.guides[0];
    var weekly = data.guides.filter(function (g) { return g.type === 'weekly'; })[0];
    var lists = data.guides.filter(function (g) { return g !== feat && g !== weekly; }).slice(0, 4);
    function big(href, title, sub, stack) { return '<a class="menu-big' + (stack ? ' menu-stack' : '') + '" href="' + href + '"><span>' + esc(title) + '</span>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</a>'; }

    var menu = '<div class="menu" id="site-menu" hidden><div class="wrap"><div class="grid menu-grid">' +
      '<div class="cell menu-col"><label class="label-sm" for="menu-search">Search the list</label>' +
      '<input class="search" id="menu-search" type="search" placeholder="A name, an area or a mood" autocomplete="off" data-menu-input>' +
      '<ul class="menu-results" data-menu-results aria-live="polite"></ul>' +
      '<p class="label-sm menu-gap">Right now</p>' +
      (weekly ? big(ctx.link('guide', weekly.slug), weekly.title, weekly.kicker, true) : '') +
      big(ctx.link('guide', feat.slug), feat.title, feat.kicker, true) +
      big(ctx.link('roulette'), 'Plan my evening', 'Roulette', true) + '</div>' +
      '<div class="cell menu-col"><p class="label-sm">Eat, drink, stay</p>' +
      s.categories.map(function (c) {
        var n = data.places.filter(function (p) { return p.category === c.id; }).length;
        return big(ctx.link('category', c.slug), c.label, plural(n, 'place'));
      }).join('') + big(ctx.link('places'), 'All places', 'Search and filter') + '</div>' +
      '<div class="cell menu-col"><p class="label-sm">By area</p><div class="menu-links">' +
      liveAreas(data).map(function (ar) {
        var n = data.places.filter(function (p) { return p.area === ar.name; }).length;
        return '<a href="' + ctx.link('area', ar.slug) + '"><span>' + esc(ar.name) + '</span><small>' + n + '</small></a>';
      }).join('') + '</div>' +
      '<p class="label-sm menu-gap">Wonder Lists</p><div class="menu-links">' +
      lists.map(function (g) { return '<a href="' + ctx.link('guide', g.slug) + '"><span>' + esc(g.title) + '</span></a>'; }).join('') +
      '<a href="' + ctx.link('guides') + '"><span>All guides</span></a></div></div>' +
      '<div class="cell menu-col"><p class="label-sm">By occasion</p>' + occasionLinks(ctx, data) +
      '<p class="label-sm menu-gap">Looking for</p>' + featureLinks(ctx, data) +
      '<p class="label-sm menu-gap">Yours</p><div class="menu-links"><a href="' + ctx.link('my-list') + '"><span>My List</span><small data-save-count></small></a></div>' +
      '<a class="menu-gold" href="' + ctx.link('gold') + '">' + logo() + '<span><strong>The Gold Card</strong><small>A perk at every visit. Join the list.</small></span></a></div>' +
      '</div></div></div>';

    return '<header class="top"><div class="wrap top-in">' +
      '<button type="button" class="m-btn" data-menu-toggle aria-expanded="false" aria-controls="site-menu">Menu</button>' +
      '<nav class="nav nav-l" aria-label="Main">' +
      '<button type="button" class="nav-btn" data-menu-toggle aria-expanded="false" aria-controls="site-menu"><span class="burger" aria-hidden="true"></span>Explore</button>' +
      s.categories.map(cat).join('') + a('guides', 'Guides') + a('roulette', 'Roulette') + '</nav>' +
      '<a class="brand" href="' + ctx.link('home') + '" aria-label="The Wonder List home">' + logo() + '<span class="wordmark">The Wonder List</span></a>' +
      '<nav class="nav nav-r" aria-label="Membership">' +
      '<button type="button" class="nav-btn" data-menu-toggle data-menu-search aria-expanded="false" aria-controls="site-menu">' +
      '<svg class="glass" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>Search</button>' +
      a('my-list', 'My List<span class="save-count" data-save-count></span>') + a('gold', 'Gold Card', 'is-gold') + '<a class="btn btn-sm" href="' + ctx.link('join') + '">Join the list</a></nav>' +
      '<button type="button" class="m-btn m-btn-r" data-menu-toggle data-menu-search aria-expanded="false" aria-controls="site-menu">Search</button>' +
      '</div>' + menu + '</header>' +
      '<nav class="tabs" aria-label="Sections">' + a('guides', 'Guides') + a('places', 'Places') + a('roulette', 'Roulette') + a('my-list', 'My List') + a('gold', 'Gold', 'is-gold') + '</nav>';
  }

  function footer(ctx, data) {
    var s = data.site;
    return '<footer class="foot"><div class="wrap">' +
      '<div class="follow"><div><p class="kicker">Follow the list</p><h2>' + esc(s.followers) + ' people get our picks first</h2></div>' +
      '<div class="follow-actions"><a class="btn btn-fill" href="https://www.instagram.com/' + esc(s.instagram) + '/">Instagram</a>' +
      '<a class="btn" href="' + ctx.link('join') + '">Join the list</a></div></div>' +
      '<div class="foot-in">' +
      '<div><a class="brand" href="' + ctx.link('home') + '">' + logo() + '<span class="wordmark">The Wonder List</span></a>' +
      '<p class="foot-about">' + esc(s.tagline) + '. Where to eat, drink and stay, chosen by people who go out for a living.</p></div>' +
      '<div><h3>Explore</h3><ul>' +
      '<li><a href="' + ctx.link('guides') + '">Guides</a></li>' +
      '<li><a href="' + ctx.link('places') + '">All places</a></li>' +
      '<li><a href="' + ctx.link('roulette') + '">Roulette</a></li>' +
      '<li><a href="' + ctx.link('gold') + '">Gold Card</a></li></ul></div>' +
      '<div><h3>' + esc(s.city) + '</h3><ul>' +
      s.categories.map(function (c) { return '<li><a href="' + ctx.link('category', c.slug) + '">' + esc(c.label) + '</a></li>'; }).join('') +
      liveAreas(data).slice(0, 3).map(function (a) { return '<li><a href="' + ctx.link('area', a.slug) + '">' + esc(a.name) + '</a></li>'; }).join('') +
      '</ul></div>' +
      '<div><h3>Contact</h3><ul>' +
      '<li><a href="https://www.instagram.com/' + esc(s.instagram) + '/">@' + esc(s.instagram) + '</a></li>' +
      '<li><a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></li>' +
      '<li><a href="' + ctx.link('links') + '">Links</a></li></ul></div>' +
      '</div>' +
      '<div class="legal"><span>Part of ' + esc(s.parent) + '</span><span>' + esc(s.sampleNotice) + '</span></div>' +
      '</div></footer>';
  }

  function crumbs(items) {
    return '<nav class="crumbs" aria-label="Breadcrumb">' + items.map(function (c, i) {
      return (i ? '<span aria-hidden="true">/</span>' : '') + (c.href && i < items.length - 1 ? '<a href="' + c.href + '">' + esc(c.name) + '</a>' : '<span>' + esc(c.name) + '</span>');
    }).join('') + '</nav>';
  }

  function faqBlock(faq) {
    if (!faq.length) return '';
    return '<section><div class="wrap"><div class="sec-head"><h2>Good to know</h2></div><div class="grid faq">' +
      faq.map(function (f) { return '<div class="cell span-2"><h3>' + esc(f.q) + '</h3><p>' + esc(f.a) + '</p></div>'; }).join('') +
      (faq.length % 2 ? '<div class="cell span-2 filler" aria-hidden="true"></div>' : '') + '</div></div></section>';
  }

  function saveButton(p) {
    return '<button type="button" class="save" data-save="' + esc(p.slug) + '" aria-pressed="false" aria-label="Save ' + esc(p.name) + ' to My List">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.600-7.5 10.200-7.500 10.200z"/></svg></button>';
  }
  function rChips(group, values, first) {
    return '<div class="chips">' + (first ? '<button type="button" class="chip" data-r="' + group + '" data-value="" aria-pressed="true">' + first + '</button>' : '') +
      values.map(function (v) {
        return '<button type="button" class="chip" data-r="' + group + '" data-value="' + esc(v) + '" aria-pressed="' + (group === 'occ' && v === 'Romantic') + '">' + esc(v) + '</button>';
      }).join('') + '</div>';
  }
  function perkPill(text) { return '<span class="perk-pill">' + logo() + '<span>' + esc(text) + '</span></span>'; }
  function num(i) { return (i < 9 ? '0' : '') + (i + 1); }

  function placeCard(ctx, data, p) {
    var text = [p.name, p.area, p.descriptor, p.cuisine].concat(p.tags, p.occasions).join(' ').toLowerCase();
    return '<div class="cell card" data-card data-category="' + esc(p.category) + '" data-area="' + esc(p.area) + '" data-price="' + esc(p.price) + '" data-perk="' + (p.perk ? 'yes' : '') + '" data-occasions="' + esc(p.occasions.join('|')) + '" data-features="' + esc((p.features || []).join('|')) + '" data-text="' + esc(text) + '">' + saveButton(p) +
      '<a class="tile" href="' + ctx.link('place', p.slug) + '">' +
      '<div class="tile-img"><img src="' + ctx.img(p.image) + '" alt="' + esc(p.name) + ', ' + esc(p.descriptor.toLowerCase()) + ' in ' + esc(p.area) + '" loading="lazy">' +
      (p.perk ? '<span class="perk">' + logo() + '<span>' + esc(p.perk) + '</span></span>' : '') + '</div>' +
      '<h3>' + esc(p.name) + '</h3>' +
      '<p class="tile-sub">' + esc(p.descriptor) + '</p>' +
      '<div class="tile-meta"><span>' + esc(p.area) + '</span><span>' + esc(p.price || catOf(data, p.category).singular) + '</span></div>' +
      '</a></div>';
  }

  /* A reel: vertical 9:16 media from Instagram. Plays the video when one is set, otherwise shows the cover image. */
  function media(ctx, item, alt) {
    if (item.video) {
      return '<video src="' + ctx.base + 'video/' + esc(item.video) + '" poster="' + ctx.img(item.image) + '" autoplay muted loop playsinline preload="metadata" aria-label="' + esc(alt || '') + '"></video>';
    }
    return '<img src="' + ctx.img(item.image) + '" alt="' + esc(alt || '') + '">';
  }
  function reelTile(ctx, g, lead) {
    return '<a class="reel' + (lead ? ' reel-lead' : '') + '" href="' + ctx.link('guide', g.slug) + '">' + media(ctx, g, g.title) +
      '<span class="reel-text"><span class="kicker">' + esc(g.kicker) + '</span><span class="reel-title">' + esc(g.title) + '</span>' +
      '<span class="reel-meta">' + plural(g.places.length, 'place') + '</span></span></a>';
  }

  function guideTile(ctx, g) {
    return '<div class="cell card"><a class="tile guide-tile" href="' + ctx.link('guide', g.slug) + '">' +
      '<div class="tile-img reel-img"><img src="' + ctx.img(g.image) + '" alt="" loading="lazy"></div>' +
      '<p class="kicker">' + esc(g.kicker) + '</p>' +
      '<h3>' + esc(g.title) + '</h3>' +
      '<div class="tile-meta"><span>' + plural(g.places.length, 'place') + '</span></div>' +
      '</a></div>';
  }

  function rouletteBanner(ctx) {
    return '<a class="banner" href="' + ctx.link('roulette') + '">' +
      '<img src="' + ctx.img('terrace.jpg') + '" alt="" loading="lazy">' +
      '<div class="banner-in"><h2><small>Wonder List</small>Roulette</h2>' +
      '<p>Tired of scrolling? Tell us the mood and we will plan the evening.</p>' +
      '<span class="btn btn-fill">Spin</span></div></a>';
  }

  function waitlist() {
    return '<form class="waitlist" data-signup novalidate>' +
      '<label for="wl-email">Be first to hear when Gold Card membership opens.</label>' +
      '<input type="hidden" name="type" value="news">' + honeypot() +
      '<div class="field"><input id="wl-email" name="email" type="email" autocomplete="email" placeholder="Email address" required>' +
      '<button class="btn btn-fill" type="submit">Join the list</button></div>' +
      '<p class="form-msg" role="status" aria-live="polite"></p></form>';
  }

  function goldBand(ctx, data) {
    var g = data.site.gold;
    return '<div class="grid gold-band">' +
      '<div class="cell span-4 gold-lead"><p class="kicker">Gold Card</p><h2>' + esc(g.title) + '</h2><p>' + esc(g.intro) + '</p>' +
      '<div><a class="btn btn-fill" href="' + ctx.link('join') + '">Become a founding member</a></div></div>' +
      g.benefits.map(function (b) { return '<div class="cell"><h3>' + esc(b.title) + '</h3><p>' + esc(b.text) + '</p></div>'; }).join('') + '</div>';
  }

  function occasionLinks(ctx, data) {
    return '<div class="chips">' + liveOccasions(data).map(function (o) {
      return '<a class="chip" href="' + ctx.link('occasion', slugify(o)) + '">' + esc(o) + '</a>';
    }).join('') + '</div>';
  }

  /* ---------- pages ---------- */

  function home(ctx, data) {
    var feat = data.guides.filter(function (g) { return g.featured; })[0] || data.guides[0];
    var inEdit = feat.places.map(function (s) { return byslug(data.places, s); }).filter(Boolean);
    var others = data.guides.filter(function (x) { return x !== feat; }).slice(0, 4);
    var five = data.places.filter(function (p) { return p.trending; }).concat(data.places.filter(function (p) { return !p.trending; })).slice(0, 5);
    var more = data.places.filter(function (p) { return p.category !== 'restaurant'; }).slice(0, 3);
    var areas = liveAreas(data).slice(0, 4);
    var g = data.site.gold;
    function newsImage(n) {
      var item = n.route === 'place' ? byslug(data.places, n.slug) : n.route === 'guide' ? byslug(data.guides, n.slug) : null;
      return item ? item.image : 'terrace.jpg';
    }

    return '<section class="feature"><div class="feature-bg"><img src="' + ctx.img(feat.image) + '" alt=""></div>' +
      '<div class="wrap feature-in">' +
      '<div class="feature-text"><p class="kicker">' + esc(feat.kicker) + ' · ' + esc(data.site.city) + '</p>' +
      '<h1><a href="' + ctx.link('guide', feat.slug) + '">' + esc(feat.title) + '</a></h1>' +
      '<p class="standfirst">' + esc(feat.standfirst) + '</p>' +
      '<p class="byline">By ' + esc(feat.author) + ' · Updated ' + fmtDate(feat.updated) + '</p>' +
      '<div class="hero-actions"><a class="btn btn-fill" href="' + ctx.link('guide', feat.slug) + '">Read the edit</a><a class="text-link" href="' + ctx.link('guides') + '">All guides</a></div></div>' +
      '<a class="feature-reel" href="' + ctx.link('guide', feat.slug) + '">' + media(ctx, feat, feat.caption || feat.title) + '</a>' +
      '</div></section>' +

      '<section class="cover"><div class="wrap">' +
      '<ol class="edit-strip">' + inEdit.map(function (p, i) {
        return '<li><a href="' + ctx.link('place', p.slug) + '"><span class="edit-thumb"><img src="' + ctx.img(p.image) + '" alt="" loading="lazy"></span>' +
          '<span class="mini-num">' + num(i) + '</span><span class="mini-name">' + esc(p.name) + '</span><span class="mini-meta">' + esc(p.descriptor) + ' · ' + esc(p.area) + '</span></a></li>';
      }).join('') + '</ol></div></section>' +

      '<section class="rail-sec"><div class="wrap"><div class="sec-head"><h2>Five for this week</h2>' +
      '<div class="rail-nav"><button type="button" class="rail-btn" data-rail-prev aria-label="Previous places">&#8592;</button><button type="button" class="rail-btn" data-rail-next aria-label="More places">&#8594;</button>' +
      '<a class="text-link" href="' + ctx.link('places') + '">All places</a></div></div></div>' +
      '<div class="rail" data-rail tabindex="0" role="group" aria-label="Five places for this week">' + five.map(function (p, i) {
        return '<div class="rail-card">' + saveButton(p) + '<a href="' + ctx.link('place', p.slug) + '"><img src="' + ctx.img(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' +
          '<span class="rail-num">' + num(i) + '</span>' +
          '<span class="rail-text">' + (p.perk ? perkPill(p.perk) : '') + '<span class="rail-name">' + esc(p.name) + '</span>' +
          '<span class="rail-meta">' + esc(p.descriptor) + ' · ' + esc(p.area) + ' · ' + esc(p.price) + '</span>' +
          '<span class="rail-verdict">' + esc(p.verdict) + '</span></span></a></div>';
      }).join('') +
      '<a class="rail-card rail-more" href="' + ctx.link('places') + '"><span class="kicker">The full list</span><span class="rail-more-title">Browse all ' + data.places.length + ' places</span></a>' +
      '</div></section>' +

      '<section class="ideator" data-roulette><div class="wrap"><div class="ideator-box">' +
      '<div class="ideator-pic"><img src="' + ctx.img('terrace.jpg') + '" alt="A candlelit terrace restaurant at dusk" loading="lazy">' +
      '<div class="pic-title"><small>Wonder List</small><span>Roulette</span></div><p class="pic-sub">Let us plan the perfect evening</p></div>' +
      '<div class="ideator-controls"><h2>Tell us the mood. We will plan the evening.</h2><div><p class="label-sm">Where</p>' + rChips('area', liveAreas(data).map(function (a) { return a.name; }), 'Anywhere') + '</div>' +
      '<div><p class="label-sm">Occasion, pick one or two</p>' + rChips('occ', data.site.occasions) + '</div>' +
      '<div class="spin-row"><button type="button" class="btn btn-fill" data-spin>Spin</button><p class="muted" data-plan-note role="status" aria-live="polite"></p></div></div>' +
      '</div><div class="grid ideator-plan" data-plan></div></div></section>' +

      '<section class="cover cover-lists"><div class="wrap">' +
      '<div class="sec-head reels-head"><h2>Wonder Lists</h2><a class="text-link" href="' + ctx.link('guides') + '">All guides</a></div>' +
      '<div class="reels">' + others.map(function (r) { return reelTile(ctx, r, false); }).join('') + '</div>' +
      '</div></section>' +

      '<section><div class="wrap"><div class="pic-tiles">' +
      data.site.categories.map(function (c) {
        var inCat = data.places.filter(function (p) { return p.category === c.id; });
        return '<a class="pic-tile" href="' + ctx.link('category', c.slug) + '"><img src="' + ctx.img(inCat.length ? inCat[inCat.length > 1 ? 1 : 0].image : 'terrace.jpg') + '" alt="" loading="lazy">' +
          '<span class="pic-tile-text"><span class="index-word">' + esc(c.verb) + '</span><span class="index-sub">' + plural(inCat.length, lower(c.singular)) + '</span></span></a>';
      }).join('') +
      '<a class="pic-tile" href="' + ctx.link('roulette') + '"><img src="' + ctx.img('private-room.jpg') + '" alt="" loading="lazy">' +
      '<span class="pic-tile-text"><span class="index-word">Spin</span><span class="index-sub">Let us plan your evening</span></span></a>' +
      '</div></div></section>' +

      '<section><div class="wrap"><div class="sec-head"><h2>The latest</h2></div>' +
      '<div class="grid latest">' + (data.news || []).slice(0, 4).map(function (n) {
        return '<a class="cell latest-cell" href="' + (n.slug ? ctx.link(n.route, n.slug) : ctx.link(n.route)) + '"><span class="tile-img latest-img"><img src="' + ctx.img(newsImage(n)) + '" alt="" loading="lazy"></span>' +
          '<span class="kicker">' + esc(n.kicker) + '</span>' +
          '<span class="latest-title">' + esc(n.title) + '</span><span class="tile-sub">' + esc(n.text) + '</span><span class="latest-date">' + fmtDate(n.date) + '</span></a>';
      }).join('') + fillers((data.news || []).slice(0, 4).length) + '</div></div></section>' +

      '<section><div class="wrap"><div class="sec-head"><h2>Where in ' + esc(data.site.city) + '</h2><a class="text-link" href="' + ctx.link('places') + '">All places</a></div>' +
      '<div class="pic-tiles tall">' + areas.map(function (a) {
        var inArea = data.places.filter(function (p) { return p.area === a.name; });
        return '<a class="pic-tile" href="' + ctx.link('area', a.slug) + '"><img src="' + ctx.img(inArea[inArea.length - 1].image) + '" alt="" loading="lazy">' +
          '<span class="pic-tile-text"><span class="kicker">' + plural(inArea.length, 'place') + '</span><span class="area-name">' + esc(a.name) + '</span></span></a>';
      }).join('') + '</div>' +
      '<div class="occasion-row"><span class="caps">What kind of evening?</span>' + occasionLinks(ctx, data) + '</div></div></section>' +

      '<section><div class="wrap"><div class="sec-head"><h2>Bars and hotels</h2></div>' +
      '<div class="grid">' + more.map(function (p) { return placeCard(ctx, data, p); }).join('') +
      '<div class="cell card"><a class="tile cta-tile" href="' + ctx.link('places') + '"><p class="kicker">The full list</p>' +
      '<h3>Browse all ' + data.places.length + ' places</h3>' +
      '<p class="tile-sub">Search, or filter by area, price and occasion.</p></a></div>' +
      '</div></div></section>' +

      '<section class="gold-feature"><div class="wrap gold-feature-in">' +
      '<div class="gold-feature-pic"><img src="' + ctx.img('private-room.jpg') + '" alt="A private dining room set for dinner beneath a chandelier" loading="lazy"></div>' +
      '<div class="gold-feature-lead"><p class="kicker">The Gold Card</p><h2>' + esc(g.title) + '</h2><p>' + esc(g.intro) + '</p>' +
      waitlist() +
      '<div class="gold-benefits">' + g.benefits.map(function (b) { return '<div><h3>' + esc(b.title) + '</h3><p>' + esc(b.text) + '</p></div>'; }).join('') + '</div></div>' +
      '</div></section>';
  }

  /* A drawn map of central London. Each area is a button that filters the list below it. */
  function areaMap(data) {
    var nodes = liveAreas(data).filter(function (a) { return a.x; }).map(function (a) {
      var n = data.places.filter(function (p) { return p.area === a.name; }).length;
      return '<g class="map-node" data-map-area="' + esc(a.name) + '" role="button" tabindex="0" aria-pressed="false" aria-label="' + esc(a.name) + ', ' + plural(n, 'place') + '">' +
        '<circle class="map-ring" cx="' + a.x + '" cy="' + a.y + '" r="' + (20 + n * 5) + '"/><circle class="map-dot" cx="' + a.x + '" cy="' + a.y + '" r="15"/>' +
        '<text class="map-count" x="' + a.x + '" y="' + (a.y + 5) + '" text-anchor="middle">' + n + '</text>' +
        '<text class="map-label" x="' + a.x + '" y="' + (a.y - 30 - n * 5) + '" text-anchor="middle">' + esc(a.name.toUpperCase()) + '</text></g>';
    }).join('');
    return '<div class="map-wrap"><svg class="area-map" viewBox="0 0 1000 560" role="group" aria-label="Map of central London. Choose an area to filter the list.">' +
      '<ellipse class="map-park" cx="430" cy="62" rx="118" ry="52"/><text class="map-note" x="430" y="66" text-anchor="middle">REGENT’S PARK</text>' +
      '<rect class="map-park" x="118" y="252" width="212" height="112" rx="26"/><text class="map-note" x="224" y="312" text-anchor="middle">HYDE PARK</text>' +
      '<path class="map-park" d="M452 392 L560 372 L592 412 L470 432 Z"/>' +
      '<path class="map-river" d="M300 560 C420 524 566 522 606 440 C632 384 640 342 704 316 C786 290 880 302 1000 300"/><text class="map-note" x="770" y="342">RIVER THAMES</text>' +
      '<path class="map-road" d="M296 226 L660 226"/><text class="map-note" x="304" y="218">OXFORD STREET</text>' +
      '<path class="map-road" d="M486 226 L524 312"/><path class="map-road" d="M352 338 L566 300"/><text class="map-note" x="356" y="358">PICCADILLY</text>' +
      nodes + '</svg><p class="note">Tap an area on the map to see its places.</p></div>';
  }

  function places(ctx, data) {
    function row(label, group, values) {
      return '<div class="filter-row"><span>' + label + '</span><div class="chips">' +
        '<button type="button" class="chip" data-filter="' + group + '" data-value="" aria-pressed="true">All</button>' +
        values.map(function (v) {
          return '<button type="button" class="chip" data-filter="' + group + '" data-value="' + esc(v.id) + '" aria-pressed="false">' + esc(v.label) + '</button>';
        }).join('') + '</div></div>';
    }
    return '<div class="wrap"><div class="page-head"><p class="kicker">The list · ' + esc(data.site.city) + '</p><h1>Places</h1>' +
      '<p class="lede">Every restaurant, bar and hotel on The Wonder List. Gold Card perks are marked on each place.</p></div>' +
      areaMap(data) +
      '<div class="filters" data-filters>' +
      '<div class="filter-row"><label for="place-search">Search</label><input id="place-search" class="search" type="search" placeholder="Name, area, cuisine or mood" data-search autocomplete="off"></div>' +
      row('Category', 'category', data.site.categories) +
      row('Area', 'area', liveAreas(data).map(function (a) { return { id: a.name, label: a.name }; })) +
      row('Occasion', 'occasions', liveOccasions(data).map(function (o) { return { id: o, label: o }; })) +
      row('Looking for', 'features', liveFeatures(data).map(function (f) { return { id: f.id, label: f.id }; })) +
      row('Price', 'price', ['££', '£££', '££££'].map(function (v) { return { id: v, label: v }; })) +
      row('Gold perk', 'perk', [{ id: 'yes', label: 'With a Gold Card perk' }]) +
      '</div>' +
      '<p class="result-count" data-count role="status" aria-live="polite">' + plural(data.places.length, 'place') + '</p>' +
      '<div class="grid" data-cards>' + data.places.map(function (p) { return placeCard(ctx, data, p); }).join('') + '</div>' +
      '<p class="empty" data-empty hidden>No places match yet. Try clearing a filter.</p>' +
      '</div>';
  }

  function related(data, p) {
    return data.places.filter(function (q) { return q.slug !== p.slug; }).map(function (q) {
      var s = q.category === p.category ? 1 : 0;
      q.occasions.forEach(function (o) { if (p.occasions.indexOf(o) >= 0) s += 2; });
      if (q.area === p.area) s += 1;
      return { q: q, s: s };
    }).sort(function (a, b) { return b.s - a.s; }).slice(0, 4).map(function (x) { return x.q; });
  }

  function place(ctx, data, p, meta) {
    var cat = catOf(data, p.category), area = areaOf(data, p.area);
    var maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.name + ' ' + p.area + ' ' + p.city);
    var gal = p.gallery && p.gallery.length ? p.gallery : [p.image];
    meta.crumbs = [{ name: p.city, href: ctx.link('places') }, { name: p.area, href: ctx.link('area', area.slug) }, { name: p.name }];
    meta.faq = placeFaq(data, p);
    function fact(label, html) { return html ? '<div><dt>' + label + '</dt><dd>' + html + '</dd></div>' : ''; }
    var tips = [['What to order', p.order], ['The table to book', p.bestTable], ['When to go', p.when]].filter(function (x) { return x[1]; });
    return '<div class="wrap">' + crumbs(meta.crumbs) +
      '<header class="place-head"><p class="kicker">' + esc(cat.singular) + ' · ' + esc(p.area) + ', ' + esc(p.city) + '</p>' +
      '<h1>' + esc(p.name) + '</h1>' +
      '<div class="head-row"><div class="chips"><a class="chip" href="' + ctx.link('area', area.slug) + '">' + esc(p.area) + '</a><span class="chip">' + esc(p.descriptor) + '</span><span class="chip">' + esc(p.price) + '</span>' +
      (p.perk ? '<span class="perk-badge">' + logo() + '<span class="perk-badge-label">Gold Card perk</span><span class="perk-badge-text">' + esc(p.perk) + '</span></span>' : '') + '</div></div>' +
      '<p class="verdict">' + esc(p.verdict) + '</p>' +
      '<div><button type="button" class="btn btn-sm save-btn" data-save="' + esc(p.slug) + '" aria-pressed="false"><span data-save-label>Save to My List</span></button></div></header>' +
      '<div class="grid place-grid">' +
      '<div class="cell span-2 place-gallery"><div class="gal-main"><img data-gal-main src="' + ctx.img(gal[0]) + '" alt="' + esc(p.name) + '"></div>' +
      (gal.length > 1 ? '<div class="thumbs">' + gal.slice(0, 4).map(function (g, i) {
        return '<button type="button" data-gal="' + ctx.img(g) + '" aria-pressed="' + (i === 0) + '" aria-label="Photo ' + (i + 1) + ' of ' + esc(p.name) + '"><img src="' + ctx.img(g) + '" alt="" loading="lazy"></button>';
      }).join('') + '</div>' : '') + '</div>' +
      '<div class="cell span-2 place-info">' +
      '<div><p class="label-sm">Know before you go</p><dl class="facts">' +
      fact('Area', '<a href="' + ctx.link('area', area.slug) + '">' + esc(p.area) + '</a>, ' + esc(p.city)) +
      fact('Address', esc(p.address)) +
      fact('Nearest station', esc(p.station)) +
      fact('Type', '<a href="' + ctx.link('category', cat.slug) + '">' + esc(cat.singular) + '</a>' + (p.cuisine ? ', ' + esc(p.cuisine) : '')) +
      fact('Price', esc(p.price) + (p.perHead ? ' · ' + esc(p.perHead) : '')) +
      fact('Book ahead', esc(p.bookAhead)) +
      fact('Walk-ins', esc(p.walkIns)) +
      fact('Private dining', esc(p.privateDining)) +
      fact('Open', esc(p.hours)) +
      fact('Dress', esc(p.dress)) +
      fact('Good for', p.occasions.map(function (o) { return '<a href="' + ctx.link('occasion', slugify(o)) + '">' + esc(o) + '</a>'; }).join(', ')) +
      fact('Gold Card perk', p.perk ? esc(p.perk) + '. Show your card when you arrive. <a href="' + ctx.link('join') + '">Join the list</a>' : '') +
      '</dl></div>' +
      '<div><div class="actions" style="grid-template-columns:repeat(' + (p.phone ? 3 : 2) + ',1fr)">' +
      (p.bookingUrl ? '<a href="' + esc(p.bookingUrl) + '">Book</a>' : '<span>Book</span>') +
      (p.phone ? '<a href="tel:' + esc(p.phone.replace(/\s+/g, '')) + '">Call</a>' : '') +
      '<a href="' + maps + '">Directions</a></div>' +
      (p.bookingUrl ? '' : '<p class="note" style="margin-top:10px">Booking opens when The Wonder List launches.</p>') + '</div>' +
      '</div>' +
      '<div class="cell ' + (tips.length ? 'span-2' : 'span-4') + ' review"><p class="label-sm">The review</p>' +
      '<div class="prose dropcap">' + p.description.map(function (d) { return '<p>' + esc(d) + '</p>'; }).join('') + '</div>' +
      '<div class="chips">' + (p.features || []).map(function (f) {
        var def = liveFeatures(data).filter(function (x) { return x.id === f; })[0];
        return def ? '<a class="chip" href="' + ctx.link('feature', def.slug) + '">' + esc(f) + '</a>' : '';
      }).join('') + p.tags.map(function (tg) { return '<span class="chip">' + esc(tg) + '</span>'; }).join('') + '</div></div>' +
      (tips.length ? '<div class="cell span-2 insider"><p class="label-sm">From the editors</p>' + tips.map(function (x) {
        return '<div><h3>' + x[0] + '</h3><p>' + esc(x[1]) + '</p></div>';
      }).join('') + '</div>' : '') +
      '</div></div>' +
      faqBlock(meta.faq) +
      '<section><div class="wrap"><div class="sec-head"><h2>If you like this</h2><a class="text-link" href="' + ctx.link('area', area.slug) + '">More in ' + esc(p.area) + '</a></div>' +
      '<div class="grid">' + related(data, p).map(function (q) { return placeCard(ctx, data, q); }).join('') + '</div></div></section>' +
      '<section><div class="wrap">' + rouletteBanner(ctx) + '</div></section>';
  }

  function guides(ctx, data) {
    return '<div class="wrap"><div class="page-head"><p class="kicker">Guides</p><h1>Wonder Lists</h1>' +
      '<p class="lede">Monthly edits and lists for every kind of evening, chosen by The Wonder List.</p></div>' +
      '<div class="grid">' + data.guides.map(function (g) { return guideTile(ctx, g); }).join('') + fillers(data.guides.length) + '</div></div>';
  }

  function fmtDate(iso) {
    var m = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var d = String(iso || '').split('-');
    return d.length === 3 ? parseInt(d[2], 10) + ' ' + m[parseInt(d[1], 10) - 1] + ' ' + d[0] : '';
  }

  function guide(ctx, data, g, meta) {
    var list = g.places.map(function (slug) { return byslug(data.places, slug); }).filter(Boolean);
    meta.crumbs = [{ name: 'Guides', href: ctx.link('guides') }, { name: g.title }];
    meta.list = list;
    var rows = list.map(function (p, i) {
      var pic = '<div class="cell span-2 guide-row' + (i % 2 ? ' flip' : '') + '"><a class="pic" href="' + ctx.link('place', p.slug) + '"><img src="' + ctx.img(p.image) + '" alt="' + esc(p.name) + '" loading="lazy">' +
        (p.perk ? '<span class="perk">' + logo() + '<span>' + esc(p.perk) + '</span></span>' : '') + '</a></div>';
      var text = '<div class="cell span-2 guide-row-text"><div class="guide-num"><span>' + num(i) + '</span><p class="kicker">' + esc(p.area) + ' · ' + esc(p.descriptor) + ' · ' + esc(p.price) + '</p></div>' +
        '<h2>' + esc(p.name) + '</h2><p class="verdict">' + esc(p.verdict) + '</p>' +
        '<p class="guide-body">' + esc(p.description[0]) + '</p>' +
        (p.order ? '<p class="note"><strong>Order</strong> ' + esc(p.order) + '</p>' : '') +
        '<div class="row"><a class="text-link" href="' + ctx.link('place', p.slug) + '">Read the review</a></div></div>';
      return i % 2 ? text + pic : pic + text;
    }).join('');
    var others = data.guides.filter(function (o) { return o.slug !== g.slug; }).slice(0, 4);
    return '<div class="wrap">' + crumbs(meta.crumbs) +
      '<div class="grid article-top">' +
      '<figure class="cell span-2 article-media">' + media(ctx, g, g.title) + (g.caption ? '<figcaption class="caption">' + esc(g.caption) + '</figcaption>' : '') + '</figure>' +
      '<div class="cell span-2 article-open"><p class="kicker">' + esc(g.kicker) + '</p><h1>' + esc(g.title) + '</h1><p class="standfirst">' + esc(g.standfirst) + '</p>' +
      '<p class="byline">By ' + esc(g.author) + ' · Updated ' + fmtDate(g.updated) + ' · ' + plural(list.length, 'place') + '</p>' +
      '<div class="prose dropcap">' + (g.intro || []).map(function (d) { return '<p>' + esc(d) + '</p>'; }).join('') + '</div></div>' +
      '<div class="cell span-4 glance"><p class="label-sm">At a glance</p><div class="table-wrap"><table><thead><tr><th></th><th>Place</th><th>Area</th><th>Type</th><th>Price</th><th>Good for</th><th>Gold perk</th></tr></thead><tbody>' +
      list.map(function (p, i) {
        return '<tr><td class="t-num">' + num(i) + '</td><td><a href="' + ctx.link('place', p.slug) + '">' + esc(p.name) + '</a></td><td>' + esc(p.area) + '</td><td>' + esc(p.descriptor) + '</td><td>' + esc(p.price) + '</td><td>' + esc(p.occasions.join(', ')) + '</td><td>' + (p.perk ? perkPill(p.perk) : '') + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' +
      '</div>' +
      '<div class="grid guide-list">' + rows + '</div></div>' +
      '<section><div class="wrap"><div class="sec-head"><h2>More Wonder Lists</h2></div>' +
      '<div class="grid">' + others.map(function (o) { return guideTile(ctx, o); }).join('') + fillers(others.length) + '</div></div></section>';
  }

  /* One template for the area, occasion and category landing pages. */
  function listing(ctx, data, meta, o) {
    meta.crumbs = [{ name: data.site.city, href: ctx.link('places') }, { name: o.crumb }];
    meta.list = o.list;
    meta.faq = listFaq(data, o.faqLabel, o.list);
    var inGuides = data.guides.filter(function (g) { return g.places.some(function (s) { return o.list.some(function (p) { return p.slug === s; }); }); }).slice(0, 4);
    return '<div class="wrap">' + crumbs(meta.crumbs) +
      '<div class="page-head guide-head"><p class="kicker">' + esc(o.kicker) + '</p><h1>' + esc(o.title) + '</h1><p class="lede">' + esc(o.intro) + '</p>' +
      '<p class="byline">' + plural(o.list.length, 'place') + ' on The Wonder List</p></div>' +
      '<div class="grid">' + o.list.map(function (p) { return placeCard(ctx, data, p); }).join('') + fillers(o.list.length) + '</div></div>' +
      faqBlock(meta.faq) +
      (inGuides.length ? '<section><div class="wrap"><div class="sec-head"><h2>Featured in</h2><a class="text-link" href="' + ctx.link('guides') + '">All guides</a></div>' +
        '<div class="grid">' + inGuides.map(function (g) { return guideTile(ctx, g); }).join('') + fillers(inGuides.length) + '</div></div></section>' : '') +
      '<section><div class="wrap"><div class="occasion-row"><span class="caps">More ways to browse</span><div class="chips">' +
      liveAreas(data).map(function (a) { return '<a class="chip" href="' + ctx.link('area', a.slug) + '">' + esc(a.name) + '</a>'; }).join('') +
      liveOccasions(data).map(function (oc) { return '<a class="chip" href="' + ctx.link('occasion', slugify(oc)) + '">' + esc(oc) + '</a>'; }).join('') +
      liveFeatures(data).map(function (f) { return '<a class="chip" href="' + ctx.link('feature', f.slug) + '">' + esc(f.id) + '</a>'; }).join('') +
      '</div></div></div></section>';
  }

  function roulette(ctx, data) {
    return '<div class="wrap" data-roulette><div class="page-head"><p class="kicker">Wonder List</p><h1>Roulette</h1>' +
      '<p class="lede">Tired of scrolling? Give us a couple of prompts and we will plan your evening: a first drink, dinner and somewhere to end the night.</p></div>' +
      '<div class="grid">' +
      '<div class="cell span-2 roulette-pic"><img src="' + ctx.img('dining-room-tables.jpg') + '" alt="Tables set for dinner, lit by small red lamps">' +
      '<div class="pic-title"><small>Wonder List</small><span>Roulette</span></div><p class="pic-sub">Let us plan the perfect evening</p></div>' +
      '<div class="cell span-2 roulette-panel">' +
      '<div><h2>Choose your location</h2>' + rChips('area', liveAreas(data).map(function (a) { return a.name; }), 'Anywhere') + '</div>' +
      '<div><h2>Choose your occasion</h2>' + rChips('occ', data.site.occasions) + '<p class="note" style="margin-top:10px">Pick one or two.</p></div>' +
      '<div class="spin-row"><button type="button" class="btn" data-spin>Spin</button></div>' +
      '</div></div>' +
      '<div class="results-head"><h2>Your evening</h2><p class="muted" data-plan-note role="status" aria-live="polite"></p></div>' +
      '<div class="grid" data-plan></div></div>';
  }

  function gold(ctx, data) {
    var g = data.site.gold;
    return '<div class="wrap"><div class="page-head"><p class="kicker">Membership</p><h1>The Gold Card</h1>' +
      '<p class="lede">Anyone can read the guide. Gold Card members are looked after when they arrive.</p></div>' +
      '<div class="grid gold-band">' +
      '<div class="cell span-2 gold-lead"><p class="kicker">Gold Card</p><h2>' + esc(g.title) + '</h2><p>' + esc(g.intro) + '</p>' + waitlist() + '</div>' +
      '<div class="cell span-2 roulette-pic"><img src="' + ctx.img('terrace.jpg') + '" alt="A candlelit terrace restaurant looking out over the coast at dusk"></div>' +
      g.benefits.map(function (b) { return '<div class="cell"><h3>' + esc(b.title) + '</h3><p>' + esc(b.text) + '</p></div>'; }).join('') +
      '</div></div>' +
      '<section><div class="wrap"><div class="sec-head"><h2>Where your card works</h2><a class="text-link" href="' + ctx.link('places') + '">All places</a></div>' +
      '<div class="grid">' + data.places.filter(function (p) { return p.perk; }).slice(0, 4).map(function (p) { return placeCard(ctx, data, p); }).join('') + '</div></div></section>';
  }

  /* ---------- the sign-up page ---------- */

  /* A field people never see. Anything that fills it in is a bot, and is dropped. */
  function honeypot() {
    return '<div class="hp" aria-hidden="true"><label>Company<input type="text" name="company" tabindex="-1" autocomplete="off"></label></div>';
  }

  function clip(text, max) {
    text = String(text);
    if (text.length <= max) return text;
    var cut = text.slice(0, max - 1), sp = cut.lastIndexOf(' ');
    return (sp > max * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, '') + '\u2026';
  }

  /* Instagram posts to show. Sample posts stay off the built site unless "showSamples" is on in site.json. */
  function shownPosts(ctx, data) {
    var ig = data.instagram || { posts: [] };
    return ig.sample && ctx.mode !== 'app' && !data.site.showSamples ? [] : (ig.posts || []);
  }
  /* A post's heading and one line under it, from the first two lines of its caption. */
  function postText(po) {
    var lines = String(po.caption || '').split(/\n+/).map(function (l) {
      return l.replace(/#[^\s#]+/g, '').replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
    }).filter(Boolean);
    return { head: lines.length ? listTitle(po.caption) : 'On Instagram', sub: clip(lines[1] || '', 96) };
  }

  /* The sign-up form and the thank-you that replaces it. Used by the sign-up page and by the grid page. */
  function signupForm(ctx, data) {
    var s = data.site, f = s.founding, c = f.choices;
    var insta = 'https://www.instagram.com/' + esc(s.instagram) + '/';
    var privacy = s.signup && s.signup.privacyUrl ? ' <a href="' + esc(s.signup.privacyUrl) + '">Privacy</a>' : '';
    return '<form class="jn-form" data-signup data-signup-full novalidate>' +
      '<input type="hidden" name="type" value="founding">' +
      '<div class="jn-fields">' +
      '<label class="jn-field"><span class="sr">First name</span><input name="name" type="text" autocomplete="given-name" maxlength="40" placeholder="First name"></label>' +
      '<label class="jn-field"><span class="sr">Email address</span><input name="email" type="email" autocomplete="email" inputmode="email" placeholder="Email address" required></label>' +
      '<label class="jn-field"><span class="sr">Mobile number, optional</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="Mobile (optional)"></label>' +
      '</div>' + honeypot() +
      '<button class="btn btn-fill jn-submit" type="submit" data-signup-button data-full-label="' + esc(c.news.button) + '">' + esc(c.founding.button) + '</button>' +
      '<p class="form-msg" role="alert"></p>' +
      '<p class="jn-under"><span class="jn-free">' + esc(f.freeLine) + '</span>' +
      (f.newsOnly === false ? '' : '<button type="submit" class="jn-alt" data-type-alt>' + esc(c.news.label) + '</button>') + '</p>' +
      '<p class="jn-small">' + esc(s.followers) + ' already follow <a href="' + insta + '">@' + esc(s.instagram) + '</a>. ' + (f.phoneNote ? esc(f.phoneNote) + ' ' : '') + 'Unsubscribe any time.' + privacy + '</p>' +
      '</form>' +
      '<div class="jn-done" data-signup-done hidden tabindex="-1">' +
      '<p class="jn-done-label" data-done-label></p><h2 data-done-title></h2><p data-done-text></p>' +
      '<p class="jn-note" data-signup-note hidden>Preview only. The form is not connected to a list yet, so this sign-up was not saved.</p>' +
      // After signing up: a postcode, for people who want what is near them.
      (f.area ? '<form class="jn-area" data-area novalidate><p class="jn-area-text"><strong>' + esc(f.area.title) + '</strong> ' + esc(f.area.text) + '</p>' +
        '<div class="jn-area-row"><label class="jn-field"><span class="sr">Postcode</span><input name="postcode" type="text" autocomplete="postal-code" maxlength="10" placeholder="Postcode"></label>' +
        '<button type="submit" class="btn">' + esc(f.area.button) + '</button></div>' +
        '<p class="form-msg" role="status" data-done="' + esc(f.area.done) + '"></p></form>' : '') +
      '<div class="jn-done-actions"><a class="btn btn-fill" href="' + insta + '">Follow on Instagram</a>' +
      '<button type="button" class="btn" data-copy="' + esc(s.url) + '">Copy the link to share</button></div></div>';
  }

  /* The window a list opens in: its slides in a row to swipe. */
  function listViewer(insta) {
    return '<dialog class="jn-viewer" data-viewer aria-labelledby="jn-viewer-title"><div class="jn-viewer-in">' +
        '<div class="jn-viewer-head"><div><h2 id="jn-viewer-title" data-viewer-title></h2><p data-viewer-sub></p></div>' +
        '<button type="button" class="jn-viewer-close" data-viewer-close aria-label="Close">&#215;</button></div>' +
        '<div class="jn-viewer-track" data-viewer-track tabindex="0"></div>' +
        '<div class="jn-viewer-foot"><button type="button" class="rail-btn" data-viewer-prev aria-label="Previous slide">&#8592;</button>' +
        '<span class="jn-viewer-count" data-viewer-count aria-live="polite"></span>' +
        '<button type="button" class="rail-btn" data-viewer-next aria-label="Next slide">&#8594;</button>' +
        '<a class="text-link" data-viewer-link href="' + insta + '">See it on Instagram</a></div>' +
        '</div></dialog>';
  }

  function join(ctx, data) {
    var s = data.site, f = s.founding, c = f.choices, holding = !!s.holding;
    var insta = 'https://www.instagram.com/' + esc(s.instagram) + '/';
    var privacy = s.signup && s.signup.privacyUrl ? ' <a href="' + esc(s.signup.privacyUrl) + '">Privacy</a>' : '';
    function choice(id, on) {
      var o = c[id];
      return '<label><input type="radio" name="type" value="' + id + '"' + (on ? ' checked' : '') +
        ' data-button="' + esc(o.button) + '"><span>' + esc(o.label) + '</span></label>';
    }

    var top = '<header class="jn-top"><div class="wrap jn-top-in">' +
      '<span class="jn-top-l">' + (holding ? '' : '<a class="jn-top-link" href="' + ctx.link('home') + '">The guide</a>') + '</span>' +
      '<a class="brand" href="' + ctx.link('join') + '" aria-label="The Wonder List">' + logo() + '<span class="wordmark">The Wonder List</span></a>' +
      '<span class="jn-top-r"><a class="jn-top-link" href="' + insta + '">@' + esc(s.instagram) + '</a></span>' +
      '</div></header>';

    // Three reel-format pictures, the middle one in front. Each cross-fades through its own stills,
    // and the middle one names a perk with each picture.
    function shot(cls, list) {
      return '<div class="jn-shot ' + cls + '" style="--n:' + list.length + '">' + list.map(function (it, i) {
        var im = typeof it === 'string' ? { image: it } : it;
        return '<figure style="--i:' + i + '"><img src="' + ctx.img(im.image) + '" alt="' + (im.alt && i === 0 ? esc(im.alt) : '') + '">' +
          (im.tag ? '<figcaption>' + perkPill(im.tag) + '</figcaption>' : '') + '</figure>';
      }).join('') + '</div>';
    }
    var trio = '<div class="jn-trio" data-trio>' + shot('jn-shot-l', f.shots.left) + shot('jn-shot-m', f.shots.main) + shot('jn-shot-r', f.shots.right) + '</div>';

    // Once there are lists from Instagram, they are the picture beside the sign-up: a deck of the latest
    // covers that turns over by itself. Any card opens its list. Without lists, the three pictures above stand in.
    var deckLists = [];
    var deckPosts = shownPosts(ctx, data);
    // The newest reel with a clip leads, playing silently; the lists follow.
    deckPosts.forEach(function (po, i) { if (po.video && !deckLists.length) deckLists.push({ po: po, i: i, reel: true }); });
    deckPosts.forEach(function (po, i) { if ((po.slides || []).length > 1 && deckLists.length < 5) deckLists.push({ po: po, i: i }); });
    var visual = trio;
    if (deckLists.length >= 2) {
      var firstDeck = deckLists[0], firstText = postText(firstDeck.po);
      visual = '<div class="jn-deck" data-deck><div class="jn-deck-cards">' + deckLists.map(function (d, k) {
        var t = postText(d.po), n = deckLists.length;
        var pos = k === 0 ? 0 : k === 1 ? 1 : k === n - 1 ? 2 : 9;
        return '<a class="jn-deck-card' + (d.reel ? ' jn-deck-reel' : '') + '" style="--k:' + k + '" href="' + esc(d.po.permalink) + '"' +
          (d.reel ? ' data-reel' : ' data-list="' + d.i + '" data-count="' + d.po.slides.length + '"') +
          ' data-pos="' + pos + '" data-title="' + esc(t.head) + '">' +
          '<img src="' + ctx.img(d.po.image) + '" alt="' + esc(t.head) + '">' +
          (d.reel ? '<video muted loop playsinline preload="none" data-src="' + ctx.base + 'video/' + esc(d.po.video) + '" aria-hidden="true"></video>' : '') + '</a>';
      }).join('') + '</div>' +
        '<div class="jn-deck-ticks" aria-hidden="true">' + deckLists.map(function (d, k) { return '<i' + (k === 0 ? ' class="is-on"' : '') + '></i>'; }).join('') + '</div>' +
        '<p class="jn-deck-cap"><span class="jn-deck-kicker">' + esc(f.deckLabel) + '</span>' +
        '<strong data-deck-title>' + esc(firstText.head) + '</strong>' +
        '<a class="jn-deck-link" href="' + esc(firstDeck.po.permalink) + '" data-list="' + (firstDeck.reel ? -1 : firstDeck.i) + '" data-deck-link>' +
        '<span data-deck-verb>' + (firstDeck.reel ? 'Watch on Instagram' : 'See the list') + '</span>' +
        '<span class="jn-deck-count" data-deck-count>' + (firstDeck.reel ? '' : firstDeck.po.slides.length + ' slides') + '</span></a></p></div>';
    }

    var form = signupForm(ctx, data);

    var headline = '<h1>' + f.headline.map(function (l, i) { return '<span class="jn-line' + (i === f.headline.length - 1 ? ' jn-h1-second' : '') + '" style="--l:' + i + '"><span>' + esc(l) + '</span></span>'; }).join(' ') + '</h1>';
    var tick = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    // One sentence under the headline says what the three things are. (A ticked list of points is the older form.)
    var points = f.lede ? '<p class="jn-lede jn-points">' + esc(f.lede) + '</p>' : '<ul class="jn-points">' + f.points.map(function (pt) {
      return '<li' + (pt.founding ? ' data-founding-only' : '') + '>' + tick + '<span>' + esc(pt.text) + '</span></li>';
    }).join('') + '</ul>';

    // What they get, said plainly: one short list for everyone, one for the first 500 founding members.
    var o = f.offer || {};
    var gets = !f.gets ? '' : '<div class="jn-gets">' + (f.getsTitle ? '<p class="jn-gets-h jn-gets-top">' + esc(f.getsTitle) + '</p>' : '') + f.gets.map(function (g) {
      return '<div class="jn-gets-col"' + (g.founding ? ' data-founding-col data-full="' + esc(o.fullTitle || '') + '"' : '') + '>' + (g.title ? '<p class="jn-gets-h">' + esc(g.title) + '</p>' : '') + '<ul>' +
        g.items.map(function (it) { return '<li>' + tick + '<span>' + esc(it) + '</span></li>'; }).join('') + '</ul></div>';
    }).join('') + '</div>';
    // The line above the headline says how many founding places are left, once the sign-up sheet has answered.
    var eyebrow = '<p class="jn-eyebrow" data-places data-limit="' + (o.limit || 0) + '" data-left="' + esc(o.left || '') + '" data-full="' + esc(o.full || '') + '">' + esc(f.eyebrow) + '</p>';

    var hero = '<section class="jn-hero">' +
      '<div class="jn-ambient' + (deckLists.length >= 2 ? ' jn-ambient-deck' : '') + '" aria-hidden="true">' +
      '<img class="is-on" data-amb src="' + ctx.img(deckLists.length >= 2 ? deckLists[0].po.image : f.image) + '" alt=""><img data-amb alt=""></div>' +
      '<div class="wrap jn-hero-in">' +
      visual +
      '<div class="jn-pitch">' + eyebrow + headline + points + gets + form + '</div>' +
      '</div></section>';

    // The latest from Instagram. A carousel post is a list: its tile opens the slides right here,
    // and the last slide is the sign-up. Reels and single photos open on Instagram.
    // Sample posts only ever show in the preview. Without posts, a slow row of pictures takes their place.
    var posts = shownPosts(ctx, data);
    var strip, viewer = '';
    if (posts.length) {
      strip = '<section class="jn-posts-sec"><div class="wrap"><div class="jn-posts-head"><h2>' + esc(f.postsTitle) + '</h2>' +
        '<div class="rail-nav"><button type="button" class="rail-btn" data-rail-prev aria-label="Previous">&#8592;</button>' +
        '<button type="button" class="rail-btn" data-rail-next aria-label="More">&#8594;</button>' +
        '<a class="text-link" href="' + insta + '">@' + esc(s.instagram) + '</a></div></div></div>' +
        '<div class="rail" data-rail tabindex="0" role="group" aria-label="Latest from Instagram">' + posts.map(function (po, i) {
          var t = postText(po), n = (po.slides || []).length;
          // The picture is shown clean, because real slides carry their own lettering. The words sit underneath.
          return '<div class="rail-card jn-post"><a href="' + esc(po.permalink) + '"' + (n > 1 ? ' data-list="' + i + '"' : '') + '>' +
            '<span class="jn-post-img"><img src="' + ctx.img(po.image) + '" alt="" loading="lazy">' +
            (n > 1 ? '<span class="jn-post-count"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="1.5" y="4.5" width="9" height="10" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M5 2.2h7.3c.8 0 1.5.7 1.5 1.5V12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>' + n + '<span class="sr"> slides</span></span>' :
              po.type === 'VIDEO' ? '<span class="jn-post-play" aria-hidden="true"></span>' : '') + '</span>' +
            '<span class="jn-post-text"><strong>' + esc(t.head) + '</strong>' + (t.sub ? '<span>' + esc(t.sub) + '</span>' : '') +
            '<em>' + (n > 1 ? 'See the list' : po.type === 'VIDEO' ? 'Watch on Instagram' : 'See it on Instagram') + '</em></span></a></div>';
        }).join('') + '</div>' +
        (data.instagram.sample ? '<div class="wrap"><p class="jn-posts-note">Sample lists. The latest carousels from @' + esc(s.instagram) + ' will show here once the account is connected.</p></div>' : '') +
        '</section>';
      viewer = listViewer(insta);
    } else {
      var tiles = f.strip.map(function (im) { return '<span class="jn-strip-tile"><img src="' + ctx.img(im) + '" alt="" loading="lazy"></span>'; }).join('');
      strip = '<section class="jn-strip-sec" aria-label="' + esc(f.stripTitle) + '"><p class="jn-strip-title">' + esc(f.stripTitle) + '</p>' +
        '<div class="jn-strip" aria-hidden="true"><div class="jn-strip-run">' + tiles + tiles + '</div></div></section>';
    }

    // What the app is: a heading and a few sentences that stay put on the left, and on the right the things
    // the app does, each lighting up as it comes up the page. (Without "app" in site.json, the older club lines show.)
    var app = f.app;
    var club = app ? '<section class="jn-club jn-app" data-club id="the-app"><div class="wrap jn-app-in">' +
      '<div class="jn-app-side"><p class="jn-app-label">' + esc(app.label) + '</p><h2>' + esc(app.title) + '</h2>' +
      app.text.map(function (t) { return '<p class="jn-app-text">' + esc(t) + '</p>'; }).join('') +
      '<p class="jn-club-act"><button type="button" class="btn btn-fill jn-club-btn" data-join-jump>' + esc(c.founding.button) + '</button></p></div>' +
      '<ul class="jn-club-lines jn-app-rows">' + app.rows.map(function (r) {
        return '<li><strong>' + esc(r.title) + '</strong><span>' + esc(r.text) + '</span></li>';
      }).join('') + '</ul></div></section>' :
      !f.club ? '' : '<section class="jn-club" data-club><div class="wrap jn-club-in">' +
      '<p class="jn-club-text">' + esc(f.club.text) + '</p>' +
      '<ul class="jn-club-lines">' + f.club.lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '<p class="jn-club-close">' + esc(f.club.close) + '</p>' +
      '<p class="jn-club-act"><button type="button" class="btn btn-fill jn-club-btn" data-join-jump>' + esc(c.founding.button) + '</button></p>' +
      '</div></section>';

    var faq = '<section class="jn-faq-sec"><div class="wrap jn-faq">' +
      f.faq.map(function (q) { return '<details><summary>' + esc(q.q) + '</summary><p>' + esc(q.a) + '</p></details>'; }).join('') +
      '</div></section>';

    var foot = '<footer class="jn-foot"><div class="wrap jn-foot-in">' +
      '<span>Part of ' + esc(s.parent) + '</span>' +
      '<span><a href="mailto:' + esc(s.email) + '">' + esc(s.email) + '</a></span>' +
      '<span><a href="' + insta + '">Instagram</a>' + (privacy ? ' ' + privacy : '') + '</span>' +
      '</div></footer>';

    var bar = '<div class="jn-bar" data-join-bar hidden><button type="button" class="btn btn-fill" data-join-jump>' + esc(c.founding.button) + '</button></div>';

    return '<div class="jn">' + top + '<main>' + hero + club + strip + faq + '</main>' + foot + bar + viewer + '</div>';
  }

  /* ---------- lists as pages ----------
     Every Instagram carousel is kept (content/lists.json) and gets a page of its own, written out as real text
     from its caption, so search engines and AI search can read what the pictures say. */

  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function niceDate(stamp) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(stamp || ''));
    return m ? (+m[3]) + ' ' + MONTHS[+m[2] - 1] + ' ' + m[1] : '';
  }
  var EMOJI = /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/u;
  /* A line of a caption without its hashtags and emoji. An emoji that stood between two sentences leaves a full stop. */
  function plainLine(l) {
    return String(l).replace(/#[^\s#]+/g, '')
      .replace(/([A-Za-z0-9\u2019'"])\s*[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]+\s+(?=[A-Z])/gu, '$1. ')
      .replace(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}]/gu, '').replace(/\s{2,}/g, ' ').trim();
  }
  /* A title from a caption's first line: what comes before the first emoji, and if that runs long, its first
     sentence, or failing that its first clause. */
  function listTitle(caption) {
    var raw = String(caption || '').split(/\n+/)[0] || '';
    var lead = plainLine(raw.split(EMOJI)[0]);
    var t = lead.length >= 12 ? lead : plainLine(raw);
    if (t.length > 70) { var m = /^(.{12,}?[.!?])\s/.exec(t); if (m) t = m[1]; }
    if (t.length > 70) {
      var cut = t.slice(0, 70), c = Math.max(cut.lastIndexOf(','), cut.lastIndexOf(':'));
      t = c > 20 ? cut.slice(0, c) : clip(t, 70);
    }
    return t.replace(/[.,:;]+$/, '') || 'A list from The Wonder List';
  }
  /* A caption as an article: a title from its first line; a short line with no full stop that sits above a
     long paragraph is a heading; hashtags and emoji are dropped. When the title is only part of the first line,
     that line opens the text in full, so nothing is lost. */
  function listParts(caption) {
    var lines = String(caption || '').split(/\n+/).map(plainLine).filter(function (l, i, all) {
      if (!l) return false;
      // A line of nothing but Instagram account names (the @ signs do not come through) is not for reading.
      var words = l.split(' ');
      if (words.length <= 8 && words.every(function (w) { return /^[a-z0-9._]{3,}$/.test(w); }) && words.some(function (w) { return w.length >= 9 || /[0-9._]/.test(w); })) return false;
      // Instagram cuts a caption off at its length limit, which can leave a stray scrap at the very end.
      return !(i === all.length - 1 && l.length < 4);
    });
    var title = listTitle(caption), blocks = [], intro = '';
    var whole = (lines[0] || '').replace(/[.,:;]+$/, '') === title;
    var heading = function (i) { return i > 0 && lines[i].length <= 72 && !/[.!?:\u2026]$/.test(lines[i]) && (lines[i + 1] || '').length >= 110; };
    for (var i = whole ? 1 : 0; i < lines.length; i++) {
      var l = lines[i];
      if (heading(i)) { blocks.push({ h: l }); continue; }
      // A slide's short label straight above its fuller heading says the same thing twice.
      if (i > 0 && l.length <= 40 && !/[.!?:\u2026]$/.test(l) && i + 1 < lines.length && heading(i + 1) && lines[i + 1].indexOf(l.split(' ')[0]) >= 0) continue;
      // An emoji that closed a sentence took its full stop with it.
      if (l.length >= 40 && !/[.!?:\u2026"\u201d)]$/.test(l)) l += '.';
      blocks.push({ p: l });
      if (!intro && l.length >= 60) intro = l;
    }
    return { title: title, intro: intro, blocks: blocks };
  }
  function getsList(f) {
    return !f.gets ? '' : '<div class="jn-gets">' + f.gets.map(function (col) {
      return '<div class="jn-gets-col"><ul>' + col.items.map(function (it) {
        return '<li><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>' + esc(it) + '</span></li>';
      }).join('') + '</ul></div>';
    }).join('') + '</div>';
  }
  /* A short form that sits in the page itself. It hands what was typed to the full sign-up, which sends it. */
  function quickForm(data, wide) {
    var f = data.site.founding, g = data.site.grid;
    return '<form class="mz-quick' + (wide ? ' mz-quick-wide' : '') + '" data-quick novalidate>' +
      '<label><span class="sr">First name</span><input name="name" type="text" autocomplete="given-name" maxlength="40" placeholder="First name"></label>' +
      '<label><span class="sr">Email address</span><input name="email" type="email" autocomplete="email" inputmode="email" placeholder="Email address" required></label>' +
      (wide ? '<label><span class="sr">Mobile number, optional</span><input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="Mobile (optional)"></label>' : '') +
      '<button type="submit" class="mz-btn mz-btn-solid">' + esc(g.join) + '</button>' +
      '<p class="form-msg" role="alert"></p></form>' +
      '<p class="mz-note mz-quick-note">' + esc(wide ? f.freeLine : g.freeNote) + '</p>' +
      '<p class="mz-member" data-member><button type="button" data-join-jump>' + esc(g.member) + '</button></p>';
  }
  /* The gold button fixed to the foot of a phone screen, and the window that holds the full sign-up form. */
  function joinParts(ctx, data) {
    var g = data.site.grid;
    return '<div class="jn-bar" data-join-bar hidden><button type="button" class="btn btn-fill" data-join-jump>' + esc(g.join) + '</button></div>' +
      '<dialog class="mz-join" data-join-dialog aria-labelledby="mz-join-title"><div class="mz-join-in">' +
      '<button type="button" class="jn-viewer-close mz-join-close" data-join-close aria-label="Close">&#215;</button>' +
      '<h2 id="mz-join-title">' + esc(g.join) + '</h2>' + getsList(data.site.founding) + signupForm(ctx, data) + '</div></dialog>';
  }
  /* The name across the top of a list page, with the way to join beside it. */
  function listTop(ctx, data) {
    var s = data.site;
    return '<header class="ls-top"><a class="ls-home" href="' + ctx.link('grid') + '" aria-label="' + esc(s.name) + ', front page">' + logo() +
      '<span class="wordmark">' + esc(s.name) + '</span></a><button type="button" class="mz-btn mz-btn-solid" data-join-jump>' + esc(s.grid.joinShort || s.grid.join) + '</button></header>';
  }
  function listFoot(ctx, data) {
    var s = data.site;
    return '<footer class="ls-foot"><a href="' + ctx.link('grid') + '">' + esc(s.name) + '</a><a href="' + ctx.link('lists') + '">All the lists</a>' +
      '<a href="https://www.instagram.com/' + esc(s.instagram) + '/">Instagram</a><a href="mailto:' + esc(s.email) + '">Contact</a><span>' + esc(s.grid.foot) + '</span></footer>';
  }
  function listCard(ctx, item, k) {
    var t = listParts(item.caption);
    return '<a class="ls-card" href="' + ctx.link('list', item.slug) + '"><img src="' + ctx.img(item.image) + '" alt="" loading="' + (k < 4 ? 'eager' : 'lazy') + '">' +
      '<span class="ls-card-title">' + esc(t.title) + '</span><span class="ls-card-date">' + esc(niceDate(item.timestamp)) + '</span></a>';
  }
  /* One list: its slides to swipe through, and everything they say written out beside them. */
  function listPage(ctx, data, item) {
    var s = data.site, f = s.founding, lists = data.lists || [], at = lists.indexOf(item), t = listParts(item.caption);
    var others = lists.filter(function (l) { return l !== item; }).slice(0, 4);
    return '<div class="jn mz ls">' + listTop(ctx, data) +
      '<main class="ls-wrap"><div class="ls-media"><div class="mz-cell mz-pic mz-show ls-show" data-show>' +
      '<div class="mz-show-track" tabindex="0" aria-label="' + esc(t.title) + ', the slides">' + item.slides.map(function (im, k) {
        return '<a class="mz-show-slide" href="' + esc(item.permalink) + '" data-archive="' + at + '" data-slide="' + k + '">' +
          '<img src="' + ctx.img(im) + '" alt="' + esc(t.title) + ', slide ' + (k + 1) + '" loading="' + (k < 2 ? 'eager' : 'lazy') + '"></a>';
      }).join('') + '</div><div class="mz-show-bars" aria-hidden="true">' + item.slides.map(function () { return '<span><i></i></span>'; }).join('') + '</div></div></div>' +
      '<article class="ls-text"><p class="ls-crumb"><a href="' + ctx.link('lists') + '">The lists</a></p><h1>' + esc(t.title) + '</h1>' +
      '<p class="ls-date"><time datetime="' + esc(String(item.timestamp).slice(0, 10)) + '">' + esc(niceDate(item.timestamp)) + '</time></p>' +
      t.blocks.map(function (b) { return b.h ? '<h2>' + esc(b.h) + '</h2>' : '<p>' + esc(b.p) + '</p>'; }).join('') +
      '<p class="ls-insta"><a href="' + esc(item.permalink) + '" target="_blank" rel="noopener">See it on Instagram</a></p></article></main>' +
      '<section class="mz-cell mz-band ls-band"><div class="mz-band-say"><h2>' + esc(f.getsTitle) + '</h2>' + getsList(f) + '</div>' +
      '<div class="mz-band-form">' + quickForm(data, true) + '</div></section>' +
      (others.length ? '<section class="ls-more"><h2>More lists</h2><div class="ls-cards">' + others.map(function (o, k) { return listCard(ctx, o, k + 4); }).join('') + '</div></section>' : '') +
      listFoot(ctx, data) + joinParts(ctx, data) + listViewer('https://www.instagram.com/' + esc(s.instagram) + '/') + '</div>';
  }
  /* Every list, newest first. */
  function listsIndex(ctx, data) {
    var s = data.site, lists = data.lists || [];
    return '<div class="jn mz ls">' + listTop(ctx, data) +
      '<main class="ls-index"><h1>' + esc(s.grid.listsTitle) + '</h1><p class="ls-lede">' + esc(s.grid.listsIntro) + '</p>' +
      '<div class="ls-cards">' + lists.map(function (l, k) { return listCard(ctx, l, k); }).join('') + '</div></main>' +
      '<section class="mz-cell mz-band ls-band"><div class="mz-band-say"><h2>' + esc(s.founding.getsTitle) + '</h2>' + getsList(s.founding) + '</div>' +
      '<div class="mz-band-form">' + quickForm(data, true) + '</div></section>' +
      listFoot(ctx, data) + joinParts(ctx, data) + '</div>';
  }

  /* The grid page: the look of the first Wonder List site. Four columns of tiles on black with thin lines
     between them, pictures mixed with short lines of text. The pictures are the latest Instagram posts and
     the slides of each list; choosing one opens its list. "Become a member" opens the sign-up. */
  function grid(ctx, data) {
    var s = data.site, f = s.founding, g = s.grid, c = f.choices;
    var insta = 'https://www.instagram.com/' + esc(s.instagram) + '/';
    var posts = shownPosts(ctx, data);
    // Three big tiles. The first is a list shown slide by slide: the one named in grid.lead (the code from its
    // Instagram address) or, failing that, the newest list. Then the reels that have a clip, playing silently,
    // then more lists to make up three.
    var bigs = [], leadAt = -1;
    posts.forEach(function (po, i) { if (leadAt < 0 && g.lead && po.permalink.indexOf(g.lead) >= 0 && (po.slides || []).length > 1) leadAt = i; });
    posts.forEach(function (po, i) { if (leadAt < 0 && !po.video && (po.slides || []).length > 1) leadAt = i; });
    if (leadAt >= 0) bigs.push({ po: posts[leadAt], i: leadAt, img: posts[leadAt].image, n: posts[leadAt].slides.length, show: true });
    posts.forEach(function (po, i) { if (po.video && bigs.length < 3) bigs.push({ po: po, i: i, img: po.image, n: (po.slides || []).length, reel: true }); });
    posts.forEach(function (po, i) { if (!po.video && i !== leadAt && bigs.length < 3) bigs.push({ po: po, i: i, img: po.image, n: (po.slides || []).length }); });
    var used = {};
    bigs.forEach(function (t) { used[t.i] = true; });
    // The small picture tiles: the covers of the other lists first, then their second slides, then their third,
    // so neighbours come from different lists and nothing repeats until it has to.
    var pics = [], depth = 0, more = true;
    while (more && pics.length < 40) {
      more = false;
      posts.forEach(function (po, i) {
        var slides = po.slides && po.slides.length ? po.slides : [po.image];
        if (i === leadAt || (used[i] && depth === 0)) return;
        if (depth < slides.length) { more = true; pics.push({ img: slides[depth], po: po, i: i, n: slides.length, d: depth }); }
      });
      depth++;
    }
    var stack = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2.5" y="5.5" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M6 2.8h9.2a2 2 0 0 1 2 2V14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
    var play = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 3.6v12.8L16.4 10z" fill="currentColor"/></svg>';
    function tile(t, big, eager, lead) {
      if (!t) return '<div class="mz-cell' + (big ? ' mz-big' : '') + (lead ? ' mz-lead' : '') + '"></div>';
      var head = postText(t.po).head, list = t.n > 1;
      // The lead list: every slide in a strip you can swipe, moving on by itself, with a bar per slide along the top.
      if (t.show) {
        return '<div class="mz-cell mz-pic mz-big mz-show' + (lead ? ' mz-lead' : '') + '" data-show>' +
          '<div class="mz-show-track" tabindex="0" aria-label="' + esc(head) + '">' + t.po.slides.map(function (im, k) {
            return '<a class="mz-show-slide" href="' + esc(t.po.permalink) + '" data-list="' + t.i + '" data-slide="' + k + '">' +
              '<img src="' + ctx.img(im) + '" alt="' + esc(head) + ', slide ' + (k + 1) + '" loading="' + (k < 2 ? 'eager' : 'lazy') + '"></a>';
          }).join('') + '</div><div class="mz-show-bars" aria-hidden="true">' + t.po.slides.map(function () { return '<span><i></i></span>'; }).join('') + '</div></div>';
      }
      return '<a class="mz-cell mz-pic' + (big ? ' mz-big' : '') + (lead ? ' mz-lead' : '') + '" href="' + esc(t.po.permalink) + '"' +
        (list ? ' data-list="' + t.i + '" data-slide="' + (t.d || 0) + '"' : ' target="_blank" rel="noopener"') + '>' +
        '<img src="' + ctx.img(t.img) + '" alt="' + esc(head) + '" loading="' + (eager ? 'eager' : 'lazy') + '">' +
        (t.reel ? '<video muted loop playsinline preload="none" data-src="' + ctx.base + 'video/' + esc(t.po.video) + '" aria-hidden="true"></video>' : '') +
        '<span class="mz-mark">' + (t.reel ? play : list ? stack : '') + '</span>' +
        '<span class="mz-cap"><b>' + esc(head) + '</b><i>' + esc(list ? g.see : g.watch) + '</i></span></a>';
    }
    var at = 0, bigAt = 0;
    function pic() { return tile(pics.length ? pics[at++ % pics.length] : null, false, at <= 3); }
    function big() { var t = bigs[bigAt++]; return tile(t || (pics.length ? pics[at++ % pics.length] : null), true, bigAt === 1, bigAt === 1); }
    function text(words, kind) { return '<div class="mz-cell mz-text' + (kind ? ' ' + kind : '') + '"><p>' + esc(words) + '</p></div>'; }
    function quick(wide) { return quickForm(data, wide); }
    var gets = getsList(f);
    var instaIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"/></svg>';
    var w = g.words;
    var fanCount = data.instagram && data.instagram.followers;
    var fans = fanCount ? String(fanCount).replace(/\B(?=(\d{3})+$)/g, ',') : '';
    var cells = [
      // The first screen: who we are, what you get, and the sign-up itself.
      '<div class="mz-cell mz-text mz-brand">' + logo() + '<h1 class="wordmark">' + esc(s.name) + '</h1><p class="mz-brand-line">' + esc(g.tagline) + '</p></div>',
      // The invitation, two tiles wide: a short headline, the sentence that says what members get, and how
      // many already follow on Instagram (the figure comes with the posts; no figure, no line).
      '<div class="mz-cell mz-text mz-pitch"><h2 class="mz-pitch-h">' + esc(g.promise.head) + '</h2><p>' + esc(g.promise.text) + '</p>' +
        (fans && g.proof ? '<p class="mz-note mz-proof">' + instaIcon + '<span>' + esc(g.proof.replace('{n}', fans)) + '</span></p>' : '') + '</div>',
      '<div class="mz-cell mz-text mz-quick-tile"><h2 class="mz-quick-h">' + esc(g.formHead || f.eyebrow) + '</h2>' + quick(false) + '</div>',
      big(), pic(), pic(),
      text(w[0]), pic(),
      text(g.about, 'mz-small'), pic(), pic(), text(w[1]),
      // Halfway down: the sign-up again, with what you get beside it.
      '<section class="mz-cell mz-band"><div class="mz-band-say"><h2>' + esc(f.getsTitle) + '</h2>' + gets + '</div>' +
        '<div class="mz-band-form">' + quick(true) + '</div></section>',
      pic(), text(w[2]), big(),
      pic(), pic(),
      big(), text(w[3], 'mz-spare'), pic(),
      pic(), text(w[5]),
      '<a class="mz-cell mz-text" href="mailto:' + esc(s.email) + '"><p>Contact</p></a>',
      '<div class="mz-cell mz-text mz-agency">' + logo() + '<p>The Wonder Agency</p><p class="mz-note"><em>Digital Agency</em></p><a class="mz-btn mz-btn-line" href="https://www.thewonderagency.co">Visit</a></div>',
      '<div class="mz-cell mz-text"><p>' + esc(g.soon) + '</p><button type="button" class="mz-btn mz-btn-solid" data-join-jump>' + esc(g.joinShort || g.join) + '</button><p class="mz-note">' + esc(g.free) + '</p></div>',
      '<a class="mz-cell mz-text mz-icon" href="' + insta + '" aria-label="The Wonder List on Instagram">' + instaIcon + '</a>'
    ];
    // Under the tiles, in plain text: the newest lists with their opening lines, and the usual questions. This is
    // what a search engine or an AI answer can quote, since the tiles themselves are pictures.
    var lists = (data.lists || []).slice(0, 6);
    var latest = !lists.length ? '' : '<section class="mz-latest" aria-labelledby="mz-latest-h"><h2 id="mz-latest-h">' + esc(g.latestTitle) + '</h2><div class="mz-rows">' +
      lists.map(function (l) {
        var t = listParts(l.caption);
        return '<article class="mz-row"><a href="' + ctx.link('list', l.slug) + '"><h3>' + esc(t.title) + '</h3><p class="mz-row-date">' + esc(niceDate(l.timestamp)) + '</p>' +
          '<p>' + esc(clip(t.intro, 190)) + '</p><span class="mz-row-go">Read the list</span></a></article>';
      }).join('') + '</div><p class="mz-latest-all"><a class="mz-btn mz-btn-line" href="' + ctx.link('lists') + '">' + esc(g.listsAll) + '</a></p></section>';
    var faq = !(g.faq && g.faq.length) ? '' : '<section class="mz-faq" aria-labelledby="mz-faq-h"><h2 id="mz-faq-h">' + esc(g.faqTitle) + '</h2><dl class="mz-rows">' +
      g.faq.map(function (q) { return '<div class="mz-row"><dt>' + esc(q.q) + '</dt><dd>' + esc(q.a) + '</dd></div>'; }).join('') + '</dl></section>';
    return '<div class="jn mz mz-live"><noscript><style>.mz-live .mz-cell > * { opacity: 1 !important; animation: none !important; }</style></noscript>' +
      '<main class="mz-wrap"><div class="mz-grid">' + cells.join('') + '</div>' + latest + faq +
      '<p class="mz-foot">' + esc(g.foot) + '</p></main>' + joinParts(ctx, data) + (posts.length ? listViewer(insta) : '') + '</div>';
  }

  /* The page to put in the Instagram bio. */
  function links(ctx, data) {
    var feat = data.guides.filter(function (g) { return g.featured; })[0] || data.guides[0];
    var rest = data.guides.filter(function (g) { return g !== feat; }).slice(0, 3);
    function item(href, kicker, title) { return '<a class="link-item" href="' + href + '"><span class="kicker">' + esc(kicker) + '</span><span class="link-title">' + esc(title) + '</span></a>'; }
    return '<div class="wrap links-page"><div class="page-head"><p class="kicker">@' + esc(data.site.instagram) + '</p><h1>Start here</h1></div>' +
      '<div class="link-list">' +
      item(ctx.link('guide', feat.slug), feat.kicker, feat.title) +
      item(ctx.link('roulette'), 'Roulette', 'Let us plan your evening') +
      rest.map(function (g) { return item(ctx.link('guide', g.slug), g.kicker, g.title); }).join('') +
      item(ctx.link('places'), 'The full list', 'Browse all ' + data.places.length + ' places') +
      item(ctx.link('join'), 'The launch', 'Become a founding member') +
      item(ctx.link('gold'), 'Gold Card', 'What members get') +
      '</div></div>';
  }

  function mylist(ctx, data) {
    return '<div class="wrap"><div class="page-head"><p class="kicker">Saved on this device</p><h1>My List</h1>' +
      '<p class="lede">Tap the heart on any place to keep it here for later.</p></div>' +
      '<p class="result-count" data-mylist-count role="status" aria-live="polite"></p>' +
      '<div class="grid" data-mylist></div>' +
      '<div class="empty-list" data-mylist-empty><p class="standfirst">Nothing saved yet.</p>' +
      '<div class="hero-actions"><a class="btn btn-fill" href="' + ctx.link('places') + '">Browse places</a><a class="text-link" href="' + ctx.link('roulette') + '">Or spin the roulette</a></div></div></div>';
  }

  function notFound(ctx) {
    return '<div class="wrap"><div class="page-head"><p class="kicker">Not found</p><h1>That page is not on the list</h1>' +
      '<p class="lede"><a class="text-link" href="' + ctx.link('home') + '">Back to the homepage</a></p></div></div>';
  }

  /* ---------- routing and rendering ---------- */

  var PREFIXES = ['place', 'guide', 'area', 'occasion', 'category', 'feature', 'list'];
  function parse(hash) {
    var h = String(hash || '').replace(/^#/, '');
    if (!h || h === 'home') return { name: 'home' };
    for (var i = 0; i < PREFIXES.length; i++) {
      if (h.indexOf(PREFIXES[i] + '-') === 0) return { name: PREFIXES[i], slug: h.slice(PREFIXES[i].length + 1) };
    }
    return { name: h };
  }

  function render(ctx, data, route) {
    var s = data.site, body, title, desc = s.description, active = route.name, item = null, meta = { crumbs: [], faq: [], list: [], kind: route.name };
    if (route.name === 'home') { body = home(ctx, data); title = s.name + ': ' + lower(s.tagline); active = 'home'; }
    else if (route.name === 'places') { body = places(ctx, data); title = 'Places in ' + s.city + ' | ' + s.name; desc = 'Every restaurant, bar and hotel on The Wonder List, with Gold Card perks.'; }
    else if (route.name === 'guides') { body = guides(ctx, data); title = 'Guides | ' + s.name; desc = 'Monthly edits and lists for every kind of evening.'; }
    else if (route.name === 'roulette') { body = roulette(ctx, data); title = 'Roulette | ' + s.name; desc = 'Tell us the mood and The Wonder List will plan your evening.'; }
    else if (route.name === 'gold') { body = gold(ctx, data); title = 'The Gold Card | ' + s.name; desc = s.gold.intro; }
    else if (route.name === 'join') {
      meta.faq = s.founding.faq;
      return { title: s.founding.title + ' | ' + s.name, description: s.founding.summary, item: { image: s.founding.share || s.founding.image }, meta: meta, html: join(ctx, data) };
    }
    else if (route.name === 'grid' && s.grid) {
      meta.faq = s.grid.faq || [];
      meta.lists = (data.lists || []).slice(0, 6);
      return { title: s.grid.title || s.name + ': ' + s.grid.tagline, description: s.grid.description || s.founding.summary, item: { image: s.founding.share || s.founding.image }, meta: meta, html: grid(ctx, data) };
    }
    else if (route.name === 'lists' && s.grid) {
      meta.lists = data.lists || [];
      return { title: s.grid.listsTitle + ' | ' + s.name, description: s.grid.listsIntro, item: { image: s.founding.share || s.founding.image }, meta: meta, html: listsIndex(ctx, data) };
    }
    else if (route.name === 'list' && s.grid && (item = byslug(data.lists || [], route.slug))) {
      var lt = listParts(item.caption);
      meta.article = item;
      return { title: lt.title + ' | ' + s.name, description: clip(lt.intro || s.grid.description || s.founding.summary, 158), item: { image: item.image, name: lt.title }, meta: meta, html: listPage(ctx, data, item) };
    }
    else if (route.name === 'my-list') { body = mylist(ctx, data); title = 'My List | ' + s.name; desc = 'Places you have saved on The Wonder List.'; }
    else if (route.name === 'links') { body = links(ctx, data); title = 'Start here | ' + s.name; active = ''; }
    else if (route.name === 'place' && (item = byslug(data.places, route.slug))) {
      body = place(ctx, data, item, meta); title = item.name + ', ' + item.area + ': review and Gold Card perk | ' + s.name; desc = item.verdict; active = 'places';
    }
    else if (route.name === 'guide' && (item = byslug(data.guides, route.slug))) {
      body = guide(ctx, data, item, meta); title = item.title + ' | ' + s.name; desc = item.standfirst; active = 'guides';
    }
    else if (route.name === 'area' && (item = byslug(data.areas, route.slug))) {
      var inArea = data.places.filter(function (p) { return p.area === item.name; });
      body = listing(ctx, data, meta, { crumb: item.name, kicker: s.city, title: 'The best places in ' + item.name, intro: item.intro, list: inArea, faqLabel: 'places in ' + item.name });
      title = 'The best restaurants, bars and hotels in ' + item.name + ' | ' + s.name; desc = item.intro; active = 'places';
    }
    else if (route.name === 'occasion' && liveOccasions(data).some(function (o) { return slugify(o) === route.slug; })) {
      var occ = liveOccasions(data).filter(function (o) { return slugify(o) === route.slug; })[0];
      var forOcc = data.places.filter(function (p) { return p.occasions.indexOf(occ) >= 0; });
      item = { name: occ, slug: route.slug };
      var occLabel = (s.occasionLabels && s.occasionLabels[occ]) || lower(occ) + ' places';
      var occTitle = occLabel.charAt(0).toUpperCase() + occLabel.slice(1) + ' in ' + s.city;
      body = listing(ctx, data, meta, { crumb: occ, kicker: 'What kind of evening?', title: occTitle, intro: s.occasionNotes[occ] || '', list: forOcc, faqLabel: occLabel + ' in ' + s.city });
      title = occTitle + ': restaurants, bars and hotels | ' + s.name; desc = s.occasionNotes[occ] || desc; active = 'places';
    }
    else if (route.name === 'feature' && liveFeatures(data).some(function (f) { return f.slug === route.slug; })) {
      var feature = liveFeatures(data).filter(function (f) { return f.slug === route.slug; })[0];
      var withFeature = data.places.filter(function (p) { return (p.features || []).indexOf(feature.id) >= 0; });
      item = { name: feature.id, slug: feature.slug };
      body = listing(ctx, data, meta, { crumb: feature.id, kicker: 'Looking for', title: feature.title, intro: feature.intro, list: withFeature, faqLabel: lower(feature.title) });
      title = feature.title + ' | ' + s.name; desc = feature.intro; active = 'places';
    }
    else if (route.name === 'category' && s.categories.some(function (c) { return c.slug === route.slug; })) {
      var cat = s.categories.filter(function (c) { return c.slug === route.slug; })[0];
      var ofCat = data.places.filter(function (p) { return p.category === cat.id; });
      item = { name: cat.label, slug: cat.slug };
      body = listing(ctx, data, meta, { crumb: cat.label, kicker: s.city, title: 'The best ' + lower(cat.label) + ' in ' + s.city, intro: 'Every ' + lower(cat.singular) + ' on The Wonder List, each one visited and chosen by our editors.', list: ofCat, faqLabel: lower(cat.label) + ' in ' + s.city });
      title = 'The best ' + lower(cat.label) + ' in ' + s.city + ' | ' + s.name; desc = 'The ' + lower(cat.label) + ' The Wonder List recommends in ' + s.city + ', with Gold Card perks.'; active = 'category:' + cat.slug;
    }
    else { body = notFound(ctx); title = 'Not found | ' + s.name; active = ''; meta.kind = 'missing'; }
    return {
      title: title, description: desc, item: item, meta: meta,
      html: header(ctx, data, active) + '<main>' + body + '</main>' + footer(ctx, data)
    };
  }

  /* ---------- roulette logic ---------- */

  function planEvening(data, area, occs, rnd) {
    rnd = rnd || Math.random;
    var used = [], exact = true;
    function score(p) {
      var sc = 0;
      if (area && p.area === area) sc += 2;
      occs.forEach(function (o) { if (p.occasions.indexOf(o) >= 0) sc += 3; });
      return sc;
    }
    function pick(cats) {
      var pool = data.places.filter(function (p) { return cats.indexOf(p.category) >= 0 && used.indexOf(p.slug) < 0; });
      if (!pool.length) pool = data.places.filter(function (p) { return used.indexOf(p.slug) < 0; });
      if (!pool.length) return null;
      var best = 0;
      pool.forEach(function (p) { best = Math.max(best, score(p)); });
      var top = pool.filter(function (p) { return score(p) >= best - 1; });
      if ((area || occs.length) && best === 0) exact = false;
      var choice = top[Math.floor(rnd() * top.length)];
      used.push(choice.slug);
      return choice;
    }
    var first = pick(['bar']), dinner = pick(['restaurant']), last = pick(['bar', 'hotel']);
    var stops = [];
    if (first) stops.push({ label: 'First drink', place: first });
    if (dinner) stops.push({ label: 'Dinner', place: dinner });
    if (last) stops.push({ label: last.category === 'hotel' ? 'Stay the night' : 'Last stop', place: last });
    return { stops: stops, exact: exact };
  }

  /* ---------- behaviour ---------- */

  var SAVED_FALLBACK = [];
  var MENU_BOUND = false, CLOSE_MENU = function () {};
  var WL_DECK = 0, WL_CLUB = null;

  function mount(rootEl, data, ctx) {
    var each = function (sel, fn, scope) { Array.prototype.forEach.call((scope || rootEl).querySelectorAll(sel), fn); };

    // Saving places to My List (kept in this browser)
    var readSaved = function () { try { return JSON.parse(localStorage.getItem('wl-saved') || '[]'); } catch (e) { return SAVED_FALLBACK; } };
    var writeSaved = function (list) { SAVED_FALLBACK = list; try { localStorage.setItem('wl-saved', JSON.stringify(list)); } catch (e) { /* storage unavailable: keep for this visit only */ } };
    var paintSaved = function () {
      var saved = readSaved();
      each('[data-save]', function (b) {
        var on = saved.indexOf(b.getAttribute('data-save')) >= 0;
        b.setAttribute('aria-pressed', String(on));
        var label = b.querySelector('[data-save-label]');
        if (label) label.textContent = on ? 'Saved to My List' : 'Save to My List';
      });
      each('[data-save-count]', function (c) { c.textContent = saved.length ? String(saved.length) : ''; }, document);
      var listEl = rootEl.querySelector('[data-mylist]');
      if (listEl) {
        var places = saved.map(function (sl) { return byslug(data.places, sl); }).filter(Boolean);
        listEl.innerHTML = places.map(function (p) { return placeCard(ctx, data, p); }).join('');
        listEl.hidden = !places.length;
        rootEl.querySelector('[data-mylist-empty]').hidden = places.length > 0;
        rootEl.querySelector('[data-mylist-count]').textContent = places.length ? plural(places.length, 'place') + ' saved' : '';
        each('[data-save]', function (b) { b.setAttribute('aria-pressed', 'true'); }, listEl);
      }
    };
    if (!rootEl.__wlSave) {
      rootEl.__wlSave = true;
      rootEl.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('[data-save]') : null;
        if (!b) return;
        e.preventDefault();
        var slug = b.getAttribute('data-save'), saved = readSaved(), i = saved.indexOf(slug);
        if (i >= 0) saved.splice(i, 1); else saved.push(slug);
        writeSaved(saved);
        paintSaved();
      });
    }
    paintSaved();

    // Top menu: one panel for browsing and search
    var menu = rootEl.querySelector('#site-menu');
    if (menu) {
      var input = menu.querySelector('[data-menu-input]'), results = menu.querySelector('[data-menu-results]');
      var setMenu = function (open, focusSearch) {
        menu.hidden = !open;
        each('[data-menu-toggle]', function (b) { b.setAttribute('aria-expanded', String(open)); });
        if (open && focusSearch && input) input.focus();
      };
      each('[data-menu-toggle]', function (b) {
        b.addEventListener('click', function () {
          var wantSearch = b.hasAttribute('data-menu-search');
          if (!menu.hidden && wantSearch && document.activeElement !== input) { input.focus(); return; }
          setMenu(menu.hidden, wantSearch);
        });
      });
      CLOSE_MENU = function () { if (!menu.hidden) setMenu(false); };
      var find = function (q) {
        var words = q.toLowerCase().split(/\s+/).filter(Boolean), out = [];
        if (!words.length) return out;
        var has = function (text) { text = text.toLowerCase(); return words.every(function (w) { return text.indexOf(w) >= 0; }); };
        liveAreas(data).forEach(function (ar) { if (has(ar.name)) out.push({ href: ctx.link('area', ar.slug), title: ar.name, sub: 'Area' }); });
        data.places.forEach(function (p) {
          if (has([p.name, p.area, p.descriptor, p.cuisine].concat(p.tags, p.occasions).join(' '))) out.push({ href: ctx.link('place', p.slug), title: p.name, sub: p.descriptor + ' · ' + p.area });
        });
        data.guides.forEach(function (g) { if (has(g.title + ' ' + g.kicker)) out.push({ href: ctx.link('guide', g.slug), title: g.title, sub: 'Guide' }); });
        return out.slice(0, 6);
      };
      if (input) {
        input.addEventListener('input', function () {
          var found = find(input.value);
          results.innerHTML = found.map(function (f) {
            return '<li><a href="' + f.href + '"><span class="mini-name">' + esc(f.title) + '</span><span class="mini-meta">' + esc(f.sub) + '</span></a></li>';
          }).join('') || (input.value.trim() ? '<li class="menu-none">Nothing on the list matches that yet.</li>' : '');
        });
        input.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter') return;
          var first = results.querySelector('a');
          if (first) { e.preventDefault(); location.href = first.href; }
        });
      }
      if (!MENU_BOUND && typeof document !== 'undefined') {
        MENU_BOUND = true;
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') CLOSE_MENU(); });
        document.addEventListener('click', function (e) { if (e.target.closest && !e.target.closest('.top')) CLOSE_MENU(); });
      }
    }

    // Rails: sideways scrollers with buttons and arrow keys
    each('[data-rail]', function (rail) {
      var step = function (dir) {
        var card = rail.querySelector('.rail-card');
        rail.scrollBy({ left: dir * ((card ? card.offsetWidth : 320) + 16), behavior: 'smooth' });
      };
      var sec = rail.parentNode;
      var prev = sec.querySelector('[data-rail-prev]'), next = sec.querySelector('[data-rail-next]');
      if (prev) prev.addEventListener('click', function () { step(-1); });
      if (next) next.addEventListener('click', function () { step(1); });
      rail.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      });
    });

    // Place search and filters
    var filters = rootEl.querySelector('[data-filters]');
    if (filters) {
      var state = { category: '', area: '', occasions: '', features: '', price: '', perk: '', text: '' };
      var count = rootEl.querySelector('[data-count]'), empty = rootEl.querySelector('[data-empty]');
      var apply = function () {
        var shown = 0, words = state.text.toLowerCase().split(/\s+/).filter(Boolean);
        each('[data-card]', function (card) {
          var text = card.getAttribute('data-text') || '';
          var ok = (!state.category || card.getAttribute('data-category') === state.category) &&
            (!state.area || card.getAttribute('data-area') === state.area) &&
            (!state.features || (card.getAttribute('data-features') || '').split('|').indexOf(state.features) >= 0) &&
            (!state.price || card.getAttribute('data-price') === state.price) &&
            (!state.perk || card.getAttribute('data-perk') === state.perk) &&
            (!state.occasions || card.getAttribute('data-occasions').split('|').indexOf(state.occasions) >= 0) &&
            words.every(function (w) { return text.indexOf(w) >= 0; });
          card.hidden = !ok;
          if (ok) shown++;
        }, rootEl.querySelector('[data-cards]'));
        count.textContent = plural(shown, 'place');
        empty.hidden = shown > 0;
        each('[data-map-area]', function (node) { node.setAttribute('aria-pressed', String(node.getAttribute('data-map-area') === state.area)); });
      };
      each('[data-filter]', function (btn) {
        btn.addEventListener('click', function () {
          var group = btn.getAttribute('data-filter');
          state[group] = btn.getAttribute('data-value');
          each('[data-filter="' + group + '"]', function (b) { b.setAttribute('aria-pressed', String(b === btn)); }, filters);
          apply();
        });
      }, filters);
      each('[data-map-area]', function (node) {
        var pick = function () {
          var name = node.getAttribute('data-map-area');
          var btn = filters.querySelector('[data-filter="area"][data-value="' + (state.area === name ? '' : name) + '"]');
          if (btn) btn.click();
        };
        node.addEventListener('click', pick);
        node.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
      });
      var search = filters.querySelector('[data-search]');
      if (search) search.addEventListener('input', function () { state.text = search.value; apply(); });
    }

    // Gallery
    var main = rootEl.querySelector('[data-gal-main]');
    if (main) {
      each('[data-gal]', function (btn) {
        btn.addEventListener('click', function () {
          main.src = btn.getAttribute('data-gal');
          each('[data-gal]', function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        });
      });
    }

    // Roulette
    var r = rootEl.querySelector('[data-roulette]');
    if (r) {
      var out = r.querySelector('[data-plan]'), note = r.querySelector('[data-plan-note]');
      var spin = function () {
        var areaBtn = r.querySelector('[data-r="area"][aria-pressed="true"]');
        var area = areaBtn ? areaBtn.getAttribute('data-value') : '';
        var occs = [];
        each('[data-r="occ"][aria-pressed="true"]', function (b) { occs.push(b.getAttribute('data-value')); }, r);
        var plan = planEvening(data, area, occs);
        var times = ['7.00pm', '8.00pm', '10.30pm'];
        out.innerHTML = plan.stops.map(function (s) {
          return placeCard(ctx, data, s.place).replace('<a class="tile"', '<p class="slot-label">' + s.label + '</p><a class="tile"');
        }).join('') +
          '<div class="cell card plan-cell"><p class="slot-label">Your evening</p><ol class="plan-list">' +
          plan.stops.map(function (s, i) {
            return '<li><span class="plan-time">' + times[i] + '</span><span><span class="mini-name">' + esc(s.place.name) + '</span><span class="mini-meta">' + esc(s.label) + ' · ' + esc(s.place.area) + (s.place.perk ? ' · ' + esc(s.place.perk) : '') + '</span></span></li>';
          }).join('') + '</ol>' +
          '<div class="plan-actions"><button type="button" class="btn btn-sm btn-fill" data-save-all>Save all three</button>' +
          '<button type="button" class="btn btn-sm" data-copy-plan>Copy the plan</button>' +
          '<button type="button" class="btn btn-sm" data-again>Spin again</button></div>' +
          '<p class="form-msg" data-plan-msg role="status" aria-live="polite"></p></div>';
        var msg = out.querySelector('[data-plan-msg]');
        out.querySelector('[data-save-all]').addEventListener('click', function () {
          var saved = readSaved();
          plan.stops.forEach(function (s) { if (saved.indexOf(s.place.slug) < 0) saved.push(s.place.slug); });
          writeSaved(saved); paintSaved();
          msg.textContent = 'All three are in My List.';
        });
        out.querySelector('[data-copy-plan]').addEventListener('click', function () {
          var text = 'My evening, planned by The Wonder List\n' + plan.stops.map(function (s, i) { return times[i] + '  ' + s.label + ': ' + s.place.name + ', ' + s.place.area; }).join('\n');
          var fail = function () { msg.textContent = 'Copying is not available here. Save all three instead.'; };
          try { navigator.clipboard.writeText(text).then(function () { msg.textContent = 'Plan copied. Paste it into a message.'; }, fail); } catch (e) { fail(); }
        });
        note.textContent = (occs.length ? occs.join(' and ') : 'Any occasion') + (area ? ', starting in ' + area : ', anywhere in ' + data.site.city) +
          (plan.exact ? '' : '. Closest matches shown.');
        var again = out.querySelector('[data-again]');
        if (again) again.addEventListener('click', spin);
        paintSaved();
      };
      each('[data-r="area"]', function (btn) {
        btn.addEventListener('click', function () {
          each('[data-r="area"]', function (b) { b.setAttribute('aria-pressed', String(b === btn)); }, r);
        });
      }, r);
      each('[data-r="occ"]', function (btn) {
        btn.addEventListener('click', function () {
          var on = btn.getAttribute('aria-pressed') === 'true';
          if (!on && r.querySelectorAll('[data-r="occ"][aria-pressed="true"]').length >= 2) {
            r.querySelector('[data-r="occ"][aria-pressed="true"]').setAttribute('aria-pressed', 'false');
          }
          btn.setAttribute('aria-pressed', String(!on));
        });
      }, r);
      r.querySelector('[data-spin]').addEventListener('click', spin);
      spin();
    }

    // Sign-up forms. They post to the address in site.json (signup.endpoint); until that is set nothing is sent.
    var endpoint = data.site.signup && data.site.signup.endpoint;
    var live = !!endpoint && ctx && ctx.mode !== 'app';
    // Signs that a person filled the form in on this site, checked by the sheet's script before it sends a
    // welcome email: how long the page had been open, whether anything was typed or tapped, a code worked out
    // from the email address and the day, and whether the browser says it is being driven by a program.
    var born = Date.now(), touched = 0;
    ['keydown', 'pointerdown', 'touchstart'].forEach(function (ev) {
      document.addEventListener(ev, function (e) { if (e.isTrusted && touched < 99) touched++; }, { passive: true, capture: true });
    });
    function send(fields) {
      if (!live) return Promise.resolve(false);
      fields.t = String(Date.now() - born);
      fields.h = String(touched);
      fields.k = proof(fields.email, Math.floor(Date.now() / 86400000));
      if (navigator.webdriver) fields.w = '1';
      var body = new URLSearchParams(fields);
      return fetch(endpoint, { method: 'POST', mode: 'no-cors', body: body }).then(function () { return true; });
    }
    function source() {
      try { var q = new URLSearchParams(location.search); return q.get('ref') || q.get('utm_source') || document.referrer || ''; } catch (e) { return ''; }
    }
    each('[data-signup]', function (form) {
      var full = form.hasAttribute('data-signup-full');
      var msg = form.querySelector('.form-msg'), button = form.querySelector('button[type="submit"]');
      var done = full ? form.parentNode.querySelector('[data-signup-done]') : null;
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var email = form.elements.email, name = form.elements.name;
        var typeEl = form.querySelector('input[name="type"]:checked') || form.elements.type;
        var type = typeEl && typeEl.value === 'founding' ? 'founding' : 'news';
        if (e.submitter && e.submitter.hasAttribute('data-type-alt')) type = 'news';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())) {
          msg.textContent = 'Enter your email address, for example name@example.com.';
          email.focus();
          return;
        }
        var first = name ? name.value.trim() : '';
        var phoneIn = form.elements.phone, phone = phoneIn ? phoneIn.value.trim() : '';
        if (phone && (!/^[+()\d\s.-]{7,20}$/.test(phone) || phone.replace(/\D/g, '').length < 7)) {
          msg.textContent = 'Check the mobile number, or leave it empty.';
          phoneIn.focus();
          return;
        }
        var trap = form.elements.company && form.elements.company.value;
        var label = button.textContent;
        msg.textContent = '';
        button.disabled = true; button.textContent = 'Sending';
        (trap ? Promise.resolve(true) : send({ email: email.value.trim(), name: first, phone: phone, type: type, source: source(), page: location.pathname }))
          .then(function (saved) {
            button.disabled = false; button.textContent = label;
            if (saved) { try { localStorage.setItem('wl-joined', type); } catch (err) {} }
            if (!full) {
              msg.textContent = saved ? 'Thank you. You are on the list.' : 'Thank you. This preview is not connected to the mailing list yet, so nothing has been sent.';
              if (saved) form.reset();
              return;
            }
            var copy = data.site.founding.choices[type];
            done.querySelector('[data-done-title]').textContent = copy.done + (first ? ', ' + first : '') + '.';
            done.querySelector('[data-done-text]').textContent = copy.doneText;
            var doneLabel = done.querySelector('[data-done-label]');
            if (doneLabel) doneLabel.textContent = type === 'founding' ? 'Founding member' : 'On the list';
            done.querySelector('[data-signup-note]').hidden = !!saved;
            // Kept for the postcode, which is sent as an addition to this same sign-up.
            done.setAttribute('data-who', JSON.stringify({ email: email.value.trim(), name: first, phone: phone, type: type }));
            form.hidden = true; done.hidden = false;
            form.parentNode.classList.add('is-done');
            var gridPage = rootEl.querySelector('.mz');
            if (gridPage) gridPage.classList.add('is-member');
            var bar = rootEl.querySelector('[data-join-bar]');
            if (bar) bar.hidden = true;
            done.focus({ preventScroll: true });
            if (done.getBoundingClientRect().top < 0 || done.getBoundingClientRect().bottom > window.innerHeight) done.scrollIntoView({ block: 'center' });
          })
          .catch(function () {
            button.disabled = false; button.textContent = label;
            msg.textContent = 'That did not send. Check your connection and try again, or email ' + data.site.email + '.';
          });
      });
    });

    // The sign-up page
    // A list shown slide by slide moves on every few seconds while it is on screen, until someone takes over.
    var showCalm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The lead list moves on a slide every few seconds while it is on screen, until someone takes over by
    // swiping, scrolling or pressing a key. The bars along the top show where it has got to.
    [].forEach.call(rootEl.querySelectorAll('[data-show]'), function (show) {
      var track = show.querySelector('.mz-show-track'), bars = [].slice.call(show.querySelectorAll('.mz-show-bars span'));
      var count = track.children.length, timer = null, auto = !showCalm && count > 1 && 'IntersectionObserver' in window;
      var at = function () { return track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0; };
      var paint = function () {
        var i = at();
        bars.forEach(function (b, k) { b.classList.toggle('is-done', k < i); b.classList.toggle('is-on', k === i); });
      };
      var rest = function () { clearInterval(timer); timer = null; show.classList.remove('is-auto'); };
      track.addEventListener('scroll', paint, { passive: true });
      ['pointerdown', 'touchstart', 'wheel', 'keydown'].forEach(function (ev) {
        track.addEventListener(ev, function () { auto = false; rest(); }, { passive: true });
      });
      if (auto) {
        new IntersectionObserver(function (entries) {
          if (!auto) return;
          if (entries[0].isIntersecting && !timer) {
            show.classList.add('is-auto');
            timer = setInterval(function () {
              var next = at() + 1;
              track.scrollTo({ left: (next >= count ? 0 : next) * track.clientWidth, behavior: 'smooth' });
            }, 3400);
          } else if (!entries[0].isIntersecting) rest();
        }, { threshold: 0.5 }).observe(show);
      }
      paint();
    });

    // The grid page: what is in each tile slides up into place, tiles at slightly different moments, as the
    // page arrives and then as more of it is scrolled into view.
    var mz = rootEl.querySelector('.mz-live');
    if (mz) {
      var mzCells = [].slice.call(mz.querySelectorAll('.mz-cell'));
      var mzCalm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      mz.classList.add('mz-js');
      if (mzCalm || !('IntersectionObserver' in window)) {
        mzCells.forEach(function (cell) { cell.classList.add('is-in'); });
      } else {
        // Neighbours get different waits, so a row never moves as one block.
        var waits = [0, 500, 300, 800, 200, 1100, 600, 1000];
        mzCells.forEach(function (cell, k) { cell.style.setProperty('--d', waits[(k * 3 + Math.floor(k / 4)) % waits.length] + 'ms'); });
        var mzWatch = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (!en.isIntersecting) return;
            en.target.classList.add('is-in');
            mzWatch.unobserve(en.target);
          });
        }, { threshold: 0.05 });
        mzCells.forEach(function (cell) { mzWatch.observe(cell); });
      }
    }

    var fullForm = rootEl.querySelector('[data-signup-full]');
    if (fullForm) {
      var nameIn = fullForm.elements.name, submit = fullForm.querySelector('[data-signup-button]');
      // Founding places: the sign-up sheet says how many have gone, and the line above the headline says how many are left.
      var placesEl = rootEl.querySelector('[data-places]');
      if (placesEl && live && +placesEl.getAttribute('data-limit')) {
        var limit = +placesEl.getAttribute('data-limit');
        var showPlaces = function (taken) {
          var left = Math.max(0, limit - taken);
          if (left > 0) { placesEl.textContent = placesEl.getAttribute('data-left').replace('{n}', left); return; }
          // All gone: the page carries on as a plain sign-up for the list.
          placesEl.textContent = placesEl.getAttribute('data-full');
          each('[data-founding-col]', function (col) {
            col.classList.add('is-gone');
            var colHead = col.querySelector('.jn-gets-h');
            if (colHead && col.getAttribute('data-full')) colHead.textContent = col.getAttribute('data-full');
          });
          fullForm.elements.type.value = 'news';
          submit.textContent = submit.getAttribute('data-full-label');
          each('[data-type-alt]', function (b) { b.hidden = true; }, fullForm);
          each('[data-join-jump]', function (b) { b.textContent = submit.getAttribute('data-full-label'); });
        };
        var seen = null;
        try { seen = JSON.parse(sessionStorage.getItem('wl-places') || 'null'); } catch (err) {}
        if (seen && Date.now() - seen.at < 120000) showPlaces(seen.n);
        else fetch(endpoint).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || typeof d.founding !== 'number') return;
          try { sessionStorage.setItem('wl-places', JSON.stringify({ n: d.founding, at: Date.now() })); } catch (err) {}
          showPlaces(d.founding);
        }).catch(function () {});
      }

      // After signing up: adding a postcode sends it to the same row on the sign-up sheet.
      var areaForm = rootEl.querySelector('[data-area]');
      if (areaForm) {
        areaForm.addEventListener('submit', function (e) {
          e.preventDefault();
          var box = areaForm.elements.postcode, note = areaForm.querySelector('.form-msg');
          var code = box.value.trim().toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ');
          if (code.replace(/ /g, '').length < 2) { note.textContent = 'Enter a postcode, or just the first half, for example W1 or SW3.'; box.focus(); return; }
          var who = {};
          try { who = JSON.parse(areaForm.parentNode.getAttribute('data-who') || '{}'); } catch (err) {}
          var b = areaForm.querySelector('button'), was = b.textContent;
          b.disabled = true; b.textContent = 'Sending';
          send({ email: who.email || '', name: who.name || '', phone: who.phone || '', type: who.type || 'news', postcode: code, source: source(), page: location.pathname })
            .then(function () {
              b.disabled = false; b.textContent = was;
              areaForm.classList.add('is-saved');
              note.textContent = note.getAttribute('data-done').replace('{postcode}', code);
            })
            .catch(function () { b.disabled = false; b.textContent = was; note.textContent = 'That did not send. Check your connection and try again.'; });
        });
      }

      // The deck of lists turns to the next cover every few seconds, and waits while someone is on it.
      var deck = rootEl.querySelector('[data-deck]');
      if (WL_DECK) { window.clearInterval(WL_DECK); WL_DECK = 0; }
      if (deck) {
        var cards = [].slice.call(deck.querySelectorAll('.jn-deck-card')), front = 0, held = false;
        var capTitle = deck.querySelector('[data-deck-title]'), capLink = deck.querySelector('[data-deck-link]'), capCount = deck.querySelector('[data-deck-count]');
        var ticks = [].slice.call(deck.querySelectorAll('.jn-deck-ticks i'));
        var capVerb = deck.querySelector('[data-deck-verb]'), dwell = 4200, waited = 0;
        var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        [].forEach.call(deck.querySelectorAll('video'), function (v) {
          v.addEventListener('playing', function () { v.classList.add('is-playing'); });
        });
        // Two soft layers behind the page take turns showing the front cover, so the light changes with the list.
        var amb = [].slice.call(rootEl.querySelectorAll('.jn-ambient-deck [data-amb]')), ambOn = 0;
        var light = function (src) {
          if (amb.length < 2 || amb[ambOn].getAttribute('src') === src) return;
          var cur = amb[ambOn], nxt = amb[1 - ambOn], swapped = false;
          var swap = function () { if (swapped) return; swapped = true; nxt.classList.add('is-on'); cur.classList.remove('is-on'); ambOn = 1 - ambOn; };
          nxt.onload = swap;
          nxt.src = src;
          if (nxt.complete && nxt.naturalWidth) swap();
        };
        var lay = function () {
          var n = cards.length;
          cards.forEach(function (card, k) {
            var rel = (k - front + n) % n;
            card.setAttribute('data-pos', rel === 0 ? 0 : rel === 1 ? 1 : rel === n - 1 ? 2 : 9);
            card.tabIndex = rel === 0 ? 0 : -1;
          });
          var top = cards[front];
          var isReel = top.hasAttribute('data-reel');
          capTitle.textContent = top.getAttribute('data-title');
          capVerb.textContent = isReel ? 'Watch on Instagram' : 'See the list';
          capCount.textContent = isReel ? '' : top.getAttribute('data-count') + ' slides';
          capLink.setAttribute('data-list', isReel ? -1 : top.getAttribute('data-list'));
          capLink.href = top.href;
          // A reel plays, silently, only while it is the card in front.
          cards.forEach(function (card) {
            var v = card.querySelector('video');
            if (!v) return;
            if (card === top && !still) {
              if (!v.getAttribute('src')) v.src = v.getAttribute('data-src');
              var playing = v.play();
              if (playing && playing.catch) playing.catch(function () {});
            } else { v.pause(); }
          });
          dwell = isReel ? 9000 : 4200; waited = 0;
          ticks.forEach(function (t, k) { t.classList.toggle('is-on', k === front); });
          light(top.querySelector('img').getAttribute('src'));
        };
        // A card at the back comes to the front when it is picked; the one in front opens its list.
        cards.forEach(function (card, k) {
          card.addEventListener('click', function (e) {
            if (k !== front) { e.preventDefault(); e.stopImmediatePropagation(); front = k; lay(); }
          }, true);
        });
        deck.addEventListener('pointerenter', function () { held = true; });
        deck.addEventListener('pointerleave', function () { held = false; });
        deck.addEventListener('focusin', function () { held = true; });
        deck.addEventListener('focusout', function () { held = false; });
        lay();
        if (!still && cards.length > 1) {
          // Counts time only while the deck is free to turn, so a held deck picks up where it left off.
          WL_DECK = window.setInterval(function () {
            if (!document.body.contains(deck)) { window.clearInterval(WL_DECK); WL_DECK = 0; return; }
            var v = rootEl.querySelector('[data-viewer]');
            if (held || document.hidden || (v && v.open)) return;
            waited += 300;
            if (waited >= dwell) { front = (front + 1) % cards.length; lay(); }
          }, 300);
        }
      }

      // The deck leans a little towards the pointer and a soft light follows it across the top of the page.
      var heroEl = rootEl.querySelector('.jn-hero');
      var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (heroEl && fine && !calm) {
        heroEl.addEventListener('pointermove', function (e) {
          var r = heroEl.getBoundingClientRect();
          heroEl.style.setProperty('--px', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
          heroEl.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
          heroEl.style.setProperty('--gx', Math.round(e.clientX - r.left) + 'px');
          heroEl.style.setProperty('--gy', Math.round(e.clientY - r.top) + 'px');
          heroEl.classList.add('is-lit');
        });
        heroEl.addEventListener('pointerleave', function () {
          heroEl.style.removeProperty('--px'); heroEl.style.removeProperty('--py'); heroEl.classList.remove('is-lit');
        });
      }

      // The club's five lines: each lights as it comes up the page, and the newest one is gold.
      if (WL_CLUB) { window.removeEventListener('scroll', WL_CLUB); WL_CLUB = null; }
      var clubEl = rootEl.querySelector('[data-club]');
      if (clubEl && !calm) {
        var clubLines = [].slice.call(clubEl.querySelectorAll('.jn-club-lines li')), clubWait = false;
        var clubLight = function () {
          clubWait = false;
          var edge = window.innerHeight * 0.74, last = -1;
          clubLines.forEach(function (li, i) { var on = li.getBoundingClientRect().top < edge; li.classList.toggle('is-on', on); if (on) last = i; });
          clubLines.forEach(function (li, i) { li.classList.toggle('is-now', i === last); });
        };
        WL_CLUB = function () { if (!clubWait) { clubWait = true; window.requestAnimationFrame(clubLight); } };
        clubEl.classList.add('is-live');
        window.addEventListener('scroll', WL_CLUB, { passive: true });
        clubLight();
      }

      var joinDialog = rootEl.querySelector('[data-join-dialog]');
      if (joinDialog) {
        each('[data-join-close]', function (b) { b.addEventListener('click', function () { joinDialog.close(); }); });
        joinDialog.addEventListener('click', function (e) { if (e.target === joinDialog) joinDialog.close(); });
      }
      function jump() {
        if (joinDialog) {
          if (!joinDialog.open) joinDialog.showModal();
          if (!fullForm.hidden) nameIn.focus();
          return;
        }
        var target = fullForm.hidden ? fullForm.parentNode : fullForm;
        target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        if (!fullForm.hidden) window.setTimeout(function () { nameIn.focus({ preventScroll: true }); }, calm ? 0 : 500);
      }
      each('[data-join-jump]', function (b) { b.addEventListener('click', jump); });

      // The short forms in the grid: check the email there, then pass what was typed to the full form in the
      // window, which sends it and shows the thank-you.
      var quickSubmit = function (q) {
        var qMsg = q.querySelector('.form-msg'), qEmail = q.elements.email;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(qEmail.value.trim())) {
          qMsg.textContent = 'Enter your email address.';
          qEmail.focus();
          return;
        }
        qMsg.textContent = '';
        if (!fullForm.hidden) {
          fullForm.elements.email.value = qEmail.value.trim();
          if (q.elements.name.value.trim()) nameIn.value = q.elements.name.value.trim();
          if (q.elements.phone && q.elements.phone.value.trim()) fullForm.elements.phone.value = q.elements.phone.value.trim();
        }
        // Typed at the end of a list: the list closes first, so the thank-you can be seen.
        var openList = rootEl.querySelector('[data-viewer]');
        if (openList && openList.open) openList.close();
        if (joinDialog) { if (!joinDialog.open) joinDialog.showModal(); }
        else if (fullForm.scrollIntoView) (fullForm.hidden ? fullForm.parentNode : fullForm).scrollIntoView({ block: 'center' });
        if (!fullForm.hidden) {
          if (fullForm.requestSubmit) fullForm.requestSubmit(submit); else submit.click();
        }
      };
      each('[data-quick]', function (q) {
        q.addEventListener('submit', function (e) { e.preventDefault(); quickSubmit(q); });
      });

      // Reels in the grid play, silently, only while they are on screen.
      var gridReels = [].slice.call(rootEl.querySelectorAll('.mz-pic video[data-src]'));
      if (gridReels.length && !calm && 'IntersectionObserver' in window) {
        var reelWatch = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            var v = en.target;
            if (en.isIntersecting) {
              if (!v.src) { v.src = v.getAttribute('data-src'); v.addEventListener('playing', function () { v.classList.add('is-on'); }); }
              var go = v.play();
              if (go && go.catch) go.catch(function () {});
            } else if (v.src) v.pause();
          });
        }, { threshold: 0.35 });
        gridReels.forEach(function (v) { v.muted = true; reelWatch.observe(v); });
      }

      // On a phone, a button stays within reach once the form has scrolled away.
      var bar = rootEl.querySelector('[data-join-bar]');
      if (bar && 'IntersectionObserver' in window) {
        // On the grid page the forms to watch are the short ones in the grid; the full one is in a window.
        var barFor = [].slice.call(rootEl.querySelectorAll('[data-quick]')), onScreen = [];
        if (!barFor.length) barFor = [fullForm];
        var barWatch = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            var k = onScreen.indexOf(en.target);
            if (en.isIntersecting && k < 0) onScreen.push(en.target);
            if (!en.isIntersecting && k >= 0) onScreen.splice(k, 1);
          });
          bar.hidden = onScreen.length > 0 || fullForm.hidden;
        }, { threshold: 0 });
        barFor.forEach(function (el) { barWatch.observe(el); });
      }

      // Lists: a carousel opens here as a row of slides to swipe, ending on the sign-up.
      var viewer = rootEl.querySelector('[data-viewer]');
      if (viewer && viewer.showModal) {
        var vTrack = viewer.querySelector('[data-viewer-track]'), vCount = viewer.querySelector('[data-viewer-count]');
        var vPosts = shownPosts(ctx, data), vEnd = data.site.founding.listEnd, vTotal = 0;
        var vAt = function () {
          var first = vTrack.children[0], second = vTrack.children[1];
          var step = second ? second.offsetLeft - first.offsetLeft : 1;
          return Math.max(0, Math.min(vTotal - 1, Math.round(vTrack.scrollLeft / step)));
        };
        var vPrev = viewer.querySelector('[data-viewer-prev]'), vNext = viewer.querySelector('[data-viewer-next]');
        // The slide in the middle is the one being read: it is lit, its neighbours are dimmed.
        var vShow = function () {
          var i = vAt();
          vCount.textContent = i >= vTotal - 1 ? 'Sign up' : (i + 1) + ' of ' + (vTotal - 1);
          for (var k = 0; k < vTrack.children.length; k++) vTrack.children[k].classList.toggle('is-on', k === i);
          vPrev.disabled = i === 0;
          vNext.disabled = i >= vTotal - 1;
        };
        var vTo = function (i, atOnce) {
          var to = vTrack.children[Math.max(0, Math.min(vTotal - 1, i))];
          if (to) vTrack.scrollTo({ left: to.offsetLeft - vTrack.children[0].offsetLeft, behavior: calm || atOnce ? 'auto' : 'smooth' });
        };
        var vGo = function (dir) { vTo(vAt() + dir); };
        // The phone's back button closes the list, where it would otherwise leave the page.
        var vBack = false;
        var vClose = function () { if (viewer.open) viewer.close(); };
        each('[data-list], [data-archive]', function (link) {
          link.addEventListener('click', function (e) {
            var po = link.hasAttribute('data-archive') ? (data.lists || [])[+link.getAttribute('data-archive')] : vPosts[+link.getAttribute('data-list')];
            if (!po) return;
            e.preventDefault();
            var t = postText(po);
            viewer.querySelector('[data-viewer-title]').textContent = t.head;
            viewer.querySelector('[data-viewer-sub]').textContent = t.sub;
            viewer.querySelector('[data-viewer-link]').href = po.permalink;
            var vJoined = !rootEl.querySelector('[data-signup]') || rootEl.querySelector('[data-signup]').hidden;
            vTrack.innerHTML = po.slides.map(function (im, i) {
              return '<figure class="jn-slide"><img src="' + ctx.img(im) + '" alt="' + esc(t.head) + ', slide ' + (i + 1) + '"></figure>';
            }).join('') + '<div class="jn-slide jn-slide-end">' + (vJoined ? '<p class="jn-slide-end-title">' + esc(vEnd.member) + '</p>' :
              '<p class="jn-slide-end-title">' + esc(vEnd.title) + '</p><p>' + esc(vEnd.text) + '</p>' +
              '<form class="mz-quick" data-quick novalidate>' +
              '<label><span class="sr">First name</span><input name="name" type="text" autocomplete="given-name" maxlength="40" placeholder="First name"></label>' +
              '<label><span class="sr">Email address</span><input name="email" type="email" autocomplete="email" inputmode="email" placeholder="Email address" required></label>' +
              '<button type="submit" class="mz-btn mz-btn-solid">' + esc(data.site.founding.choices.founding.button) + '</button>' +
              '<p class="form-msg" role="alert"></p></form>') + '</div>';
            vTotal = vTrack.children.length;
            document.documentElement.style.overflow = 'hidden';
            viewer.showModal();
            try { history.pushState({ wlList: true }, ''); vBack = true; } catch (err) { vBack = false; }
            // Open on the slide that was chosen, not always on the cover.
            vTo(Math.min(+link.getAttribute('data-slide') || 0, po.slides.length - 1), true);
            vShow(); vTrack.focus({ preventScroll: true });
          });
        });
        vTrack.addEventListener('scroll', vShow, { passive: true });
        vTrack.addEventListener('click', function (e) {
          if (!e.target.closest) return;
          if (e.target.closest('[data-viewer-join]')) { vClose(); jump(); return; }
          // Choosing a dimmed slide brings it to the middle; choosing the lit one moves on to the next.
          var slide = e.target.closest('.jn-slide');
          if (!slide) return;
          var k = [].indexOf.call(vTrack.children, slide), last = slide.classList.contains('jn-slide-end');
          if (k !== vAt()) vTo(k); else if (!last) vTo(k + 1);
        });
        viewer.addEventListener('submit', function (e) {
          var q = e.target.closest && e.target.closest('[data-quick]');
          if (!q) return;
          e.preventDefault();
          if (quickSubmit) quickSubmit(q);
        });
        window.addEventListener('popstate', function () { if (viewer.open) { vBack = false; viewer.close(); } });
        viewer.querySelector('[data-viewer-prev]').addEventListener('click', function () { vGo(-1); });
        viewer.querySelector('[data-viewer-next]').addEventListener('click', function () { vGo(1); });
        viewer.querySelector('[data-viewer-close]').addEventListener('click', vClose);
        viewer.addEventListener('click', function (e) { if (e.target === viewer) vClose(); });
        viewer.addEventListener('keydown', function (e) {
          if (e.key === 'ArrowRight') { e.preventDefault(); vGo(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); vGo(-1); }
        });
        viewer.addEventListener('close', function () {
          document.documentElement.style.overflow = '';
          if (vBack) { vBack = false; history.back(); }
        });
      }

      each('[data-copy]', function (b) {
        b.addEventListener('click', function () {
          var url = b.getAttribute('data-copy'), ok = function () { b.textContent = 'Link copied'; }, no = function () { b.textContent = url.replace(/^https?:\/\//, ''); };
          try { navigator.clipboard.writeText(url).then(ok, no); } catch (err) { no(); }
        });
      });
    }
  }

  function start(data) {
    var ctx = makeCtx('app', '', data.site), app = document.getElementById('app');
    function go() {
      var bare = !location.hash || location.hash === '#';
      var front = data.site.front === 'grid' && data.site.grid ? 'grid' : 'join';
      var out = render(ctx, data, bare && data.site.holding ? { name: front } : parse(location.hash));
      app.innerHTML = out.html;
      document.title = out.title;
      mount(app, data, ctx);
      // Preview only: a small switch between the two pages being tried, since nothing on either links to the other.
      var shown = bare ? front : parse(location.hash).name;
      if (data.site.grid && (shown === 'join' || shown === 'grid')) {
        app.insertAdjacentHTML('beforeend', '<nav class="pv-switch" aria-label="Preview pages">' +
          '<a href="#join"' + (shown === 'join' ? ' aria-current="page"' : '') + '>Sign-up page</a>' +
          '<a href="#grid"' + (shown === 'grid' ? ' aria-current="page"' : '') + '>Grid page</a></nav>');
      }
      window.scrollTo(0, 0);
    }
    window.addEventListener('hashchange', go);
    go();
  }

  return { makeCtx: makeCtx, render: render, parse: parse, mount: mount, start: start, planEvening: planEvening, slugify: slugify, liveAreas: liveAreas, liveOccasions: liveOccasions, liveFeatures: liveFeatures, listParts: listParts, proof: proof };
});
