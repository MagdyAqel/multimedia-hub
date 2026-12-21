-- =============================================================================
-- Database tests: RLS, privileges, answer-key protection, server-side grading,
-- deadlines, admin RPCs and storage policies.
-- Each assertion prints "ok - …"; the first failure aborts the run.
-- =============================================================================
\set QUIET on
set client_min_messages = notice;

-- ---------------------------------------------------------------------------
-- Test helpers (security invoker: run with the caller's role)
-- ---------------------------------------------------------------------------
create schema if not exists tests;
grant usage on schema tests to public;

create or replace function tests.ok(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

create or replace function tests.throws(stmt text, expected text, msg text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if expected is not null and position(expected in sqlerrm) = 0 then
      raise exception 'FAIL: % (unexpected error: %)', msg, sqlerrm;
    end if;
    raise notice 'ok - %', msg;
    return;
  end;
  raise exception 'FAIL: % (no error raised)', msg;
end $$;

create or replace function tests.as_user(p_uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
$$;
grant execute on all functions in schema tests to public;

select tests.ok(
  not exists (
    select 1 from pg_catalog.pg_class relation
    join pg_catalog.pg_namespace namespace on namespace.oid = relation.relnamespace
    where namespace.nspname = 'public' and relation.relkind in ('r', 'p')
      and not relation.relrowsecurity
  ),
  'every public application table has row-level security enabled'
);


-- ---------------------------------------------------------------------------
-- Fixtures: three users (created as superuser, like Supabase Auth would)
-- ---------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000001', 'admin@example.test',   '{"full_name":"Admin User"}'),
  ('a0000000-0000-4000-8000-000000000002', 'student1@example.test','{"full_name":"Student One","locale":"en"}'),
  ('a0000000-0000-4000-8000-000000000003', 'student2@example.test','{}');

select tests.ok((select count(*) from public.profiles) = 3, 'signup trigger creates profiles');
select tests.ok((select role from public.profiles where id = 'a0000000-0000-4000-8000-000000000002') = 'student',
                'new users default to the student role');
select tests.ok((select preferred_locale from public.profiles where id = 'a0000000-0000-4000-8000-000000000002') = 'en',
                'locale from signup metadata is stored');
update public.profiles set role = 'admin' where id = 'a0000000-0000-4000-8000-000000000001';

\set admin    '''a0000000-0000-4000-8000-000000000001'''
\set student1 '''a0000000-0000-4000-8000-000000000002'''
\set student2 '''a0000000-0000-4000-8000-000000000003'''
\set quiz1    '''d3000000-0000-4000-8000-000000000001'''
\set quiz2    '''d3000000-0000-4000-8000-000000000002'''

-- Storage fixtures: one file attached to a published resource, one to a draft, one orphan.
insert into storage.objects (bucket_id, name) values
  ('course-files', 'courses/x/published.pdf'),
  ('course-files', 'courses/x/draft.pdf'),
  ('course-files', 'courses/x/orphan.pdf');
insert into public.resources (course_id, kind, title_en, title_ar, file_path, is_published) values
  ('d0000000-0000-4000-8000-000000000001', 'lecture', 'Pub file', 'Pub file', 'courses/x/published.pdf', true),
  ('d0000000-0000-4000-8000-000000000001', 'lecture', 'Draft file', 'Draft file', 'courses/x/draft.pdf', false);

-- A draft quiz (published course, unpublished quiz)
insert into public.quizzes (id, course_id, title_en, title_ar, is_published)
values ('e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Draft quiz', 'Draft quiz', false);
insert into public.questions (id, quiz_id, type, prompt) values
  ('e1000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'true_false', 'Draft question');
insert into public.question_options (question_id, label, is_correct) values
  ('e1000000-0000-4000-8000-000000000001', 'True', true),
  ('e1000000-0000-4000-8000-000000000001', 'False', false);

-- Unattached and draft media remain private even with a known object name.
insert into storage.objects (bucket_id, name) values
  ('question-media', 'ae000000-0000-4000-8000-000000000001.png'),
  ('question-media', 'ae000000-0000-4000-8000-000000000002.png'),
  ('question-media', 'ae000000-0000-4000-8000-000000000003.png');
update public.questions set image_path = 'ae000000-0000-4000-8000-000000000001.png'
where id = 'd4000000-0000-4000-8000-000000000001';
update public.questions set image_path = 'ae000000-0000-4000-8000-000000000002.png'
where id = 'e1000000-0000-4000-8000-000000000001';

select tests.ok(
  (select count(*) from pg_indexes
   where schemaname = 'public' and tablename = 'resources'
     and indexname in ('resources_title_en_trgm_idx', 'resources_title_ar_trgm_idx', 'resources_description_trgm_idx')
     and indexdef like '%USING gin (%gin_trgm_ops)%') = 3,
  'resource search has trigram indexes on both titles and description'
);

-- ===========================================================================
-- 1. Anonymous visitors
-- ===========================================================================
select tests.as_user(null);
set role anon;
select tests.ok((select count(*) from public.courses) = 4, 'anon sees only the 4 published courses');
select tests.ok((select count(*) from public.academic_years) = 4, 'anon can read academic years');
select tests.ok(not exists (select 1 from public.resources where not is_published), 'anon never sees draft resources');
select tests.ok(not exists (select 1 from storage.objects where bucket_id = 'question-media'), 'anonymous users cannot see question media');
select tests.ok(
  (select count(*) from public.resources where title_en ilike '%sampling%' or title_ar ilike '%العينات%') > 0,
  'substring search works on the published catalogue'
);
select tests.ok(
  not exists (select 1 from public.resources where title_en ilike '%draft%' or description ilike '%draft%'),
  'resource search cannot match unpublished resources'
);
select tests.ok(not exists (select 1 from public.quizzes where not is_published), 'anon never sees draft quizzes');
select tests.throws('select * from public.get_my_progress()', 'permission denied', 'anonymous visitors cannot read progress');
select tests.throws('select * from public.questions', 'permission denied', 'anon cannot read questions');
select tests.throws('select * from public.question_options', 'permission denied', 'anon cannot read answer options');
select tests.throws('select * from public.profiles', 'permission denied', 'anon cannot read profiles');
select tests.throws('select * from public.quiz_attempts', 'permission denied', 'anon cannot read attempts');
select tests.throws($$select public.start_quiz_attempt('d3000000-0000-4000-8000-000000000001', 'exam')$$,
                    'permission denied', 'anon cannot start a quiz');
select tests.throws($$insert into public.courses (code, title_en, title_ar, year_id, semester) values ('X1','xx','xx',1,1)$$,
                    'permission denied', 'anon cannot create courses');
select tests.ok((select count(*) from storage.objects) = 0, 'anon cannot see any stored file');
reset role;

-- ===========================================================================
-- 2. Student: profile, catalogue and answer-key protection
-- ===========================================================================
select tests.as_user(:student1);
set role authenticated;
select tests.throws(
  $$select * from public.admin_quiz_question_stats('d3000000-0000-4000-8000-000000000001')$$,
  'FORBIDDEN', 'students cannot read question analytics'
);
select tests.throws(
  $$select public.admin_duplicate_quiz('d3000000-0000-4000-8000-000000000001')$$,
  'FORBIDDEN', 'students cannot duplicate quizzes'
);
select tests.throws(
  $$select public.admin_move_item('questions', 'd4000000-0000-4000-8000-000000000001', 1)$$,
  'FORBIDDEN', 'students cannot reorder the question bank'
);
select tests.ok((select count(*) from public.profiles) = 1, 'student sees only their own profile');
select tests.throws($$update public.profiles set role = 'admin' where id = auth.uid()$$,
                    'permission denied', 'student cannot promote themselves to admin');
update public.profiles set full_name = 'Renamed Student' where id = auth.uid();
select tests.ok((select full_name from public.profiles where id = auth.uid()) = 'Renamed Student',
                'student can update their display name');
select tests.ok((select count(*) from public.questions) = 0, 'student cannot read questions directly');
select tests.ok((select count(*) from public.question_options) = 0, 'student cannot read the answer key directly');
select tests.ok((select count(*) from public.courses) = 4, 'student sees only published courses');
select tests.ok(not exists (select 1 from public.chapters c join public.courses co on co.id = c.course_id where not co.is_published),
                'student sees no chapters of unpublished courses');
select tests.throws($$insert into public.courses (code, title_en, title_ar, year_id, semester) values ('X1','xx','xx',1,1)$$,
                    'row-level security', 'student cannot create courses');
select tests.throws($$select public.admin_save_question('d3000000-0000-4000-8000-000000000001', '{"type":"true_false","prompt":"x","options":[{"label":"a","is_correct":true},{"label":"b"}]}')$$,
                    'FORBIDDEN', 'student cannot create questions');
select tests.throws($$select public.import_questions('d3000000-0000-4000-8000-000000000001', '[]')$$,
                    'FORBIDDEN', 'student cannot import questions');
select tests.throws($$select public.set_user_role('a0000000-0000-4000-8000-000000000002', 'admin')$$,
                    'FORBIDDEN', 'student cannot change roles');
select tests.throws($$select public.start_quiz_attempt('e0000000-0000-4000-8000-000000000001', 'practice')$$,
                    'QUIZ_NOT_AVAILABLE', 'student cannot start an unpublished quiz');
select tests.ok((select question_count from public.quiz_question_counts(array['d3000000-0000-4000-8000-000000000001'::uuid])) = 5,
                'question counts are available for published quizzes');
select tests.ok(not exists (select 1 from public.quiz_question_counts(array['e0000000-0000-4000-8000-000000000001'::uuid])),
                'question counts are hidden for draft quizzes');

select tests.ok(
  (select array_agg(name) from storage.objects where bucket_id = 'question-media')
    = array['ae000000-0000-4000-8000-000000000001.png'],
  'students see only question media attached to published quiz questions'
);
select tests.throws(
  $$insert into storage.objects (bucket_id, name) values ('question-media', 'ae000000-0000-4000-8000-000000000004.png')$$,
  'row-level security', 'students cannot write question media'
);

-- Storage
select tests.ok((select count(*) from storage.objects where bucket_id = 'course-files') = 1, 'student can read only files of published resources');
select tests.ok((select name from storage.objects where bucket_id = 'course-files') = 'courses/x/published.pdf', 'the readable file is the published one');
select tests.throws($$insert into storage.objects (bucket_id, name) values ('course-files', 'courses/x/evil.pdf')$$,
                    'row-level security', 'student cannot upload files');

-- ===========================================================================
-- 3. Exam mode: no key leaked, answers hidden until graded, server grading
-- ===========================================================================
select public.start_quiz_attempt(:quiz1, 'exam') as payload \gset
select (:'payload'::jsonb ->> 'attempt_id') as exam_attempt \gset

select tests.ok(jsonb_array_length(:'payload'::jsonb -> 'questions') = 5, 'exam payload contains all 5 questions');
select tests.ok(
  not exists (select 1 from public.get_attempt_question_media(:'exam_attempt', 'e1000000-0000-4000-8000-000000000001')),
  'the image RPC returns no rows for questions outside the attempt'
);
select tests.ok(position('is_correct' in :'payload') = 0, 'exam payload does not contain the answer key');
select tests.ok(position('explanation' in :'payload') = 0, 'exam payload does not contain explanations');
select tests.ok(position('Nyquist: fs' in :'payload') = 0, 'explanation text is not leaked');
select tests.ok((:'payload'::jsonb ->> 'deadline_at') is not null, 'exam attempt has a deadline');

select tests.ok((select public.start_quiz_attempt(:quiz1, 'exam') ->> 'attempt_id') = :'exam_attempt',
                'restarting an unfinished exam resumes the same attempt');

-- Answer: Q1 correct (Video), Q2 correct (True), Q3 wrong (255), Q4 left blank, Q5 correct (2 points)
select public.answer_question(:'exam_attempt', 'd4000000-0000-4000-8000-000000000001', 'd5000000-0000-4000-8000-000000000001') as r \gset
select tests.ok(not ((:'r')::jsonb ? 'is_correct'), 'exam answers do not reveal correctness');
-- change answer (allowed in exam mode)
select public.answer_question(:'exam_attempt', 'd4000000-0000-4000-8000-000000000001', 'd5000000-0000-4000-8000-000000000003');
select public.answer_question(:'exam_attempt', 'd4000000-0000-4000-8000-000000000002', 'd5000000-0000-4000-8000-000000000005');
select public.answer_question(:'exam_attempt', 'd4000000-0000-4000-8000-000000000003', 'd5000000-0000-4000-8000-000000000008');
select public.answer_question(:'exam_attempt', 'd4000000-0000-4000-8000-000000000005', 'd5000000-0000-4000-8000-000000000013');

select tests.ok((select count(*) from public.attempt_answers where attempt_id = :'exam_attempt') = 4, 'answers are saved progressively');
select tests.ok((select bool_and(is_correct is null) from public.attempt_answers where attempt_id = :'exam_attempt'),
                'stored exam answers carry no correctness before submission');
select tests.throws(format($$select public.answer_question(%L, 'd4000000-0000-4000-8000-000000000001', 'd5000000-0000-4000-8000-000000000005')$$, :'exam_attempt'),
                    'INVALID_OPTION', 'an option from another question is rejected');
select tests.throws(format($$select public.answer_question(%L, 'd4000000-0000-4000-8000-000000000011', 'd5000000-0000-4000-8000-000000000022')$$, :'exam_attempt'),
                    'QUESTION_NOT_IN_ATTEMPT', 'a question outside the attempt is rejected');
select tests.throws(format($$select public.get_attempt_review(%L)$$, :'exam_attempt'),
                    'ATTEMPT_NOT_SUBMITTED', 'review is unavailable before submission');

select public.submit_quiz_attempt(:'exam_attempt') as summary \gset
select tests.ok((:'summary'::jsonb ->> 'score')::int = 4, 'server grading: score = 1 + 1 + 2 = 4');
select tests.ok((:'summary'::jsonb ->> 'max_score')::int = 6, 'server grading: max score = 6');
select tests.ok((:'summary'::jsonb ->> 'correct_count')::int = 3, 'server grading: 3 correct answers');
select tests.ok((:'summary'::jsonb ->> 'status') = 'submitted', 'attempt is submitted');
select tests.ok((select public.submit_quiz_attempt(:'exam_attempt') ->> 'score')::int = 4, 'submission is idempotent');
select tests.throws(format($$select public.answer_question(%L, 'd4000000-0000-4000-8000-000000000004', 'd5000000-0000-4000-8000-000000000012')$$, :'exam_attempt'),
                    'ATTEMPT_CLOSED', 'cannot answer after submission');

select public.get_attempt_review(:'exam_attempt') as review \gset
select tests.ok(position('is_correct' in :'review') > 0, 'review reveals the answer key after submission');
select tests.ok((select count(*) from jsonb_array_elements(:'review'::jsonb -> 'questions') q where (q ->> 'is_correct')::boolean) = 3,
                'review marks 3 questions correct');

-- ===========================================================================
-- 4. Another student cannot touch this attempt
-- ===========================================================================
select tests.as_user(:student2);
select tests.ok((select count(*) from public.quiz_attempts) = 0, 'students cannot list other students'' attempts');
select tests.ok((select count(*) from public.attempt_answers) = 0, 'students cannot read other students'' answers');
select tests.throws(format($$select public.get_attempt_review(%L)$$, :'exam_attempt'), 'ATTEMPT_NOT_FOUND', 'cannot review someone else''s attempt');
select tests.throws(format($$select public.get_attempt(%L)$$, :'exam_attempt'), 'ATTEMPT_NOT_FOUND', 'cannot open someone else''s attempt');
select tests.throws(format($$select public.submit_quiz_attempt(%L)$$, :'exam_attempt'), 'ATTEMPT_NOT_FOUND', 'cannot submit someone else''s attempt');
select tests.ok((select count(*) from public.profiles) = 1, 'student2 sees only their own profile');

-- ===========================================================================
-- 5. Practice mode: immediate feedback, first answer is locked
-- ===========================================================================
select tests.as_user(:student1);
select public.start_quiz_attempt(:quiz1, 'practice') ->> 'attempt_id' as practice_attempt \gset
select public.answer_question(:'practice_attempt', 'd4000000-0000-4000-8000-000000000004', 'd5000000-0000-4000-8000-000000000011') as fb \gset
select tests.ok((:'fb'::jsonb ->> 'is_correct')::boolean = false, 'practice feedback: wrong answer detected');
select tests.ok((:'fb'::jsonb ->> 'correct_option_id') = 'd5000000-0000-4000-8000-000000000012', 'practice feedback reveals the correct option');
select tests.ok(length(:'fb'::jsonb ->> 'explanation') > 0, 'practice feedback includes the explanation');
select public.answer_question(:'practice_attempt', 'd4000000-0000-4000-8000-000000000004', 'd5000000-0000-4000-8000-000000000012') as fb2 \gset
select tests.ok((:'fb2'::jsonb ->> 'locked')::boolean and (:'fb2'::jsonb ->> 'is_correct')::boolean = false,
                'practice answers cannot be changed after feedback');
select tests.ok(jsonb_path_exists(public.get_attempt(:'practice_attempt'), '$.questions[*].feedback.is_correct'),
                'resuming a practice attempt restores feedback for answered questions');

-- Mistakes review & practice
select tests.ok(exists (select 1 from jsonb_array_elements(public.get_incorrect_answers()) e
                        where e ->> 'id' = 'd4000000-0000-4000-8000-000000000004'),
                'incorrect-answer review lists the wrong practice answer');
select tests.ok(exists (select 1 from jsonb_array_elements(public.get_incorrect_answers()) e
                        where e ->> 'id' = 'd4000000-0000-4000-8000-000000000003'),
                'incorrect-answer review lists the wrong exam answer');
select tests.ok(jsonb_array_length(public.start_mistakes_practice(:quiz1) -> 'questions') = 2,
                'mistakes practice contains exactly the wrongly answered questions');

-- Bookmarks
insert into public.question_bookmarks (user_id, question_id) values (auth.uid(), 'd4000000-0000-4000-8000-000000000004');
insert into public.question_bookmarks (user_id, question_id) values (auth.uid(), 'd4000000-0000-4000-8000-000000000011');
select tests.throws($$insert into public.question_bookmarks (user_id, question_id) values (auth.uid(), 'e1000000-0000-4000-8000-000000000001')$$,
                    'row-level security', 'cannot bookmark a question of an unpublished quiz');
select tests.throws($$insert into public.question_bookmarks (user_id, question_id) values ('a0000000-0000-4000-8000-000000000003', 'd4000000-0000-4000-8000-000000000001')$$,
                    'row-level security', 'cannot create bookmarks for another user');
select public.get_bookmarked_questions() as bm \gset
select tests.ok(jsonb_array_length(:'bm'::jsonb) = 2, 'bookmarked questions are listed');
select tests.ok((select (e ->> 'revealed')::boolean from jsonb_array_elements(:'bm'::jsonb) e
                  where e ->> 'id' = 'd4000000-0000-4000-8000-000000000004'), 'answered bookmark reveals its key');
select tests.ok((select not (e ->> 'revealed')::boolean and position('is_correct": true' in e::text) = 0
                   from jsonb_array_elements(:'bm'::jsonb) e
                  where e ->> 'id' = 'd4000000-0000-4000-8000-000000000011'), 'unanswered bookmark keeps its key hidden');

-- Resource progress & bookmarks
insert into public.resource_progress (user_id, resource_id) values (auth.uid(), 'd2000000-0000-4000-8000-000000000001');
insert into public.resource_bookmarks (user_id, resource_id) values (auth.uid(), 'd2000000-0000-4000-8000-000000000001');
select tests.throws($$insert into public.resource_progress (user_id, resource_id) values (auth.uid(), 'd2000000-0000-4000-8000-000000000008')$$,
                    'row-level security', 'cannot track progress on a draft resource');

select tests.ok(
  (select done = 1 and total = (select count(*) from public.resources where course_id = p.course_id)
   from public.get_my_progress() p where p.course_id = 'd0000000-0000-4000-8000-000000000001'),
  'progress counts the caller’s completions and only visible resources'
);
select tests.as_user(:student2);
select tests.ok(
  not exists (select 1 from public.get_my_progress() where done > 0),
  'progress excludes completions belonging to another account'
);
select tests.as_user(:student1);

-- ===========================================================================
-- 6. Randomized subset quiz
-- ===========================================================================
select tests.ok(jsonb_array_length(public.start_quiz_attempt(:quiz2, 'practice') -> 'questions') = 4,
                'randomized quiz draws 4 questions from a bank of 6');

-- ===========================================================================
-- 7. Deadline enforcement
-- ===========================================================================
select public.start_quiz_attempt(:quiz2, 'exam') ->> 'attempt_id' as late_attempt \gset
reset role;
update public.quiz_attempts set deadline_at = now() - interval '5 minutes' where id = :'late_attempt';
set role authenticated;
select tests.throws(format($$select public.answer_question(%L, 'd4000000-0000-4000-8000-000000000012', 'd5000000-0000-4000-8000-000000000024')$$, :'late_attempt'),
                    'TIME_UP', 'answers after the deadline are rejected');
select tests.ok((public.get_attempt(:'late_attempt') ->> 'status') = 'expired', 'opening an overdue exam grades it as expired');
select tests.ok((select score from public.quiz_attempts where id = :'late_attempt') = 0, 'expired exam is graded with saved answers only');
select tests.ok((select public.start_quiz_attempt(:quiz2, 'exam') ->> 'attempt_id') <> :'late_attempt',
                'a new exam can be started after expiry');

-- Students cannot write attempts directly
select tests.throws($$update public.quiz_attempts set score = 999$$, 'permission denied', 'students cannot edit scores');
select tests.throws($$insert into public.attempt_answers (attempt_id, question_id) values (gen_random_uuid(), gen_random_uuid())$$,
                    'permission denied', 'students cannot insert answers directly');
reset role;

-- ===========================================================================
-- 8. Administrator
-- ===========================================================================
select tests.as_user(:admin);
set role authenticated;
select tests.ok(
  (select count(*) from public.admin_quiz_question_stats(:quiz1)) = 5,
  'admin analytics includes all questions in the selected quiz'
);
select tests.ok(
  (select bool_and(attempt_count >= 1 and percent_correct between 0 and 100)
   from public.admin_quiz_question_stats(:quiz1)),
  'admin analytics counts finalized attempts and reports a bounded correct percentage'
);
select tests.ok(
  (select attempt_count = 1 and percent_correct = 100 from public.admin_quiz_question_stats(:quiz1)
   where question_id = 'd4000000-0000-4000-8000-000000000001'),
  'analytics excludes open attempts and counts the finalized correct answer'
);
select tests.ok(
  (select attempt_count = 1 and percent_correct = 0 from public.admin_quiz_question_stats(:quiz1)
   where question_id = 'd4000000-0000-4000-8000-000000000004'),
  'analytics counts unanswered presented questions in the denominator'
);
select public.admin_duplicate_quiz(:quiz1) as duplicated_quiz \gset
select tests.ok(
  (select not is_published from public.quizzes where id = :'duplicated_quiz'),
  'duplicate quiz is a draft'
);
select tests.ok(
  (select count(*) from public.questions where quiz_id = :'duplicated_quiz') = 5
    and not exists (select 1 from public.quiz_attempts where quiz_id = :'duplicated_quiz'),
  'duplicate quiz includes questions without attempts'
);
select tests.ok(
  (select count(*) from public.question_options o join public.questions q on q.id = o.question_id
   where q.quiz_id = :'duplicated_quiz' and o.is_correct) = 5,
  'duplicate quiz preserves its answer key'
);
select tests.ok(
  (select count(*) from public.questions where quiz_id = :'duplicated_quiz'
   and image_path = 'ae000000-0000-4000-8000-000000000001.png') = 1,
  'duplicate quiz retains private question images'
);
select id as moved_question from public.questions where quiz_id = :'duplicated_quiz' and sort_order = 1 \gset
select public.admin_move_item('questions', :'moved_question', 1);
select tests.ok(
  (select sort_order = 2 from public.questions where id = :'moved_question'),
  'moving a question down swaps it with its next sibling'
);
select public.admin_move_item('questions', :'moved_question', -1);
select tests.ok(
  (select sort_order = 1 from public.questions where id = :'moved_question'),
  'moving a question up restores its previous order'
);
delete from public.quizzes where id = :'duplicated_quiz';

select tests.ok((select count(*) from public.courses) = 5, 'admin sees unpublished courses');
select tests.ok((select count(*) from public.profiles) = 3, 'admin can list all users');
select tests.ok((select count(*) from public.question_options) > 0, 'admin can read the answer key');
select tests.ok((select count(*) from storage.objects where bucket_id = 'course-files') = 3, 'admin can read every stored file');
insert into storage.objects (bucket_id, name) values ('course-files', 'courses/x/new.pdf');
select tests.ok(true, 'admin can upload files');

insert into public.courses (id, code, title_en, title_ar, year_id, semester)
values ('f0000000-0000-4000-8000-000000000001', 'TST1', 'Test course', 'مقرر اختبار', 2, 1);
insert into public.quizzes (id, course_id, title_en, title_ar)
values ('f3000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', 'Imported', 'مستورد');

select tests.ok(public.import_questions('f3000000-0000-4000-8000-000000000001', $$[
  {"type":"mcq","prompt":"2+2?","explanation":"basic","options":[{"label":"3"},{"label":"4","is_correct":true},{"label":"5"}]},
  {"type":"true_false","prompt":"Sky is blue","options":[{"label":"True","is_correct":true},{"label":"False"}]}
]$$::jsonb) = 2, 'admin imports 2 valid questions');

select tests.throws($$select public.import_questions('f3000000-0000-4000-8000-000000000001', '[
  {"type":"mcq","prompt":"ok","options":[{"label":"a","is_correct":true},{"label":"b"}]},
  {"type":"mcq","prompt":"bad","options":[{"label":"a","is_correct":true},{"label":"b","is_correct":true}]}
]'::jsonb)$$, 'row 2: exactly one option must be correct', 'invalid import reports the failing row');
select tests.ok((select count(*) from public.questions where quiz_id = 'f3000000-0000-4000-8000-000000000001') = 2,
                'invalid import is rolled back completely');
select tests.throws($$select public.admin_save_question('f3000000-0000-4000-8000-000000000001', '{"type":"true_false","prompt":"x","options":[{"label":"a","is_correct":true}]}')$$,
                    'exactly 2 options', 'true/false questions require exactly two options');
select tests.throws($$select public.admin_save_question('f3000000-0000-4000-8000-000000000001', '{"type":"essay","prompt":"x","options":[]}')$$,
                    'type must be', 'unknown question types are rejected');

-- Edit a question in place, keeping option ids
select id as q_edit from public.questions where quiz_id = 'f3000000-0000-4000-8000-000000000001' and prompt = '2+2?' \gset
select public.admin_save_question('f3000000-0000-4000-8000-000000000001', jsonb_build_object(
  'id', :'q_edit', 'type', 'mcq', 'prompt', '2+2 = ?',
  'options', (select jsonb_agg(jsonb_build_object('id', id, 'label', label, 'is_correct', is_correct) order by sort_order)
                from public.question_options where question_id = :'q_edit' and label <> '5')));
select tests.ok((select count(*) from public.question_options where question_id = :'q_edit') = 2, 'editing a question removes dropped options');
select tests.ok((select prompt from public.questions where id = :'q_edit') = '2+2 = ?', 'editing a question updates the prompt');

select tests.throws($$select public.set_user_role('a0000000-0000-4000-8000-000000000001', 'student')$$,
                    'CANNOT_CHANGE_OWN_ROLE', 'admins cannot demote themselves');
select public.set_user_role('a0000000-0000-4000-8000-000000000003', 'admin');
select tests.ok((select role from public.profiles where id = 'a0000000-0000-4000-8000-000000000003') = 'admin', 'admin can promote a user');
select public.set_user_role('a0000000-0000-4000-8000-000000000003', 'student');

select tests.ok((select count(*) from public.quiz_attempts) >= 4, 'admin can audit all attempts');
select tests.throws($$insert into public.resources (course_id, chapter_id, title_en, title_ar, external_url) values ('f0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'x', 'x', '/demo/x.pdf')$$,
                    'does not belong', 'a resource cannot reference another course''s chapter');
select tests.throws($$insert into public.resources (course_id, title_en, title_ar, external_url) values ('f0000000-0000-4000-8000-000000000001', 'x', 'x', 'javascript:alert(1)')$$,
                    'check constraint', 'unsafe external URLs are rejected');
delete from public.courses where id = 'f0000000-0000-4000-8000-000000000001';
select tests.ok(not exists (select 1 from public.quizzes where id = 'f3000000-0000-4000-8000-000000000001'), 'deleting a course cascades to its quizzes');
reset role;

-- Rate limiting and scheduled maintenance.
begin;
insert into auth.users (id, email) values ('af000000-0000-4000-8000-000000000001', 'rate-limit@example.test');
insert into public.quiz_attempts (user_id, quiz_id, mode, question_ids)
select 'af000000-0000-4000-8000-000000000001', :quiz1, 'practice',
       array['d4000000-0000-4000-8000-000000000001'::uuid]
from generate_series(1,19);
insert into public.quiz_attempts (user_id, quiz_id, mode, question_ids, started_at)
values ('af000000-0000-4000-8000-000000000001', :quiz1, 'practice',
        array['d4000000-0000-4000-8000-000000000001'::uuid], now() - interval '91 days')
returning id as old_practice \gset

select tests.as_user('af000000-0000-4000-8000-000000000001');
set role authenticated;
select public.start_quiz_attempt(:quiz1, 'exam') ->> 'attempt_id' as rate_exam \gset
select tests.throws(
  format('select public.start_quiz_attempt(%L, ''practice'')', :quiz1),
  'QUIZ_RATE_LIMIT', 'the twenty-first quiz start in an hour is rate limited'
);
select tests.ok(
  (select public.start_quiz_attempt(:quiz1, 'exam') ->> 'attempt_id') = :'rate_exam',
  'a user at the limit can resume the existing exam'
);
select tests.throws('select public.maintain_quiz_attempts()', 'permission denied', 'students cannot run maintenance');
reset role;
update public.quiz_attempts set deadline_at = now() - interval '2 minutes' where id = :'rate_exam';
select public.maintain_quiz_attempts();
select tests.ok(
  (select status = 'expired' and max_score > 0 from public.quiz_attempts where id = :'rate_exam'),
  'maintenance grades and expires exams past the grace period'
);
select tests.ok(
  not exists (select 1 from public.quiz_attempts where id = :'old_practice'),
  'maintenance deletes practice attempts older than ninety days'
);
select tests.ok(
  (select count(*) from public.quiz_attempts where user_id = 'af000000-0000-4000-8000-000000000001'
   and mode = 'practice') = 19,
  'maintenance retains recent practice attempts'
);
rollback;

-- Private identity and transactional profile edits.
begin;
set local role authenticated;
select tests.as_user(:student1);
select public.save_profile_identity('Student One', 'en', 'Study_One', 'maker', 'sea', false, false);
select tests.ok((select username = 'study_one' and not discoverable and not accept_invites
                 from public.profile_identity), 'identity normalizes username and saves private preferences');
select public.save_profile_identity('Student One', 'en', 'study_one', 'explorer', 'sand', false, false);
select tests.ok((select avatar = 'explorer' and background = 'sand' from public.profile_identity),
                'owner can update existing avatar and color');
select tests.as_user(:student2);
select tests.ok(not exists (select from public.profile_identity), 'peer cannot read private identity');
select tests.throws(
  $$select public.save_profile_identity('Changed', 'ar', 'STUDY_ONE', 'reader', 'iris', false, false)$$,
  'profile_identity_username_key', 'a case variant cannot claim an existing username'
);
select tests.ok((select full_name is distinct from 'Changed' from public.profiles where id = auth.uid()),
                'duplicate username rolls back the display-name change');
select tests.as_user(:admin);
select tests.ok(not exists (select from public.profile_identity), 'admin cannot read student privacy preferences');
set local role anon;
select tests.throws('select * from public.profile_identity', 'permission denied', 'anonymous identity reads are denied');
rollback;

-- Study data stays private even from the legacy administrative role.
begin;
set local role authenticated;
select tests.as_user(:student1);
insert into public.student_grade_sheets values (:student1, '{"name":"Student calculation"}');
insert into public.student_focus_sessions (user_id, id, completed_at, duration_seconds)
values (:student1, 'ac000000-0000-4000-8000-000000000001', now(), 1500);
select tests.ok((select count(*) from public.student_grade_sheets) = 1, 'owner can read personal grade sheet');
select tests.ok((select count(*) from public.student_focus_sessions) = 1, 'owner can read focus history');
insert into public.student_focus_sessions (user_id, id, completed_at, duration_seconds)
values (:student1, 'ac000000-0000-4000-8000-000000000001', now(), 1500)
on conflict (user_id, id) do nothing;
select tests.ok((select count(*) from public.student_focus_sessions) = 1, 'retry does not duplicate the focus session');
select tests.as_user(:student2);
select tests.ok(not exists (select from public.student_grade_sheets), 'second student cannot read private grade sheet');
select tests.ok(not exists (select from public.student_focus_sessions), 'second student cannot read private focus sessions');
select tests.throws(
  $$insert into public.student_grade_sheets values ('a0000000-0000-4000-8000-000000000001', '{}')$$,
  'row-level security', 'student cannot save another account grade sheet'
);
select tests.as_user(:admin);
select tests.ok(not exists (select from public.student_grade_sheets), 'admin cannot read private grades');
select tests.ok(not exists (select from public.student_focus_sessions), 'admin cannot read focus history');
set local role anon;
select tests.throws('select * from public.student_grade_sheets', 'permission denied', 'anonymous grade reads are denied');
rollback;

-- Agenda mutation and timer association use the same owner.
begin;
set local role authenticated;
select tests.as_user(:student1);
insert into public.student_agenda (user_id, id, title, kind, due_at)
values (:student1, 'ac000000-0000-4000-8000-000000000002', 'Private task', 'task', now());
update public.student_agenda set priority = 3 where id = 'ac000000-0000-4000-8000-000000000002';
select tests.ok((select priority from public.student_agenda) = 3, 'owner can add and edit a private task');
select tests.as_user(:student2);
select tests.ok(not exists (select from public.student_agenda), 'student cannot read a peer agenda');
select tests.throws(
  $$insert into public.student_focus_sessions (user_id, id, completed_at, duration_seconds, agenda_id)
    values ('a0000000-0000-4000-8000-000000000003', 'ac000000-0000-4000-8000-000000000003',
      now(), 1500, 'ac000000-0000-4000-8000-000000000002')$$,
  'focus_session_agenda_owner', 'focus sessions cannot reference another account task'
);
select tests.as_user(:admin);
select tests.ok(not exists (select from public.student_agenda), 'admin cannot read student agenda');
select tests.as_user(:student1);
insert into public.student_focus_sessions (user_id, id, completed_at, duration_seconds, agenda_id)
values (:student1, 'ac000000-0000-4000-8000-000000000003', now(), 1500, 'ac000000-0000-4000-8000-000000000002');
delete from public.student_agenda where id = 'ac000000-0000-4000-8000-000000000002';
select tests.ok((select count(*) = 1 and bool_and(agenda_id is null) from public.student_focus_sessions),
                'removing a task preserves its completed focus history');
rollback;

-- Demo clean-up statement documented in seed.sql works
begin;
delete from public.courses where is_demo;
select tests.ok((select count(*) from public.courses) = 0, 'all demo content can be removed with one statement');
rollback;

\echo '  ✔ security & quiz tests complete'
