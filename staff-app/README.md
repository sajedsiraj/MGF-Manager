# My Grill Friend app

One app with one front page. The logo plays, people sign up or sign in, and who they are decides what opens. Runs on Cloudflare as `mgf-staff`, with its own private database.

- **Staff** get the bare minimum: clock in and out, their own shifts, hours and tasks, the stock list, and a till count. They can ask for a time to be fixed or for time off, and a manager answers. They are never sent anyone else's details, hours, pay, sales or till amounts.
- **Managers** get everything: sales, costs, till and planning (`public/manage/`), plus shifts, tasks, stock and the team.
- **The shop phone or tablet** can only clock people in and out with their PIN.

Signing up only asks. A manager has to let each person in.

A phone stays signed in for 400 days from the last time it was used. Signing out keeps the phone known, so a PIN gets back in. A work day runs from 4am to 4am, so late shifts and daily tasks don't roll over at midnight.

Checklists (opening, prep, if low, closing) hold daily jobs under headings, and everyone shares the same ticks. From 8pm the closing ones come first. Jobs on an "if low" list never count as left to do.

- `src/worker.js`: the server. It decides what each person may see and do.
- `public/`: the front page, staff screens and team screens. `public/manage/` is only handed to managers.
- `src/push.js`: reminders. The message sent through Apple and Google is empty; the phone asks our server what it says. A job every 10 minutes sends the shift and clock-out ones.
- `public/opening.js`: the logo animation, shared by both sides.
- `public/motion.js` and `motion.css`: how things move, shared by both sides. `public/groups.js`: the stock groups and their order.
- `schema.sql`: the database tables.
- `../tools/private.py`: puts numbers and lists into the private store.
- `npm test` checks the server's rules. `node test/ui.cjs`, `node test/asks.cjs`, `node test/lists.cjs`, `node test/feel.cjs`, `node test/pay.cjs` and `node test/clock.cjs` walk through the app against `wrangler dev`.
- `wrangler deploy` puts a new version live. The `PIN_KEY` secret is stored on Cloudflare. If it is lost, everyone has to pick a new PIN. `PUSH_KEY` is the reminders key. If it is lost, people have to turn reminders on again.

Names, hours, pay, PINs and business figures live only in the database. Don't put them in these files.
