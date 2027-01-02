/* Sign-ups from the website into this Google Sheet, with a welcome email to each new person.

   SETTING UP (once)
   1. In the sheet: Extensions > Apps Script. Delete what is there and paste this whole file in. Save.
   2. Choose "sendTestEmail" in the function menu at the top and press Run. Google asks you to approve
      access to the sheet and to send email as you: approve it. A test welcome email arrives in your inbox,
      and a sample of the sign-up notice goes to the notifyTo address.
   3. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy.
   4. Copy the web app address it gives you. That address goes into the website (signup.endpoint in
      source/content/site.json).

   CHANGING THE EMAIL LATER
   Edit the wording below, save, run "sendTestEmail" once, then Deploy > Manage deployments > edit (pencil) >
   Version: New version > Deploy. The address stays the same.

   AN EMAIL TO YOU FOR EACH SIGN-UP
   Put your address in notifyTo below and you get a short email each time someone new signs up, with their
   details and the running total. Leave it empty to switch that off. These count towards Google's daily limit
   on emails too, so on a very busy day they stop first and the welcome emails carry on.

   Each sign-up becomes one row: date, first name, email, type, where they came from, page, welcome email sent,
   mobile, postcode. Someone who signs up twice gets one row and one email. A postcode added after signing up
   goes onto the same row. Google limits how many emails it will send in a day.

   SIGN-UPS THAT LOOK AUTOMATED
   Programs fill in forms like this one with other people's addresses. A sign-up that does not look like a person
   using the site gets no welcome email and no notice to you: it goes on a separate tab, "Held", with the reason.
   Look through that tab now and then. To accept one, copy its row onto the Sign-ups tab. To switch the checks
   off, set checkForBots below to false.

   FOUNDING PLACES
   There is no limit on founding members (foundingLimit below is 0). To cap them later, set it to a number,
   say 500: the first 500 rows marked "Founding member" keep the offer, and anyone after that is kept as
   "News (founding places full)" and gets the ordinary welcome email.

   THE "FROM" ADDRESS
   Emails go out from the address in fromAddress below. That only works if the Google account that owns
   this script can already send as that address: in Gmail, Settings > Accounts > "Send mail as" must list it.
   If it is not listed there, the email still goes, from the account's own address, and the sheet says so. */

var SETTINGS = {
  fromName: 'The Wonder List',
  fromAddress: 'members@thewonderlist.com',
  replyTo: 'members@thewonderlist.com',
  // Where to tell you about each new sign-up. Empty means no notices.
  notifyTo: '',
  // Notices stop when fewer than this many emails are left in the day's allowance, so welcome emails come first.
  notifyReserve: 20,
  // Where the button and the list pictures in the email go. Instagram for now; change to https://thewonderlist.com once the domain shows the site.
  siteUrl: 'https://www.instagram.com/the.wonder.list/',
  instagram: 'https://www.instagram.com/the.wonder.list/',
  // The logo and the three newest list covers are loaded from the website. The site refreshes those covers
  // itself, so an email always shows the newest lists, even when it is opened weeks later.
  pictures: 'https://thewondergroup.github.io/wonderlist/mail/',
  showLists: true,
  sheetName: 'Sign-ups',
  // Sign-ups that look automated are kept on this tab, with no emails sent. false switches the checks off.
  checkForBots: true,
  heldSheetName: 'Held',
  foundingLimit: 0,

  founding: {
    subject: 'Welcome to The Wonder List, founding member',
    preview: 'You are in. Here is what founding membership gets you.',
    label: 'Founding member',
    heading: 'Welcome to the club',
    intro: 'You are a founding member of The Wonder List. Here is what you get.',
    perks: [
      ['All the restaurant news', 'New openings, hidden gems and the places worth knowing about, in your inbox as we find them.'],
      ['Perks and discounts', 'At restaurants, bars and hotels, for people on the list.'],
      ['First access to the app', 'When the new Wonder List app opens, your invitation arrives before everyone else\u2019s.'],
      ['A chance to win every month', 'Every month we give away something wonderful to a member, from Michelin-starred dinners to trips to Paris.']
    ],
    closing: 'See you inside.'
  },
  news: {
    subject: 'You are on The Wonder List',
    preview: 'Restaurant news, hidden gems and perks are on their way.',
    label: 'On the list',
    heading: 'You are on the list',
    intro: 'Thank you for joining The Wonder List. Here is what you get.',
    // Used in place of the line above when someone asked to be a founding member after the 500 places had gone.
    lateIntro: 'The founding places had gone by the time you signed up, so we have put you on the list instead. Here is what you get.',
    perks: [
      ['All the restaurant news', 'New openings, hidden gems and the places worth knowing about, in your inbox as we find them.'],
      ['Perks and discounts', 'At restaurants, bars and hotels, for people on the list.']
    ],
    closing: 'More soon.'
  },
  listsTitle: 'The latest lists',
  button: 'See the latest lists',
  free: 'Free to join. No card details, no charges.',
  signOff: 'The Wonder List',
  footer: 'You are receiving this because you signed up at thewonderlist.com. To stop these emails, reply with the word unsubscribe.'
};

// The website asks how many founding places have gone, to show how many are left.
function doGet() {
  var cache = CacheService.getScriptCache();
  var taken = cache.get('founding');
  if (taken === null) {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS.sheetName);
    taken = sheet ? foundingCount(people(sheet)) : 0;
    cache.put('founding', String(taken), 60);
  }
  return ContentService.createTextOutput(JSON.stringify({ founding: Number(taken), limit: SETTINGS.foundingLimit }))
    .setMimeType(ContentService.MimeType.JSON);
}

// Everyone on the sheet so far, as [email, type] pairs in sign-up order.
function people(sheet) {
  var last = sheet.getLastRow();
  return last > 1 ? sheet.getRange(2, 3, last - 1, 2).getValues() : [];
}
function foundingCount(rows) {
  var n = 0;
  for (var i = 0; i < rows.length; i++) if (String(rows[i][1]) === 'Founding member') n++;
  return n;
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  var email = String(p.email || '').trim().toLowerCase();
  // Bots fill in the hidden "company" field. Real people never see it.
  if (p.company || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return ContentService.createTextOutput('ok');

  var type = p.type === 'founding' ? 'founding' : 'news';
  var name = clean(p.name).slice(0, 40);
  var phone = clean(p.phone).replace(/[^+\d ()-]/g, '').slice(0, 20);
  if (phone.replace(/\D/g, '').length < 7) phone = '';
  var postcode = clean(p.postcode).toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10);
  var book = SpreadsheetApp.getActiveSpreadsheet();
  // Looks automated: kept on the Held tab, and nobody is emailed.
  var why = SETTINGS.checkForBots ? automated(p, email, name) : '';
  if (why) { hold(book, why, name, email, type, p, phone); return ContentService.createTextOutput('ok'); }
  var sheet = book.getSheetByName(SETTINGS.sheetName) || book.insertSheet(SETTINGS.sheetName);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (sheet.getLastRow() === 0) sheet.appendRow(['Date', 'First name', 'Email', 'Type', 'Source', 'Page', 'Welcome email', 'Mobile', 'Postcode']);
    // A sheet started before mobiles and postcodes were collected gets the two new headings.
    if (!sheet.getRange(1, 8).getValue()) sheet.getRange(1, 8, 1, 2).setValues([['Mobile', 'Postcode']]);

    var rows = people(sheet);
    var placesLeft = !SETTINGS.foundingLimit || foundingCount(rows) < SETTINGS.foundingLimit;

    // Already signed up: no second row and no second email. A postcode or mobile sent later is added to their
    // row. A news sign-up can still step up to founding member while there are places.
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).toLowerCase() === email) {
        if (postcode) sheet.getRange(i + 2, 9).setValue(postcode);
        if (phone && !sheet.getRange(i + 2, 8).getValue()) sheet.getRange(i + 2, 8).setValue(asText(phone));
        if (type === 'founding' && placesLeft && String(rows[i][1]) !== 'Founding member') {
          sheet.getRange(i + 2, 4).setValue('Founding member');
          CacheService.getScriptCache().remove('founding');
          // They have had the ordinary welcome already; now they get the founding one.
          try { if (MailApp.getRemainingDailyQuota() > 0) sendWelcome(email, name, 'founding'); } catch (err) {}
        }
        return ContentService.createTextOutput('ok');
      }
    }

    // Asked for a founding place after the last one went: on the list, with the ordinary welcome.
    var late = type === 'founding' && !placesLeft;
    if (late) type = 'news';

    var sent = 'Not sent';
    try {
      if (MailApp.getRemainingDailyQuota() > 0) sent = sendWelcome(email, name, type, late);
      else sent = 'Not sent: daily limit reached';
    } catch (err) {
      sent = 'Not sent: ' + String(err).slice(0, 80);
    }
    var label = type === 'founding' ? 'Founding member' : late ? 'News (founding places full)' : 'News';
    sheet.appendRow([new Date(), safe(name), safe(email), label, safe(p.source), safe(p.page), sent, asText(phone), postcode]);
    notify(name, email, phone, label, p.page, p.source, sheet.getLastRow() - 1, book.getUrl());
    if (type === 'founding') CacheService.getScriptCache().remove('founding');
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

// Why a sign-up looks automated, or '' when it looks like a person using the site. The website's form sends
// four things with each sign-up: a code worked out from the email address and the day (k), how long the page had
// been open (t), how many keys or taps there had been (h), and whether the browser said a program was driving it (w).
function automated(p, email, name) {
  var day = Math.floor(Date.now() / 86400000);
  var k = String(p.k || '');
  if (!k || (k !== proof(email, day) && k !== proof(email, day - 1) && k !== proof(email, day + 1))) return 'Did not come from the form on the site';
  if (p.w) return 'The browser was being driven by a program';
  if (!(Number(p.t) >= 3000)) return 'Sent within moments of the page opening';
  if (!(Number(p.h) >= 1)) return 'Nothing was typed or tapped';
  var at = email.lastIndexOf('@'), box = email.slice(0, at), host = email.slice(at + 1);
  if ((host === 'gmail.com' || host === 'googlemail.com') && box.split('.').length > 3) return 'Gmail address scattered with dots';
  var letters = name.toLowerCase().replace(/[^a-z]/g, '');
  if (name && name.indexOf(' ') === -1 && letters.length >= 4 && (/[^aeiouy]{5}/.test(letters) || !/[aeiouy]/.test(letters) || /q(?!u)/.test(letters))) return 'First name is a jumble of letters';
  return '';
}
// The same sum as proof() in the website's source/src/site.js. Keep the two identical.
function proof(email, day) {
  var text = String(email || '').trim().toLowerCase() + '|wl|' + day, h = 5381;
  for (var i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}
function hold(book, why, name, email, type, p, phone) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var sheet = book.getSheetByName(SETTINGS.heldSheetName) || book.insertSheet(SETTINGS.heldSheetName);
    if (sheet.getLastRow() === 0) sheet.appendRow(['Date', 'First name', 'Email', 'Type', 'Source', 'Page', 'Why it was held', 'Mobile']);
    // Kept to a size that stays easy to read: the newest 2,000.
    if (sheet.getLastRow() > 2000) sheet.deleteRows(2, 200);
    sheet.appendRow([new Date(), safe(name), safe(email), type === 'founding' ? 'Founding member' : 'News', safe(p.source), safe(p.page), why, asText(phone)]);
  } finally {
    lock.releaseLock();
  }
}
function heldCount() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SETTINGS.heldSheetName);
  return sheet ? Math.max(0, sheet.getLastRow() - 1) : 0;
}

// A short email to you about a new sign-up. It is skipped when the day's email allowance is running low, and
// nothing that goes wrong here can stop the sign-up itself being saved.
function notify(name, email, phone, label, page, source, total, sheetUrl) {
  if (!SETTINGS.notifyTo) return;
  try {
    if (MailApp.getRemainingDailyQuota() < SETTINGS.notifyReserve) return;
    var lines = [
      'Name: ' + (name || '(not given)'),
      'Email: ' + email,
      'Mobile: ' + (phone || '(not given)'),
      'Joined as: ' + label,
      'On page: ' + (clean(page) || '(not known)'),
      'Came from: ' + (clean(source) || '(not known)'),
      '',
      'That makes ' + total + ' on the list.',
      'Held for checking (look automated): ' + heldCount() + '. They are on the Held tab.',
      'The sheet: ' + sheetUrl
    ];
    GmailApp.sendEmail(SETTINGS.notifyTo, 'New sign-up: ' + (name || email) + ' (' + total + ' on the list)', lines.join('\n'), { name: SETTINGS.fromName });
  } catch (err) {}
}

function sendWelcome(email, name, type, late) {
  var c = SETTINGS[type];
  var intro = late && c.lateIntro ? c.lateIntro : c.intro;
  var text = [c.heading + (name ? ', ' + name : '') + '.', '', intro, '']
    .concat(c.perks.map(function (k) { return k[0] + ': ' + k[1]; }),
      ['', SETTINGS.free, '', SETTINGS.button + ': ' + SETTINGS.siteUrl, '', c.closing, SETTINGS.signOff, '', SETTINGS.footer]).join('\n');
  var options = { htmlBody: welcomeHtml(name, type, intro), name: SETTINGS.fromName, replyTo: SETTINGS.replyTo };
  // Send as the chosen address when this account is allowed to; otherwise from the account's own address.
  var allowed = GmailApp.getAliases().map(function (a) { return a.toLowerCase(); });
  var useAlias = allowed.indexOf(SETTINGS.fromAddress.toLowerCase()) !== -1;
  if (useAlias) options.from = SETTINGS.fromAddress;
  GmailApp.sendEmail(email, c.subject, text, options);
  return useAlias ? 'Sent' : 'Sent from the account address (' + SETTINGS.fromAddress + ' is not set up to send as)';
}

// The email itself. Headlines use the site's Cormorant Garamond where the mail app can load it (Apple Mail)
// and Georgia where it cannot (Gmail). Built from tables with the styling written on each piece, because that is what
// Gmail, Apple Mail and Outlook all display the same way.
function welcomeHtml(name, type, intro) {
  var c = SETTINGS[type];
  intro = intro || c.intro;
  var BLACK = '#0a0908', GOLD = '#ac967e', IVORY = '#f5f1ea', SOFT = '#cbc3b7', MUTED = '#8f877b', LINE = '#2b2621', FRAME = '#4a4036';
  var SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif", SANS = "Helvetica,Arial,sans-serif";
  var pic = SETTINGS.pictures, link = SETTINGS.siteUrl;
  function row(pad, inner, extra) {
    return '<tr><td class="wl-pad" align="center" style="padding:' + pad + ';' + (extra || '') + '">' + inner + '</td></tr>';
  }
  var rule = '<td width="44" style="font-size:0;line-height:0;"><div style="height:1px;background:' + GOLD + ';opacity:0.55;">&nbsp;</div></td>';

  var lists = !SETTINGS.showLists ? '' :
    row('44px 34px 0',
      '<div style="font-family:' + SERIF + ';font-style:italic;font-size:21px;line-height:1.2;color:' + IVORY + ';">' + esc(SETTINGS.listsTitle) + '</div>') +
    row('20px 26px 0',
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>' +
      [1, 2, 3].map(function (n) {
        return '<td width="33.33%" valign="top" style="padding:0 6px;"><a href="' + link + '" style="display:block;text-decoration:none;">' +
          '<img src="' + pic + 'list-' + n + '.jpg" width="172" alt="One of the latest lists" style="display:block;width:100%;max-width:172px;height:auto;border:0;background:#191613;color:' + MUTED + ';font-family:' + SANS + ';font-size:11px;"></a></td>';
      }).join('') +
      '</tr></table>');

  var perks = c.perks.map(function (k, i) {
    return '<tr><td align="center" style="padding:22px 6px;border-top:1px solid ' + LINE + ';' + (i === c.perks.length - 1 ? 'border-bottom:1px solid ' + LINE + ';' : '') + '">' +
      '<div style="font-family:' + SERIF + ';font-size:23px;line-height:1.25;color:' + IVORY + ';">' + esc(k[0]) + '</div>' +
      '<div style="padding-top:7px;font-family:' + SANS + ';font-size:14px;line-height:1.6;color:' + SOFT + ';">' + esc(k[1]) + '</div></td></tr>';
  }).join('');

  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">' +
    '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;1,500&display=swap" rel="stylesheet">' +
    '<style>@media (max-width:520px){.wl-pad{padding-left:20px!important;padding-right:20px!important}.wl-h{font-size:33px!important}.wl-out{padding:14px 8px 30px!important}}</style>' +
    '</head><body style="margin:0;padding:0;background:' + BLACK + ';">' +
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">' + esc(c.preview) + '</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="' + BLACK + '" style="background:' + BLACK + ';">' +
    '<tr><td class="wl-out" align="center" style="padding:30px 14px 44px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:' + BLACK + ';border:1px solid ' + FRAME + ';">' +

    row('50px 34px 0',
      '<a href="' + link + '" style="text-decoration:none;"><img src="' + pic + 'logo.png" width="250" alt="THE WONDER LIST" style="display:block;width:250px;max-width:78%;height:auto;border:0;margin:0 auto;color:' + GOLD + ';font-family:' + SANS + ';font-size:15px;letter-spacing:6px;"></a>') +

    row('44px 34px 0',
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>' + rule +
      '<td style="padding:0 16px;font-family:' + SANS + ';font-size:11px;line-height:1;letter-spacing:4px;text-transform:uppercase;color:' + GOLD + ';white-space:nowrap;">' + esc(c.label) + '</td>' +
      rule + '</tr></table>') +

    row('26px 30px 0',
      '<h1 class="wl-h" style="margin:0;font-family:' + SERIF + ';font-weight:normal;font-size:44px;line-height:1.14;color:' + IVORY + ';">' +
      '<span style="font-style:italic;">' + esc(c.heading) + (name ? ',' : '.') + '</span>' +
      (name ? '<br><span style="color:' + GOLD + ';">' + esc(name) + '.</span>' : '') + '</h1>') +

    row('24px 58px 0',
      '<p style="margin:0;font-family:' + SANS + ';font-size:16px;line-height:1.7;color:' + SOFT + ';">' + esc(intro) + '</p>') +

    lists +

    row('40px 40px 0',
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">' + perks + '</table>') +

    row('36px 34px 0',
      '<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td bgcolor="' + GOLD + '" style="background:' + GOLD + ';">' +
      '<a href="' + link + '" style="display:inline-block;padding:17px 34px;font-family:' + SANS + ';font-size:12px;font-weight:bold;line-height:1;letter-spacing:3px;text-transform:uppercase;text-decoration:none;color:' + BLACK + ';">' + esc(SETTINGS.button) + '</a></td></tr></table>') +

    row('18px 34px 0',
      '<p style="margin:0;font-family:' + SANS + ';font-size:13px;line-height:1.6;color:' + MUTED + ';">' + esc(SETTINGS.free) + '</p>') +

    row('40px 34px 50px',
      '<div style="font-family:' + SERIF + ';font-style:italic;font-size:21px;line-height:1.3;color:' + IVORY + ';">' + esc(c.closing) + '</div>' +
      '<div style="padding-top:8px;font-family:' + SANS + ';font-size:11px;letter-spacing:4px;text-transform:uppercase;color:' + GOLD + ';">' + esc(SETTINGS.signOff) + '</div>') +

    '</table>' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">' +
    row('22px 30px 0',
      '<p style="margin:0 0 10px;font-family:' + SANS + ';font-size:13px;"><a href="' + SETTINGS.instagram + '" style="color:' + GOLD + ';text-decoration:none;">@the.wonder.list on Instagram</a></p>' +
      '<p style="margin:0;font-family:' + SANS + ';font-size:11px;line-height:1.6;color:#6f685f;">' + esc(SETTINGS.footer) + '</p>') +
    '</table>' +
    '</td></tr></table></body></html>';
}

// Run this once from the editor: it sends the founding member email to you, so you can see it, and a sample
// sign-up notice to the notifyTo address.
function sendTestEmail() {
  Logger.log(sendWelcome(Session.getActiveUser().getEmail(), 'Charles', 'founding'));
  notify('Charles', 'test@example.com', '07700 900123', 'Founding member (this is a test)', '/', '', 1, SpreadsheetApp.getActiveSpreadsheet().getUrl());
}

function clean(value) { return String(value || '').replace(/[\r\n<>]/g, ' ').trim(); }
function esc(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
// A phone number is kept as text, so the sheet does not drop its leading 0 or +.
function asText(value) { return value ? "'" + value : ''; }
// Keep text as text, so nothing typed into the form can run as a spreadsheet formula.
function safe(value) {
  var v = clean(value).slice(0, 200);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
