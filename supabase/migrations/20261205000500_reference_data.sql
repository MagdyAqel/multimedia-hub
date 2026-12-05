-- =============================================================================
-- Multimedia Hub — reference data (required in every environment)
-- =============================================================================
insert into public.academic_years (id, name_en, name_ar) values
  (1, 'First Year',  'السنة الأولى'),
  (2, 'Second Year', 'السنة الثانية'),
  (3, 'Third Year',  'السنة الثالثة'),
  (4, 'Fourth Year', 'السنة الرابعة')
on conflict (id) do update set name_en = excluded.name_en, name_ar = excluded.name_ar;
