-- Shuffling answer options is the teacher's choice, test by test.
--
-- 0024 turned option shuffling on for every test. It is now off unless a
-- teacher turns it on (the pencil button on a test: "Shuffle the answer
-- options for each pupil"). Question shuffling is unchanged: on for tests
-- created from now on, off for older ones, and a switch on each test.
--
-- Every test is set back to off here. That is safe because the code that
-- shuffles, and the switch itself, weren't live yet: no teacher has chosen
-- it and no pupil has seen shuffled options.
--
-- Run after 0001-0024.

alter table public.exams alter column shuffle_options set default false;
update public.exams set shuffle_options = false where shuffle_options;
