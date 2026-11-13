-- ============================================================
--  STARNOTES · STARSAHIL — starter catalogue
--  Creates the six B.Tech 1st Semester subject cards plus the
--  extra subject, so the app is not empty on first launch.
--
--  Units, chapters and syllabus text are intentionally NOT
--  invented here — your administrator uploads the real
--  university syllabus from the admin panel.
--
--  Run once, after schema.sql.
-- ============================================================

do $$
begin
  if exists (select 1 from public.subjects) then
    raise notice 'Seed skipped — subjects already exist.';
    return;
  end if;

  insert into public.subjects (name, description, icon, sort_order, is_extra) values
    ('Engineering Physics',
     'Mechanics, optics, oscillations, electromagnetism and modern physics — unit-wise handwritten notes.',
     'atom', 1, false),
    ('Engineering Mathematics-I',
     'Differential calculus, matrices, sequences and series, multivariable calculus.',
     'sigma', 2, false),
    ('Introduction to AI',
     'Foundations of artificial intelligence, agents, search, knowledge representation and learning.',
     'cpu', 3, false),
    ('CFET',
     'Communication skills, fundamentals of entrepreneurship and technical presentation.',
     'leaf', 4, false),
    ('UHV (Universal Human Values)',
     'Human values, harmony in self, family, society and nature.',
     'heart', 5, false),
    ('BEEE (Basic Electrical and Electronics Engineering)',
     'DC circuits, AC fundamentals, transformers, machines and basic electronics.',
     'bolt', 6, false),
    ('C Programming',
     'Extra subject — from your first program to pointers, structures and file handling.',
     'code', 7, true);
end $$;
