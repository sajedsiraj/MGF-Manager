# Staff app

Shifts, clocking in, responsibilities, tasks and stock checks for the team. Runs on Cloudflare as `mgf-staff`, with its own private database. Names, hours, pay and PINs live only in that database, never in this repository.

- `src/worker.js`: the server. It decides what each person may see and do.
- `public/`: the screens.
- `schema.sql`: the database tables.
- `npm test`: checks the server's rules. `node test/ui.cjs` drives the screens against `wrangler dev`.
- `wrangler deploy` puts a new version live. The `PIN_KEY` secret is stored on Cloudflare. If it is lost, everyone has to pick a new PIN.
