# My Grill Friend app

One app with one front page. The logo plays, people sign up or sign in, and who they are decides what opens. Runs on Cloudflare as `mgf-staff`, with its own private database.

- **Staff** get the bare minimum: clock in and out, their own shifts and tasks, the stock list, and a till count. They are never sent anyone else's details, hours, pay, sales or till amounts.
- **Managers** get everything: sales, costs, till and planning (`public/manage/`), plus shifts, tasks, stock and the team.
- **The shop phone or tablet** can only clock people in and out with their PIN.

Signing up only asks. A manager has to let each person in.

- `src/worker.js`: the server. It decides what each person may see and do.
- `public/`: the front page, staff screens and team screens. `public/manage/` is only handed to managers.
- `schema.sql`: the database tables.
- `../tools/private.py`: puts numbers and lists into the private store.
- `npm test` checks the server's rules. `node test/ui.cjs` walks through the app against `wrangler dev`.
- `wrangler deploy` puts a new version live. The `PIN_KEY` secret is stored on Cloudflare. If it is lost, everyone has to pick a new PIN.

Names, hours, pay, PINs and business figures live only in the database. Don't put them in these files.
