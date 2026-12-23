// Runs in Fouadi's support account as a Google Apps Script web app: what a learner sends from the
// app's feedback page arrives in this inbox. Set it up as docs/release.md says.
const KINDS = { bug: 'خلل', content: 'خطأ في المحتوى', idea: 'فكرة' };

function doPost(e) {
  const note = JSON.parse(e.postData.contents);
  const text = String(note.text || '')
    .trim()
    .slice(0, 5000);
  const id = String(note.id).slice(0, 64);
  const sent = CacheService.getScriptCache();
  // The app sends again when an answer is lost on the way; the same note is mailed once.
  if (text && !sent.get(id)) {
    const email = String(note.email || '')
      .trim()
      .slice(0, 200);
    MailApp.sendEmail({
      to: 'fouadi.support@gmail.com',
      subject: ['ملاحظة على فؤادي', KINDS[note.kind]].filter(Boolean).join(': '),
      body: [text, String(note.about || '').slice(0, 300), email && 'للرد: ' + email]
        .filter(Boolean)
        .join('\n\n'),
    });
    sent.put(id, '1', 21600);
  }
  return ContentService.createTextOutput('ok');
}

function doGet() {
  return ContentService.createTextOutput('ok');
}
