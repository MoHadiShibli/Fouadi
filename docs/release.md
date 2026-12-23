# Releasing

How a version of فؤادي goes out. Official builds are made on the maintainer's computer, since the
licence of the Thmanyah fonts forbids uploading their files. Nothing is published before the checks
on a phone.

## The release key (once)

Android installs an update only if it is signed with the same key as the version on the phone. The
key is therefore made once and never changes. **If the key or its password is lost, nobody who has
the app can ever be sent an update; whoever has both can send one in the app's name.**

1. Save a new, long password in your password manager, under a name you will recognise in ten years.
2. In PowerShell, make the key. It asks for that password twice and shows nothing as you type:

   ```powershell
   & "$env:JAVA_HOME\bin\keytool" -genkeypair -storetype PKCS12 -keystore "$HOME\fouadi-release.p12" -alias fouadi -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=Fouadi"
   ```

3. Copy `fouadi-release.p12` from your user folder to two places away from this PC, such as two USB
   sticks. A Windows reset deletes the one in your user folder.
4. Keep the file and the password to yourself. Neither goes into the repository (git ignores key
   files), a message or an online drive.

The key lasts 30 years. The same one goes to Google Play later ("use your own key"), so that an app
installed from GitHub and one from Play update each other.

## Each release

1. **Version.** `npm version 1.0.0-beta.2 --no-git-tag-version`, with the new number. Versions are
   `1.2.3`, or `1.2.3-beta.4` for a test.
2. **Notes.** Add a section for it at the top of [CHANGELOG.md](../CHANGELOG.md), Arabic first
   ([ar-style.md](copy/ar-style.md)).
3. **Commit.** A release is built only from what is committed.
4. **Build.** `npm run release` asks for the key's password, runs every check, and builds the app
   from a fresh native project. It stops at the first thing that is wrong, and leaves nothing half
   checked in `dist/`.
5. **After the first release only,** commit `scripts/release/certificate.txt`. Every later release
   is compared with it, so one signed with another key never goes out.
6. **Check on the phone.** Install the file it built and go through the app:
   `adb install dist/1.0.0-beta.2/fouadi-1.0.0-beta.2-arm64-v8a.apk`.
7. **Draft.** Push the commit, then run the `gh release create` command that step 4 printed. It
   makes a draft on GitHub, which nobody else sees.
8. **Publish.** Read the draft on GitHub and press Publish. Then `git fetch --tags`,
   so the next build knows this version is taken.
9. **Website.** Put the new version in the four download links of `site/index.html` and of
   `site/en/index.html` (two at the top, two at the end), and copy `site/` to the repository
   `FouadiApp/fouadiapp.github.io`, which serves it at https://fouadiapp.github.io.

A published version is never replaced. A mistake is fixed by the next version.

## What a release holds

`dist/<version>/` holds:

| File                       | For                                                           |
| -------------------------- | ------------------------------------------------------------- |
| `fouadi-…-arm64-v8a.apk`   | almost every phone                                            |
| `fouadi-…-armeabi-v7a.apk` | old 32-bit phones                                             |
| `fouadi-…-universal.apk`   | either, for someone who does not know which; the largest file |
| `fouadi-….aab`             | Google Play, later; it is not uploaded to GitHub              |
| `SHA256SUMS`               | whether a download arrived whole: `sha256sum -c SHA256SUMS`   |
| `NOTES.md`                 | the notes, taken from the changelog                           |

Before they go there, `npm run release` checks that:

- everything is committed, the version is new, and it has notes;
- the official Thmanyah fonts are in place, not the stand-ins;
- typecheck, lint and tests pass;
- each APK has the released app's ID, this version, target SDK 36, and no permission beyond the ones
  approved in `scripts/release/checks.ts`;
- the native libraries work on phones with 16 KB memory pages;
- every APK is signed with the key of the earlier releases.

## Version codes

Android orders versions by a whole number, worked out from the version so that the two always agree:
two digits each for the minor version, the patch and the beta, with 99 for a final release.

| Version        | Code    |
| -------------- | ------- |
| `1.0.0-beta.1` | 1000001 |
| `1.0.0`        | 1000099 |
| `1.0.1-beta.1` | 1000101 |
| `1.1.0`        | 1010099 |

## The development app

Every build made without the key is another app, «فؤادي (تطوير)», with the ID
`com.mohadishibli.fouadi.dev` and a history of its own. It installs beside the released app and never
over it. History moves between the two through Settings → Backup.

## The feedback inbox (once)

What a learner sends from Settings → «أرسل ملاحظاتك» goes to a small Google Apps Script,
[scripts/feedback/Code.gs](../scripts/feedback/Code.gs), which mails it to the support address. The
script runs in that address's own account.

1. In a window signed in to that account only (Apps Script does not support several at once), open
   <https://script.google.com> and press New project. Replace what is in the editor with the file, and
   save the project as "Fouadi feedback".
2. Deploy → New deployment → the gear → Web app. Execute as: Me. Who has access: Anyone. Then Deploy,
   and allow it to send email.
3. Put the web app's address, which ends in `/exec`, in `src/state/feedback.ts`. Opened in a browser,
   it answers `ok`.

To change the script later, paste it again, then Deploy → Manage deployments → Edit → New version. The
address stays the same, so versions already on phones keep working.
