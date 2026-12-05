-- =============================================================================
-- Multimedia Hub — DEMONSTRATION DATA
--
-- ⚠️  Everything in this file is FICTIONAL sample content for trying the app.
--     Rows are flagged with is_demo = true and titles start with [DEMO] / [تجريبي].
--     Demo files are served from /demo/* in the frontend's public folder.
--
--     Remove all demo content at any time with:
--         delete from public.courses where is_demo;
--
-- Safe to run more than once (fixed ids + ON CONFLICT DO NOTHING).
-- =============================================================================

-- Courses -------------------------------------------------------------------
insert into public.courses (id, code, title_en, title_ar, description_en, description_ar, year_id, semester, color, is_published, is_demo) values
('d0000000-0000-4000-8000-000000000001', 'MM101',
 '[DEMO] Introduction to Multimedia Systems', '[تجريبي] مقدمة في أنظمة الوسائط المتعددة',
 'Sample course: media types, digitization, and multimedia system architecture.',
 'مقرر تجريبي: أنواع الوسائط، الرقمنة، وبنية أنظمة الوسائط المتعددة.',
 1, 1, 'indigo', true, true),
('d0000000-0000-4000-8000-000000000002', 'MM205',
 '[DEMO] Digital Image Processing', '[تجريبي] معالجة الصور الرقمية',
 'Sample course: pixels, colour models, filtering and compression.',
 'مقرر تجريبي: البكسلات، نماذج الألوان، المرشحات والضغط.',
 2, 1, 'purple', true, true),
('d0000000-0000-4000-8000-000000000003', 'MM210',
 '[DEMO] Audio and Video Technologies', '[تجريبي] تقنيات الصوت والفيديو',
 'Sample course: sampling, codecs, containers and streaming.',
 'مقرر تجريبي: أخذ العينات، المرمّزات، الحاويات والبث.',
 2, 2, 'violet', true, true),
('d0000000-0000-4000-8000-000000000004', 'MM330',
 '[DEMO] Interactive Media Design', '[تجريبي] تصميم الوسائط التفاعلية',
 'Sample course: interaction design principles and usability.',
 'مقرر تجريبي: مبادئ تصميم التفاعل وقابلية الاستخدام.',
 3, 1, 'fuchsia', true, true),
('d0000000-0000-4000-8000-000000000005', 'MM499',
 '[DEMO] Graduation Project (draft – unpublished)', '[تجريبي] مشروع التخرج (مسودة غير منشورة)',
 'Unpublished sample: only administrators can see this course.',
 'مثال غير منشور: يظهر للمشرفين فقط.',
 4, 2, 'sky', false, true)
on conflict (id) do nothing;

-- Chapters ------------------------------------------------------------------
insert into public.chapters (id, course_id, title_en, title_ar, sort_order, is_published) values
('d1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Chapter 1: What is Multimedia?', 'الفصل 1: ما هي الوسائط المتعددة؟', 1, true),
('d1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'Chapter 2: Digitization', 'الفصل 2: الرقمنة', 2, true),
('d1000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'Chapter 3: Multimedia Data Compression', 'الفصل 3: ضغط بيانات الوسائط', 3, true),
('d1000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000002', 'Chapter 1: Image Fundamentals', 'الفصل 1: أساسيات الصورة', 1, true),
('d1000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000002', 'Chapter 2: Colour Models', 'الفصل 2: نماذج الألوان', 2, true),
('d1000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000003', 'Chapter 1: Digital Audio', 'الفصل 1: الصوت الرقمي', 1, true),
('d1000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000004', 'Chapter 1: Usability Heuristics', 'الفصل 1: مبادئ قابلية الاستخدام', 1, true)
on conflict (id) do nothing;

-- Resources (served from the frontend's /demo folder) -----------------------
insert into public.resources (id, course_id, chapter_id, kind, title_en, title_ar, description, external_url, file_name, mime_type, file_size, exam_year, sort_order, is_published) values
('d2000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'lecture',
 '[DEMO] Lecture 1 – Media types', '[تجريبي] المحاضرة 1 – أنواع الوسائط', 'Sample PDF lecture.', '/demo/demo-lecture.pdf', 'demo-lecture.pdf', 'application/pdf', null, null, 1, true),
('d2000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001', 'lecture',
 '[DEMO] Lecture 1 – Slides', '[تجريبي] المحاضرة 1 – الشرائح', 'Sample PowerPoint slides.', '/demo/demo-slides.pptx', 'demo-slides.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', null, null, 2, true),
('d2000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000002', 'summary',
 '[DEMO] Summary – Sampling & quantization', '[تجريبي] ملخص – أخذ العينات والتكميم', 'Sample one-page summary.', '/demo/demo-summary.pdf', 'demo-summary.pdf', 'application/pdf', null, null, 1, true),
('d2000000-0000-4000-8000-000000000004', 'd0000000-0000-4000-8000-000000000001', null, 'previous_exam',
 '[DEMO] Final exam 2025', '[تجريبي] الامتحان النهائي 2025', 'Sample previous exam.', '/demo/demo-exam.pdf', 'demo-exam.pdf', 'application/pdf', null, 2025, 1, true),
('d2000000-0000-4000-8000-000000000005', 'd0000000-0000-4000-8000-000000000002', 'd1000000-0000-4000-8000-000000000004', 'lecture',
 '[DEMO] Lecture 1 – Pixels and resolution', '[تجريبي] المحاضرة 1 – البكسل والدقة', 'Sample PDF lecture.', '/demo/demo-lecture.pdf', 'demo-lecture.pdf', 'application/pdf', null, null, 1, true),
('d2000000-0000-4000-8000-000000000006', 'd0000000-0000-4000-8000-000000000002', null, 'previous_exam',
 '[DEMO] Midterm exam 2024', '[تجريبي] امتحان منتصف الفصل 2024', 'Sample previous exam.', '/demo/demo-exam.pdf', 'demo-exam.pdf', 'application/pdf', null, 2024, 1, true),
('d2000000-0000-4000-8000-000000000007', 'd0000000-0000-4000-8000-000000000003', 'd1000000-0000-4000-8000-000000000006', 'summary',
 '[DEMO] Summary – Audio basics', '[تجريبي] ملخص – أساسيات الصوت', 'Sample summary.', '/demo/demo-summary.pdf', 'demo-summary.pdf', 'application/pdf', null, null, 1, true),
('d2000000-0000-4000-8000-000000000008', 'd0000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000003', 'lecture',
 '[DEMO] Lecture 3 (draft – unpublished)', '[تجريبي] المحاضرة 3 (مسودة غير منشورة)', 'Draft resource visible to admins only.', '/demo/demo-lecture.pdf', 'demo-lecture.pdf', 'application/pdf', null, null, 1, false)
on conflict (id) do nothing;

-- Quizzes -------------------------------------------------------------------
insert into public.quizzes (id, course_id, chapter_id, title_en, title_ar, description, time_limit_seconds, questions_per_attempt, shuffle_questions, shuffle_options, allow_practice, is_published) values
('d3000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', null,
 '[DEMO] Multimedia fundamentals quiz', '[تجريبي] اختبار أساسيات الوسائط المتعددة',
 'Sample quiz with multiple-choice and true/false questions.', 300, null, true, true, true, true),
('d3000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002', null,
 '[DEMO] Image processing – random 4 of 6', '[تجريبي] معالجة الصور – 4 أسئلة عشوائية من 6',
 'Sample randomized quiz: every attempt draws 4 questions from a bank of 6.', 180, 4, true, true, true, true)
on conflict (id) do nothing;

-- Questions -----------------------------------------------------------------
insert into public.questions (id, quiz_id, type, prompt, explanation, points, sort_order) values
('d4000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000001', 'mcq',
 'Which of the following is a continuous (time-based) medium?',
 'Audio and video change over time, so they are continuous media. Text and still images are discrete.', 1, 1),
('d4000000-0000-4000-8000-000000000002', 'd3000000-0000-4000-8000-000000000001', 'true_false',
 'According to the Nyquist theorem, the sampling rate must be at least twice the highest frequency in the signal.',
 'Nyquist: fs ≥ 2·fmax, otherwise aliasing occurs.', 1, 2),
('d4000000-0000-4000-8000-000000000003', 'd3000000-0000-4000-8000-000000000001', 'mcq',
 'How many distinct values can an 8-bit sample represent?',
 '2^8 = 256 levels.', 1, 3),
('d4000000-0000-4000-8000-000000000004', 'd3000000-0000-4000-8000-000000000001', 'true_false',
 'JPEG is a lossless image compression standard.',
 'Baseline JPEG is lossy: it discards high-frequency detail during quantization.', 1, 4),
('d4000000-0000-4000-8000-000000000005', 'd3000000-0000-4000-8000-000000000001', 'mcq',
 'ما هي الوحدة الأساسية لتكوين الصورة الرقمية؟',
 'البكسل (Pixel) هو أصغر عنصر في الصورة الرقمية.', 2, 5),
('d4000000-0000-4000-8000-000000000011', 'd3000000-0000-4000-8000-000000000002', 'mcq',
 'Which colour model is typically used for printing?', 'Printers mix inks subtractively: CMYK.', 1, 1),
('d4000000-0000-4000-8000-000000000012', 'd3000000-0000-4000-8000-000000000002', 'true_false',
 'An image of 1920×1080 pixels contains about 2 million pixels.', '1920 × 1080 = 2,073,600 pixels.', 1, 2),
('d4000000-0000-4000-8000-000000000013', 'd3000000-0000-4000-8000-000000000002', 'mcq',
 'Which filter is best suited to remove salt-and-pepper noise?', 'The median filter removes impulse noise while preserving edges.', 1, 3),
('d4000000-0000-4000-8000-000000000014', 'd3000000-0000-4000-8000-000000000002', 'true_false',
 'In the RGB model, (255, 255, 255) represents black.', '(255,255,255) is white; (0,0,0) is black.', 1, 4),
('d4000000-0000-4000-8000-000000000015', 'd3000000-0000-4000-8000-000000000002', 'mcq',
 'Histogram equalization mainly improves an image''s…', 'It spreads intensity values to improve global contrast.', 1, 5),
('d4000000-0000-4000-8000-000000000016', 'd3000000-0000-4000-8000-000000000002', 'mcq',
 'PNG uses which kind of compression?', 'PNG uses lossless DEFLATE compression.', 1, 6)
on conflict (id) do nothing;

insert into public.question_options (id, question_id, label, is_correct, sort_order) values
('d5000000-0000-4000-8000-000000000001', 'd4000000-0000-4000-8000-000000000001', 'Text', false, 1),
('d5000000-0000-4000-8000-000000000002', 'd4000000-0000-4000-8000-000000000001', 'Still image', false, 2),
('d5000000-0000-4000-8000-000000000003', 'd4000000-0000-4000-8000-000000000001', 'Video', true, 3),
('d5000000-0000-4000-8000-000000000004', 'd4000000-0000-4000-8000-000000000001', 'Vector graphic', false, 4),
('d5000000-0000-4000-8000-000000000005', 'd4000000-0000-4000-8000-000000000002', 'True', true, 1),
('d5000000-0000-4000-8000-000000000006', 'd4000000-0000-4000-8000-000000000002', 'False', false, 2),
('d5000000-0000-4000-8000-000000000007', 'd4000000-0000-4000-8000-000000000003', '128', false, 1),
('d5000000-0000-4000-8000-000000000008', 'd4000000-0000-4000-8000-000000000003', '255', false, 2),
('d5000000-0000-4000-8000-000000000009', 'd4000000-0000-4000-8000-000000000003', '256', true, 3),
('d5000000-0000-4000-8000-000000000010', 'd4000000-0000-4000-8000-000000000003', '512', false, 4),
('d5000000-0000-4000-8000-000000000011', 'd4000000-0000-4000-8000-000000000004', 'True', false, 1),
('d5000000-0000-4000-8000-000000000012', 'd4000000-0000-4000-8000-000000000004', 'False', true, 2),
('d5000000-0000-4000-8000-000000000013', 'd4000000-0000-4000-8000-000000000005', 'البكسل', true, 1),
('d5000000-0000-4000-8000-000000000014', 'd4000000-0000-4000-8000-000000000005', 'البايت', false, 2),
('d5000000-0000-4000-8000-000000000015', 'd4000000-0000-4000-8000-000000000005', 'الإطار', false, 3),
('d5000000-0000-4000-8000-000000000021', 'd4000000-0000-4000-8000-000000000011', 'RGB', false, 1),
('d5000000-0000-4000-8000-000000000022', 'd4000000-0000-4000-8000-000000000011', 'CMYK', true, 2),
('d5000000-0000-4000-8000-000000000023', 'd4000000-0000-4000-8000-000000000011', 'HSV', false, 3),
('d5000000-0000-4000-8000-000000000024', 'd4000000-0000-4000-8000-000000000012', 'True', true, 1),
('d5000000-0000-4000-8000-000000000025', 'd4000000-0000-4000-8000-000000000012', 'False', false, 2),
('d5000000-0000-4000-8000-000000000026', 'd4000000-0000-4000-8000-000000000013', 'Mean filter', false, 1),
('d5000000-0000-4000-8000-000000000027', 'd4000000-0000-4000-8000-000000000013', 'Median filter', true, 2),
('d5000000-0000-4000-8000-000000000028', 'd4000000-0000-4000-8000-000000000013', 'Laplacian filter', false, 3),
('d5000000-0000-4000-8000-000000000029', 'd4000000-0000-4000-8000-000000000014', 'True', false, 1),
('d5000000-0000-4000-8000-000000000030', 'd4000000-0000-4000-8000-000000000014', 'False', true, 2),
('d5000000-0000-4000-8000-000000000031', 'd4000000-0000-4000-8000-000000000015', 'Contrast', true, 1),
('d5000000-0000-4000-8000-000000000032', 'd4000000-0000-4000-8000-000000000015', 'Resolution', false, 2),
('d5000000-0000-4000-8000-000000000033', 'd4000000-0000-4000-8000-000000000015', 'File size', false, 3),
('d5000000-0000-4000-8000-000000000034', 'd4000000-0000-4000-8000-000000000016', 'Lossy', false, 1),
('d5000000-0000-4000-8000-000000000035', 'd4000000-0000-4000-8000-000000000016', 'Lossless', true, 2)
on conflict (id) do nothing;
