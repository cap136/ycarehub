# ycarehub

Games, Stand or Sit, printable worksheets, and cue and response cards for PATHS Units 1 to 10 (Lessons 1 to 48).

Live site: https://cap136.github.io/paths-extended/

- `index.html`: the app (games, Adapt panel, worksheets, cards)
- First-time help: a welcome note on the first visit, a 1-minute tour that spotlights the real page (header button, Start here, or any lesson page), a "Start here" box on the home page (can be hidden), "How to use this page" notes on unit and lesson pages, a "How this works" note on every activity, and a Help and FAQ page at `#help` (Help button in the top bar). Edit the tour in `TOUR` and the FAQ in `helpPage()`.
- Answer ways match the activity: each game only offers ways to answer that work for it (thumbs / stand or sit = 2 answers only; fingers up to 5; actions and corners up to 4; letter cards up to 6; fist to five and 0 to 10 are for check-ins, not for picking answers; Stand or Sit is stand/sit or thumbs only). If a teacher's saved pick doesn't fit, the game uses the closest way that does and says so. The words read to the class, the tags on the answer buttons and the printed cards all use the same mapping. Rules live in `WF` in `index.html`.
- Unit pages: each unit opens with its own look (cork board, stop lights, feelings faces, stepping stones, friendship chain, waves, notebook, gift boxes, lockers, kindness quilt) and a menu: Lessons, Slides, Games, Print, Books and videos, Lesson Planner. Links: `#u3`, `#u3-slides`, `#u3-games`, `#u3-print`, `#u3-books`, `#u3-plan`. Change a unit's look, colors or picture in `UT` in `index.html`.
- Lesson pages use their unit's look too: a matching cover with the big question, a menu (Games, Whole class, Print, Slides and books, Open my slides, Add to my Lesson Planner), activity cards in the unit's style, and Back/Next lesson buttons.
- Ways to respond (OTR): every activity and lesson page has a "How will they answer?" panel (say it out loud, response cards, stand or sit / thumbs, point, move, whiteboard, finger write, silently say it, sign, do X if you..., 0 to 10 scale, tap the screen) and who answers (All-Go, Combo, Solo), with think time, pick a student, new partners, A/B/C/D labels on answers, and a printable response card set at `#otr-cards`. Card library at `#cards`: every lesson's cue and response cards in one place; the cards change to match the Way to answer choice (letter cards, green/red cards, stand/sit signs, corner signs, action cards, 0 to 10 cards or answer word cards), and cue cards show the lettered choices. Adapted from the OTR Mini Poster (St. Croix River Education District, CC BY-NC-SA 4.0).
- Warm-ups and closings: each lesson page has Welcome, During and Closing routines (Two-Word Whip Around, Greeting Frenzy, Fist to Five, Think-Pair-Share, Four Corners, Human Bar Graph, Agreement Fingers, Acting Challenge, Quick Draw, Speaker Roulette, Partner Rotation, Serve and Return, Bucket Ball, I Am Curious, One Thing I Learned, Next Time I Will, Time-Limit Relay, Learning Thermometer), filled in with that lesson's question and words, with timers and a big-screen view (`#l12-r-tps`). Adapted from the OTR Slide Template Menu (St. Croix River Education District, CC BY-NC-SA 4.0).
- Slides: your own Canva decks from `data/resources.js` (`DECKS`, and `SLIDE` for where each lesson starts). Lesson pages have an **Open my slides** button.
- `data/unitNN.js`: one file of games per unit. Add a lesson by copying a block in the same format.

## Lesson Planner link

Each lesson page has an **Add to my Lesson Planner** button. It opens the [Lesson Planner](https://cap136.github.io/LessonPlanner/) PATHS add-on with that lesson ready to add to a plan.

- `planner/paths-lessons.json` is the lesson list the planner reads (units, lessons, big questions, games, printables, read-alouds and links). **After adding or changing lessons, rebuild it:** `node tools/build-planner-feed.js . planner/paths-lessons.json`
- Using your own copy of the planner? Open this site once with `?planner=https://YOURNAME.github.io/LessonPlanner/` and the buttons remember it.

## Admin edit mode

- **Admin** button (bottom left) or add `#admin` to the address. First time: make a PIN.
- **Editing is on:** tap any words to rename them right there (Enter or tap off saves, Esc cancels). Unit, lesson and game names change everywhere they show. Drag the dotted grip to move unit tiles, lesson and activity cards, menu buttons and rows. Tap the eye to hide something (faded for you, gone for visitors; tap again to show).
- **Design:** colors, title and body fonts, corners, outlines, shadows, and each unit's color.
- **Settings:** GitHub key (so edits go live for every device and visitor), show or hide the Admin button, change PIN, lock this device, undo every edit.
- Edits save on the device right away and publish to `data/site.js` in this repo. Delete what's inside `window.YCH_SITE = {...}` to go back to the original. The code is `edit.js`.
- A copy of this site edits only itself (the repo comes from the address).

## Visuals

- **Visuals** tab (`#visuals`): the pages from the Canva deck "YMCA Visuals & Policy References" (space signs, staff and student sheets, ratio charts, OCCRRA tips). Each page (`#vis-music`, `#vis-ratio1`...) is one landscape letter sheet with a Print button.
- Every word, box and picture is a page-editor piece: turn on Edit page to retype, drag, resize, recolor, swap or delete it. Edits save to `data/pages.json`. More, Reset this page goes back to the starting version.
- **Folders:** New folder, tap a folder's name to rename it, drag a folder's button to reorder. Move a page by dragging its dots to another folder (or onto a folder button), or with its Folder menu. Deleting a folder keeps its pages under Not in a folder.
- **New page:** pick a starting layout (blank, sign, First / Then, choice board, picture schedule, cut-out cards, labels, checklist, chart) or tap Make a copy on any page. Layouts are the `tpl-` pages in `data/visuals.js`.
- **Print together (everyone):** Add to print on any pages, then set copies, order, and 1, 2, 4, 6 or 9 on a sheet. Admins can save the pile as a Print set, or put the pages all on one new editable page (up to 9).
- Folders, names, order and print sets save in `data/site.js` (`visuals`). A visitor's print pile stays on their device.
- Starting pages are in `data/visuals.js`, pictures in `data/pics/vis-*.png`, code in `visuals.js`. Names and birthdays are written by hand on the printed sheets, never typed on the site.

## Supplies

- **Supplies** tab (`#supplies`): one county-wide inventory by location, with search, categories, county totals per item, low-stock warnings, pictures, a spreadsheet download and a print list. Add an item, or Count a whole area from the School-Age Master Inventory names.
- **Requests** (`#supplies-requests`): ask for something new, or ask another site for what they have. Statuses: Waiting, Approved, Ordered, On the way, Got it, Not now. Got it adds the items to the right inventory and takes them off the giving site's.
- **Trade** (`#supplies-trade`): post what a site has or is looking for, make offers, agree, then It's been moved updates both counts.
- **Locations and settings** (`#supplies-setup`, coordinator code only): staff code, email for new requests, locations, history.
- Staff open it once per device with their name, location and the staff code. They change their own location's items; the coordinator can change everything. No children's names or information.
- Data lives in the "Y Care County Supplies" Google Sheet through `apps-script/supplies/Code.gs` (setup steps are at the top of that file). The web app link goes in `data/supplies.js`. Codes are in the sheet's Settings tab, never in this repo. Page code: `supplies.js`.

## Shopping list

- **Shopping list** tab (`#shopping`): what to buy, with stores, prices, links and the price for each one when packs can be compared. Search also covers the School-Age Master Inventory names and links to each store's own search.
- **My list** (`#shopping-list`): amounts, totals by store, check off, print, copy, and Send this list (a link that opens it on any device). The list stays on the device. In edit mode, Save this list for everyone.
- **Top stores** (`#shopping-stores`).
- Edit mode: tap names and prices to change them, drag items by the grip, change links and categories, add items and stores. Changing a price marks it checked today.
- Starting items and prices are in `data/shopping.js`; on-site changes save in `data/site.js` (`shopping`). Prices don't update on their own. Code: `shopping.js`.
- Supplies: items marked Running low have a Find it in a store button.

## Training

- **Training** (`#training`): what staff see, in sections. The button shows for visitors once something is on it.
- **Pull from Staff Training** (`#training-pull`, admin): reads the master site (https://cap136.github.io/staff-training/) live, including changes saved in its Page Edits sheet, and adds trainings, slideshows, videos, books and handouts here as links. Drafts are left out. "Update to match" brings over new names and links; names changed here are kept.
- **My shelf** (`#training-shelf`, admin): videos, links, files and notes in folders, with tags. It reads like a normal page; Organize (or edit mode) shows the editing. Put anything on the Training page from there.
- Saves in `data/site.js` (`training`). Visitors can't open the shelf, but this repo is public, so nothing private goes there. Code: `training.js`.

## Top bar tabs (Dec 16 2026, same as the Hiram Farm Hub)

- In edit mode, drag a tab to move it. Tap a tab, then tap it again, to rename it. The order and names are the same on every page, and a new name shows everywhere the tab is mentioned (`data-tn` in the code).
- Dragged tabs snap into place. The tabs sit in one row when they fit, or in even columns when they don't. The blue bars at each side set how wide the tab area is (double-click one to reset). Phones always use the full width.
- Order saves in `data/pages.json` under `_site` (`tabs`), and the tab area as `tabBox`. School Days Out uses its category name. `pe-editor.js` matches the Farm's, apart from the repo name, the storage prefix and category tabs.

## Connection

- **With kids** (`#connect`) and **Build community** (`#connect-community`): ideas with time and words to try, circle questions, search, print. Edit mode: change, drag, add, remove, Try this week, drafts. Starting content is in `data/connect.js`; changes save in `data/site.js` (`connect`).
- **Staff board** (`#connect-staff`): posts, thanks and replies between sites, with the same staff code as Supplies. **Just for me** (`#connect-mine`, admin): draft ideas, and private notes that need the coordinator code. Both save in the Supplies sheet (Posts and PrivateNotes tabs) and need `apps-script/supplies/Code.gs` v1.1 deployed. Code: `connect.js`.

## Drop and sort

- **Drop and sort** (`#drop`, admin): load or drop files, folders, pictures, links and notes now and sort them later. Each one gets a cover picture and a short description made from the file or link. Tap words to change them; drag the dots onto a folder button; tick several to move, tag or delete together.
- **Add** opens a menu: My computer, Google Drive, Dropbox, Link or note. Drive and Dropbox open their own file pickers (public ids in `data/drop.js`). To let another Google account use the Drive picker, add it under Google Auth Platform, Audience, Test users. Picked files come in as links; the originals are never moved or changed.
- **Dropbox** opens the Work folder first: browse or search every file name, tick, Add. "Look in all of Dropbox" opens Dropbox's own picker. The list is `data/work.enc`, locked with a code (AES) because this repo is public; the code stays in the browser (Settings shows it, type it once on another device). It is a copy of names, not the files, so it has to be rebuilt after changes in Dropbox: `tools/build-work-index.py`.
- **TPT links:** Work folder files that match a purchase (from the "TPT Collections → Canva Slideshows" sheet) get their TPT link and cover. Close matches ask first. Sharing a card with a TPT link publishes the TPT page, never the Dropbox file.
- **Link bank:** every web link from her sheets and other sites, in the same locked file. `BANK=<bank.json>` adds it to the index.
- **Share on the site:** open a card and pick a Training section to put it on the public Training page (name, description, small cover and link go in `data/site.js`). Take it off the same way. Files loaded from the computer have to be in Drive or Dropbox first.
- Nothing else on this page is saved in this public repo. It saves on the device, and, only if connected under Settings, to a private Google Sheet and Drive folder (`apps-script/drop/Code.gs`, setup steps at the top). The web app link goes in `data/drop.js`; the key is pasted on each device and never goes in this repo. Files over 25 MB stay on the device. Code: `drop.js`.

## Videos

- Any YouTube link on the site plays in a popup (`video.js`). Links copied from a Google search page while a video is open there work too. The popup has Open it on YouTube for videos that don't allow playing on other sites. Channel, playlist and search links still open YouTube.

## Director profiles (every copy)

Site directors can make a profile, Girls Hub style. No student information anywhere.

- **Director sign in** button in the top bar (shows once profiles are on). New people tap **Ask to join**; an admin lets them in and gets a one-time PIN to send; they pick their own PIN the first time.
- **My page** (`#me`): picture (crop and zoom), name, title, site, color and banner, About me, What I'm working on (tap to change, tap off to save). **My notes** are private (only that person sees them). **My lessons and week**: the star button at the top of any lesson, game or unit page saves it; drag saved lessons onto Mon to Fri.
- **Settings follow you:** Adapt choices, answer ways, scores and other site settings save to the profile and come back on any device you sign in on.
- **Directors** (`#directors`): share ideas, wins, questions and pictures with the other directors on that copy, link a saved lesson, reply, say thanks. See who's here and open anyone's page.
- **Admin** (`#dir-admin`, owners and admins): join requests, people (roles, New PIN, Remove), posts waiting, settings (title, welcome line, join code, approve posts first).
- **Every copy (main site owner):** add each copy's web app link and Owner key under Admin, Every copy of this site, then **Manage directors** on that copy from here. Each copy also has its own owner and admins.

### Turn it on for a copy

1. Make a Google Sheet (for example "LPYCare Directors"), Extensions, Apps Script, paste `apps-script/Code.gs`, run `setup()` once.
2. Deploy, New deployment, Web app, Execute as Me, Who has access Anyone. Copy the link.
3. On the copy's site: Admin, Settings, Director profiles, paste the link, Turn on profiles.
4. Sign in as Owner with PIN 1234 and pick a new PIN. The Owner key for the main ycarehub is in the sheet's Settings tab.

## Calendar (`#calendar`)

School and Y Care dates in one month view. Built-in dates are in `data/calendar.js` (Lake Local's board-approved 2026-2027 calendar and the Y's closed days). Lake Primary's own events are in LPYCare's `data/school-feed.js`, refreshed daily by `.github/workflows/school-calendar.yml` there. Admin adds and changes dates on the page; they save in `data/site.js` (`calendar`).

## Print room (`#print`)

Coworkers type a PIN and print what it opens. PINs can be for a room or person, or for one card, and a device can be remembered for 180 days. PINs live in the private sheet; `apps-script/drop/Code.gs` (v1.1) checks them and sends the file. The site never holds a PIN or a file. Off until that web app is set up and its link is in `data/drop.js` (`api`).

## Roles
The Roles chart (`roles.js`, `roles.css`) is drawn from the tables in its Settings popup: Positions, People and Locations. Tap Settings and type the admin PIN. Tap a cell to change it; tapping off saves to the "Roles and Positions (all sites)" sheet. Rows copied from Google Sheets paste in. Locations are kept in the sheet's Roles tab as rows whose parent is `__location`. Script: `apps-script/roles/Code.gs` (unchanged by v2.0).

## Tab categories
The top bar shows categories; tapping one opens a row with its pages. The starting set is `window.YCH_TABS` in `index.html`. With Edit page on: drag a page onto another category, drag it up to the bar to make it its own tab, tap an open category to rename or remove it, or tap + Category. Changes are saved in `data/pages.json` under `_site` as `groups` and `top`.

## Supply stickers (NFC and QR)
Supplies > Stickers (`tags.js`, `#supplies-tags`) has a practice demo, step-by-step directions and a label maker. A sticker only holds a link: `#supplies-t-ITEMID` opens one item, `#supplies-b-SITE~SPOT` opens everything kept in one spot. Taps save through the same sheet and staff code as the Supplies tab; no script change was needed. IDs starting with `demo` are practice and stay on that device. QR codes are made on the device by `qr.js`.
For anything that isn't supplies: the Tap Tags Template sheet, script in `apps-script/tap-tags/Code.gs`.

## All sites: owner and site coordinators

Each location has its own site. You look after all of them from **My space > All sites** (`#sites`, admin only). It asks for the owner code from the Settings tab of the private **Y Care Sites** sheet.

- **View and edit:** see a site as a visitor or a coordinator, or edit it yourself (saved as you, no GitHub key needed).
- **Changes:** who, when, before and after, and Undo. **Waiting for me:** changes to pages you control. **Coordinators:** add someone, one-time PIN, pause, remove. **Settings:** pages you control, send the basics from ycarehub, add a site.
- Coordinators sign in on their own site and can change only that site. Their edits go to `apps-script/sites/Code.gs`, which publishes them. The GitHub key is only in that script's properties (`GH_TOKEN`), never in this repo, the sheet or a browser.
- Files: `owner.js` (this tab), `coord.js` (loaded by every location site from here), `data/sites-api.js` (the web app link; empty = off everywhere). `edit.js` and `pe-editor.js` have small hooks named `CO()`.
- A new location's site: copy LPYCare, and keep the two script lines for `sites-api.js` and `coord.js` in its `index.html` before `edit.js`. Then add it under All sites > Settings.
- Commit messages never include a coordinator's name, because the repos are public.
