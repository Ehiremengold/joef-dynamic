-- Making portal tests harder to cheat on, and leaving a trail when someone tries.
--
-- 1. Leaving the test is recorded. Using another app or tab during a test
--    (an AI chat, a search, a message) means leaving it, so each sitting
--    counts how often the pupil left and how long they were away. The counts
--    only ever go up, and are kept with the result, with when the pupil
--    started (so the time they took can be seen too).
--
-- 2. Questions and answer options can be shuffled for each pupil, so
--    classmates can't share "number 12 is B". Each test has its own
--    settings. Options are shuffled on every test from now on (an option
--    such as "All of the above" keeps every option of that question in
--    place). Question order is shuffled on tests created from now on;
--    existing tests keep their order, as some refer to a passage or to
--    earlier questions: a teacher can turn it on for any test.
--
-- Copying and printing from the test screen are blocked in the browser;
-- that needs nothing here.
--
-- Run after 0001-0023.

alter table public.attempt_sessions
  add column if not exists left_count int not null default 0 check (left_count >= 0),
  add column if not exists away_seconds int not null default 0 check (away_seconds >= 0);

-- Null on results from before this migration: nothing was recorded then.
alter table public.attempts
  add column if not exists started_at timestamptz,
  add column if not exists left_count int,
  add column if not exists away_seconds int;

alter table public.exams
  add column if not exists shuffle_options boolean not null default true,
  add column if not exists shuffle_questions boolean not null default false;
-- Existing tests keep their question order; new ones shuffle unless turned off.
alter table public.exams alter column shuffle_questions set default true;
