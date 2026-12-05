# Bishop N.A. Tackie-Yarboi personal website (draft)

A static site with no dependencies: eight main pages, one page per book and a not-found page.

- Edit page content in `src/pages/`, the shared header and footer in `src/layout.html`, and styles in `assets/site.css`.
- Books, messages, press coverage and gallery slots are lists in `src/data/`. Add an entry there and rebuild.
- **Photos and covers:** save the file in `assets/img/` under the name given in `MISSING.md` and rebuild. The placeholder is replaced automatically.
- **Videos:** add a `youtubeId` to the message in `src/data/messages.json`.
- `MISSING.md` is rewritten on every build and lists every placeholder still showing.
- Run `node build.mjs` to rebuild. The finished site is in `dist/` and can be uploaded to any static host.
- Open `dist/index.html` in a browser to preview.

All content comes from `../reports/Bishop Tackie Yarboi public profile.md`, which holds the source for every fact.

## Before launch

The "Draft for review" bar is switched off (`DRAFT = false` in `build.mjs`). The content still needs the Bishop's office to approve it before the site goes public.

Confirm with the Bishop, his family or the church office:

- [ ] Preferred formal name and style (the church also uses "Rt. Rev. Nii Nabi Nii Apiakai Tackie-Yarboi")
- [ ] The whole site except Press is written in his voice ("I", "my"); the Biography page most of all ("I was born…"). He or his office must approve this text; it was drafted from published sources, and several sentences are his reported words with the quotation marks removed.
- [ ] Every quotation, checked against the recording or the published page. They were collected from press reports.
- [ ] The book list. Six titles are on the church's own page; four more (Why We Speak in Tongues, God's Eternal Purpose, Heaven on Earth, Tyrant) come from 2024 press coverage. Add years, covers and where to buy.
- [ ] Church figures: the site uses about 250 sanctuaries; one 2025 press release says over 500.
- [ ] Attendance at the first service: the site uses 62 (vbcint.com); the North America site says 89.
- [ ] The three embedded videos on the Messages page, especially that the Black Star Square stream contains the sermon and that the "Lost Diamond of Honour" video is from his own channel
- [ ] 2027 dates for the Wonderful Jesus Conference and Supernatural Impartation
- [ ] Titles of the Apostolic Council members on the Ministry page
- [ ] What the site should say about his family. Children are mentioned but not named.
- [ ] His consecration as bishop (date, place, consecrators). It is not on the site because no public source records it.
- [ ] "Voice of Victory" stations and times, for the Teaching page
- [ ] Whether the YouTube channel @bishoptackie-yarboi2420 and TikTok @bishoptackieyarboi are his. They are not linked until confirmed.
- [ ] Approved portraits and photographs, with written permission (see `MISSING.md`)
- [ ] Which church site (vbcint.org or vbcint.com) the links should point to

Not built yet: a contact or prayer-request form. It needs an email address or service to receive submissions.
