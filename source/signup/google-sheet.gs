/* Sign-ups from thewonderlist.com into a Google Sheet.

   1. Make a new Google Sheet (for example "Wonder List sign-ups").
   2. In the sheet: Extensions > Apps Script. Delete what is there and paste this whole file in.
   3. Deploy > New deployment > type "Web app". Execute as: Me. Who has access: Anyone. Deploy.
   4. Copy the web app address and put it in source/content/site.json as signup.endpoint, then run the build.

   Each sign-up becomes one row: date, first name, email, founding member or news, where they came from, page. */

function doPost(e) {
  var p = (e && e.parameter) || {};
  var email = String(p.email || '').trim().toLowerCase();
  // Bots fill in the hidden "company" field. Real people never see it.
  if (p.company || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return ContentService.createTextOutput('ok');

  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = book.getSheetByName('Sign-ups') || book.insertSheet('Sign-ups');
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (sheet.getLastRow() === 0) sheet.appendRow(['Date', 'First name', 'Email', 'Type', 'Source', 'Page']);
    sheet.appendRow([new Date(), safe(p.name), safe(email), p.type === 'founding' ? 'Founding member' : 'News', safe(p.source), safe(p.page)]);
  } finally {
    lock.releaseLock();
  }
  return ContentService.createTextOutput('ok');
}

// Keep text as text, so nothing typed into the form can run as a spreadsheet formula.
function safe(value) {
  var v = String(value || '').slice(0, 200);
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
