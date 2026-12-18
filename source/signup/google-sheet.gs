/* Sign-ups from the website into this Google Sheet, with a welcome email to each new person.

   SETTING UP (once)
   1. In the sheet: Extensions > Apps Script. Delete what is there and paste this whole file in. Save.
   2. Choose "sendTestEmail" in the function menu at the top and press Run. Google asks you to approve
      access to the sheet and to send email as you: approve it. A test welcome email arrives in your inbox.
   3. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy.
   4. Copy the web app address it gives you. That address goes into the website (signup.endpoint in
      source/content/site.json).

   CHANGING THE EMAIL LATER
   Edit the wording below, save, then Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy.
   The address stays the same.

   Each sign-up becomes one row: date, first name, email, type, where they came from, page, welcome email sent.
   Someone who signs up twice gets one row and one email. Google limits how many emails it will send in a day.

   THE "FROM" ADDRESS
   Emails go out from the address in fromAddress below. That only works if the Google account that owns
   this script can already send as that address: in Gmail, Settings > Accounts > "Send mail as" must list it.
   If it is not listed there, the email still goes, from the account's own address, and the sheet says so. */

var SETTINGS = {
  fromName: 'The Wonder List',
  fromAddress: 'members@thewonderlist.com',
  replyTo: 'members@thewonderlist.com',
  // Where the button in the email goes. Instagram for now; change to https://thewonderlist.com once the domain shows the site.
  siteUrl: 'https://www.instagram.com/the.wonder.list/',
  instagram: 'https://www.instagram.com/the.wonder.list/',
  sheetName: 'Sign-ups',

  founding: {
    subject: 'You are a founding member of The Wonder List',
    heading: 'You are a founding member',
    lines: [
      'Thank you for putting your name down. You are on the list as a founding member, which means you will be invited into the new Wonder List app before it opens to everyone.',
      'Until then we will send you our latest lists, along with restaurant news, discounts and perks.',
      'Being on the list is free. There is no card to enter and nothing to pay.'
    ]
  },
  news: {
    subject: 'You are on The Wonder List',
    heading: 'You are on the list',
    lines: [
      'Thank you for signing up. We will send you our latest lists, along with restaurant news, discounts and perks.',
      'Being on the list is free. There is no card to enter and nothing to pay.'
    ]
  },
  button: 'See the latest lists',
  signOff: 'The Wonder List',
  footer: 'You are receiving this because you signed up at thewonderlist.com. To stop these emails, reply with the word unsubscribe.'
};

function doPost(e) {
  var p = (e && e.parameter) || {};
  var email = String(p.email || '').trim().toLowerCase();
  // Bots fill in the hidden "company" field. Real people never see it.
  if (p.company || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return ContentService.createTextOutput('ok');

  var type = p.type === 'founding' ? 'founding' : 'news';
  var name = clean(p.name).slice(0, 40);
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName(SETTINGS.sheetName) || book.insertSheet(SETTINGS.sheetName);
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    if (sheet.getLastRow() === 0) sheet.appendRow(['Date', 'First name', 'Email', 'Type', 'Source', 'Page', 'Welcome email']);

    // Already signed up: no second row and no second email. A news sign-up can still step up to founding member.
    var last = sheet.getLastRow();
    var emails = last > 1 ? sheet.getRange(2, 3, last - 1, 1).getValues() : [];
    for (var i = 0; i < emails.length; i++) {
      if (String(emails[i][0]).toLowerCase() === email) {
        if (type === 'founding') sheet.getRange(i + 2, 4).setValue('Founding member');
        return ContentService.createTextOutput('ok');
      }
    }

    var sent = 'Not sent';
    try {
      if (MailApp.getRemainingDailyQuota() > 0) sent = sendWelcome(email, name, type);
      else sent = 'Not sent: daily limit reached';
    } catch (err) {
      sent = 'Not sent: ' + String(err).slice(0, 80);
    }
    sheet.appendRow([new Date(), safe(name), safe(email), type === 'founding' ? 'Founding member' : 'News', safe(p.source), safe(p.page), sent]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

function sendWelcome(email, name, type) {
  var c = SETTINGS[type];
  var hello = name ? 'Hello ' + name + ',' : 'Hello,';
  var text = [hello, ''].concat(c.lines.join('\n\n'), ['', SETTINGS.button + ': ' + SETTINGS.siteUrl, 'Instagram: ' + SETTINGS.instagram, '', SETTINGS.signOff, '', SETTINGS.footer]).join('\n');
  var html =
    '<div style="margin:0;padding:32px 16px;background:#f4f0ea;">' +
    '<div style="max-width:520px;margin:0 auto;background:#0a0908;color:#f5f1ea;font-family:Georgia,serif;">' +
    '<div style="padding:34px 36px 6px;text-align:center;font-family:Arial,sans-serif;font-size:13px;letter-spacing:6px;color:#ac967e;">THE WONDER LIST</div>' +
    '<div style="padding:18px 36px 36px;">' +
    '<h1 style="margin:0 0 22px;font-family:Georgia,serif;font-weight:normal;font-style:italic;font-size:30px;line-height:1.2;text-align:center;color:#f5f1ea;">' + esc(c.heading) + '</h1>' +
    '<p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#f5f1ea;">' + esc(hello) + '</p>' +
    c.lines.map(function (l) { return '<p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#d9d2c7;">' + esc(l) + '</p>'; }).join('') +
    '<p style="margin:28px 0 8px;text-align:center;"><a href="' + SETTINGS.siteUrl + '" style="display:inline-block;padding:15px 28px;background:#ac967e;color:#ffffff;font-family:Arial,sans-serif;font-size:13px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;">' + esc(SETTINGS.button) + '</a></p>' +
    '<p style="margin:18px 0 0;text-align:center;font-family:Arial,sans-serif;font-size:14px;"><a href="' + SETTINGS.instagram + '" style="color:#ac967e;">@the.wonder.list on Instagram</a></p>' +
    '</div></div>' +
    '<p style="max-width:520px;margin:16px auto 0;font-family:Arial,sans-serif;font-size:12px;line-height:1.5;color:#7a7268;text-align:center;">' + esc(SETTINGS.footer) + '</p>' +
    '</div>';
  var options = { htmlBody: html, name: SETTINGS.fromName, replyTo: SETTINGS.replyTo };
  // Send as the chosen address when this account is allowed to; otherwise from the account's own address.
  var allowed = GmailApp.getAliases().map(function (a) { return a.toLowerCase(); });
  var useAlias = allowed.indexOf(SETTINGS.fromAddress.toLowerCase()) !== -1;
  if (useAlias) options.from = SETTINGS.fromAddress;
  GmailApp.sendEmail(email, c.subject, text, options);
  return useAlias ? 'Sent' : 'Sent from the account address (' + SETTINGS.fromAddress + ' is not set up to send as)';
}

// Run this once from the editor: it sends the founding member email to you, so you can see it.
function sendTestEmail() {
  Logger.log(sendWelcome(Session.getActiveUser().getEmail(), 'Charles', 'founding'));
}

function clean(value) { return String(value || '').replace(/[\r\n<>]/g, ' ').trim(); }
function esc(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
// Keep text as text, so nothing typed into the form can run as a spreadsheet formula.
function safe(value) {
  var v = clean(value).slice(0, 200);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
