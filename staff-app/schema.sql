CREATE TABLE IF NOT EXISTS people (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('staff','manager')), pin TEXT, salt TEXT, rate REAL, rate_sat REAL, rate_sun REAL, active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, person_id TEXT, kind TEXT NOT NULL CHECK (kind IN ('phone','shop')), label TEXT, created INTEGER NOT NULL, seen INTEGER NOT NULL, locked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS invites (hash TEXT PRIMARY KEY, person_id TEXT, kind TEXT NOT NULL, expires INTEGER NOT NULL, uses INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (k TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS attempts_k ON attempts (k, at);
CREATE TABLE IF NOT EXISTS shifts (id TEXT PRIMARY KEY, person_id TEXT NOT NULL, date TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, note TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS shifts_date ON shifts (date);
CREATE TABLE IF NOT EXISTS punches (id TEXT PRIMARY KEY, person_id TEXT NOT NULL, in_at INTEGER NOT NULL, out_at INTEGER, brk_at INTEGER, brk_min INTEGER NOT NULL DEFAULT 0, in_via TEXT NOT NULL, out_via TEXT, in_where TEXT, out_where TEXT, in_dist INTEGER, out_dist INTEGER, note TEXT NOT NULL DEFAULT '', missing INTEGER NOT NULL DEFAULT 0, removed INTEGER NOT NULL DEFAULT 0, edited_by TEXT, edited_at INTEGER);
CREATE INDEX IF NOT EXISTS punches_in ON punches (in_at);
-- Nobody can be clocked in twice at once, even if two taps arrive together.
CREATE UNIQUE INDEX IF NOT EXISTS punches_open ON punches (person_id) WHERE out_at IS NULL AND missing = 0 AND removed = 0;
CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL CHECK (kind IN ('duty','daily','weekly')), weekday INTEGER, person_id TEXT, active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, list_id TEXT, part TEXT NOT NULL DEFAULT '');
-- Checklists. A daily task with a list_id belongs to one, under the heading in `part`. The jobs on a 'need' list are only done when something runs low, so they never count as left to do.
CREATE TABLE IF NOT EXISTS lists (id TEXT PRIMARY KEY, name TEXT NOT NULL, at TEXT NOT NULL CHECK (at IN ('open','prep','need','close')), tip TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ticks (task_id TEXT NOT NULL, period TEXT NOT NULL, person_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (task_id, period));
CREATE TABLE IF NOT EXISTS stock (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL DEFAULT '', state TEXT, at INTEGER, person_id TEXT, active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS stock_log (stock_id TEXT NOT NULL, state TEXT NOT NULL, person_id TEXT, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS log (at INTEGER NOT NULL, person_id TEXT, what TEXT NOT NULL);
-- People who have signed up and are waiting for a manager to let them in.
CREATE TABLE IF NOT EXISTS requests (hash TEXT PRIMARY KEY, id TEXT NOT NULL UNIQUE, name TEXT NOT NULL, pin TEXT NOT NULL, salt TEXT NOT NULL, num TEXT NOT NULL, device TEXT, at INTEGER NOT NULL);
-- The managers' side: sales, costs, till, planning. One row per list, with the last copies kept in case something goes wrong.
CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY, data TEXT NOT NULL, ver INTEGER NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS files_old (path TEXT NOT NULL, data TEXT NOT NULL, ver INTEGER NOT NULL, at INTEGER NOT NULL, person_id TEXT);
CREATE INDEX IF NOT EXISTS files_old_p ON files_old (path, ver);
-- Times staff have asked a manager to fix or add. Nothing changes until a manager says yes.
CREATE TABLE IF NOT EXISTS fixes (id TEXT PRIMARY KEY, person_id TEXT NOT NULL, punch_id TEXT, date TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, brk INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
-- Days people can't work.
CREATE TABLE IF NOT EXISTS away (id TEXT PRIMARY KEY, person_id TEXT NOT NULL, start TEXT NOT NULL, end TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT 'asked' CHECK (state IN ('asked','ok','no')), at INTEGER NOT NULL, answered_by TEXT);
CREATE INDEX IF NOT EXISTS away_end ON away (end);
-- Weeks of hours a manager has signed off. Changing the hours afterwards takes the sign-off away.
CREATE TABLE IF NOT EXISTS approvals (person_id TEXT NOT NULL, week TEXT NOT NULL, by_id TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (person_id, week));
-- Phones that want reminders, what to tell them, and what has already been sent.
CREATE TABLE IF NOT EXISTS push (hash TEXT PRIMARY KEY, person_id TEXT NOT NULL, endpoint TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS nudges (hash TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL, url TEXT NOT NULL, at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sent (k TEXT PRIMARY KEY, at INTEGER NOT NULL);
-- What people have been paid, and up to which day. Only managers ever get this.
CREATE TABLE IF NOT EXISTS pays (id TEXT PRIMARY KEY, person_id TEXT NOT NULL, amount REAL NOT NULL, upto TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL, by_id TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS pays_person ON pays (person_id, upto);
