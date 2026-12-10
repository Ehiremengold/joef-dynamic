-- Subject teachers, and term results released to pupils.
--
-- 1. Each subject a class takes can have a subject teacher. They enter that
--    subject's term scores for the class (typed in, or sent from a portal
--    test); a class teacher keeps attendance, report-card comments and their
--    class's records. Admins assign subject teachers in the Classes tab.
--    Removing a teacher's account leaves the subject unassigned.
--
-- 2. A term's results can be released to pupils, who then see and download
--    that term's report sheet (and their session report) when they sign in
--    with their admission number and PIN. Until an admin releases a term,
--    pupils don't see its marks, so half-entered marks are never shown.
--
-- Run after 0001-0022.

alter table public.class_subjects
  add column if not exists teacher_id uuid references public.staff (id) on delete set null;
create index if not exists class_subjects_teacher_idx on public.class_subjects (teacher_id);

alter table public.terms
  add column if not exists results_released boolean not null default false;
