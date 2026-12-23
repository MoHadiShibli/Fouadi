# Contributing

<div align="center">

﴿وَتَعَاوَنُوا۟ عَلَى ٱلْبِرِّ وَٱلتَّقْوَىٰ﴾

المائدة، آية ٢

فؤادي وقف لوجه الله تعالى، فشارك فيه بما تيسّر لك، جزاك الله خيرًا.

</div>

"And cooperate in righteousness and piety."

Fouadi is a waqf for the sake of Allah. Help with it in whatever way you can, and may Allah reward
you. Write in Arabic or English, whichever is easier for you.

## Reporting and suggesting

Open an [issue](https://github.com/MoHadiShibli/Fouadi/issues/new/choose) for a bug, an idea, or a
mistake in the content: an ayah, a tajweed colour, a tafsir, a translation, a recitation. Issues are
public, so keep a backup of your log, and anything else private, out of them. A security problem goes
through [SECURITY.md](SECURITY.md) instead.

## Before you write code

Start with an issue, and wait for an answer, for anything a learner would notice: a screen, a
setting, a wording, or how strength is worked out. A small fix can come straight as a pull request.
What has already been settled is in [docs/decisions.md](docs/decisions.md).

A change of wording shows the text before and after, in a table. Arabic follows
[docs/copy/ar-style.md](docs/copy/ar-style.md), and every string exists in both languages.

## Setting up

[docs/development.md](docs/development.md) goes from a clean computer to the app running on a phone.
You do not need the Thmanyah fonts, since an open font can stand in for them. For the types, the lint
and the tests, `npm install` is enough: a change to the memory engine needs no phone and no Android
tools.

[docs/architecture.md](docs/architecture.md) shows how the parts fit together.
[AGENTS.md](AGENTS.md) holds the rules for the code, for people and coding assistants alike.

## What does not change

- **Religious text is quoted, never written.** Every ayah, hadith and tafsir comes word for word from
  a named source, and a correction comes with its source. No model drafts it.
- **The learner's log is theirs.** No ads, no tracking, no account needed, and nothing about them sent
  anywhere. An update never loses what they logged.
- **Everything has a source and terms.** A new text, font, picture or recording is listed in
  [docs/content.md](docs/content.md) and credited in the app (`src/content/sources.ts`).

## Sending a change

1. One change in each pull request.
2. Run `npm run format`, then `npm run check`. GitHub runs the same checks.
3. Logic comes with a test. Anything that can be seen or felt has been tried on a phone, and the pull
   request says which. Add pictures, in Arabic, before and after.
4. Sign off every commit with `git commit -s`.

## Licence and sign-off

Your contribution comes in under the project's licence, the
[PolyForm Noncommercial License 1.0.0](LICENSE.md), and you keep your copyright in it.

`git commit -s` adds a line with your name and email. With it you state the
[Developer Certificate of Origin 1.1](https://developercertificate.org/): that you wrote the change,
or have the right to pass it on under this licence. Where the certificate says "open source license",
read the licence above. The line is public, so you may prefer GitHub's no-reply address to your own.
