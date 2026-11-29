-- ============================================================================
-- seed.sql
--
-- Datos de prueba para ver un curso y rendir un quiz. NO crea usuarios: el
-- usuario de prueba se crea desde Authentication > Users (su perfil lo genera
-- el trigger). Se puede ejecutar varias veces sin duplicar nada.
--
-- Contenido ficticio, solo para desarrollo.
-- ============================================================================

insert into public.courses (id, title, description, is_published, order_index)
values (
    'c0000000-0000-4000-8000-000000000001',
    'Curso de prueba: prevención de caídas',
    'Curso ficticio para comprobar que la plataforma funciona con el Supabase nuevo.',
    true,
    1
)
on conflict (id) do nothing;

insert into public.modules (id, course_id, title, description, content_type, content_html, order_index, duration_mins, is_final_module)
values
    (
        'c0000000-0000-4000-8000-0000000000a1',
        'c0000000-0000-4000-8000-000000000001',
        'Introducción',
        'Lectura breve de bienvenida.',
        'texto',
        '<p>Este es un módulo de texto de prueba.</p>',
        1,
        5,
        false
    ),
    (
        'c0000000-0000-4000-8000-0000000000a2',
        'c0000000-0000-4000-8000-000000000001',
        'Evaluación final',
        'Quiz de prueba de tres preguntas.',
        'quiz',
        null,
        2,
        10,
        true
    )
on conflict (id) do nothing;

insert into public.quizzes (id, module_id, title, passing_score, max_attempts)
values (
    'c0000000-0000-4000-8000-0000000000b1',
    'c0000000-0000-4000-8000-0000000000a2',
    'Evaluación final de prueba',
    60,
    3
)
on conflict (id) do nothing;

insert into public.questions (id, quiz_id, question_text, options, correct_option, order_index)
values
    (
        'c0000000-0000-4000-8000-0000000000c1',
        'c0000000-0000-4000-8000-0000000000b1',
        '¿Cuál es una medida básica para prevenir caídas?',
        '[{"id":"a","text":"Mantener el piso despejado y seco"},{"id":"b","text":"Apagar la luz de noche"},{"id":"c","text":"Dejar objetos en el pasillo"},{"id":"d","text":"Encerar el piso a diario"}]',
        'a',
        1
    ),
    (
        'c0000000-0000-4000-8000-0000000000c2',
        'c0000000-0000-4000-8000-0000000000b1',
        '¿Qué conviene revisar en el calzado de una persona mayor?',
        '[{"id":"a","text":"Que sea de taco alto"},{"id":"b","text":"Que sea antideslizante y bien ajustado"},{"id":"c","text":"Que sea suelto"},{"id":"d","text":"Que sea de suela lisa"}]',
        'b',
        2
    ),
    (
        'c0000000-0000-4000-8000-0000000000c3',
        'c0000000-0000-4000-8000-0000000000b1',
        'Si una persona se cae, ¿qué se hace primero?',
        '[{"id":"a","text":"Levantarla de inmediato sin evaluarla"},{"id":"b","text":"Ignorarlo"},{"id":"c","text":"Evaluar su estado y pedir ayuda"},{"id":"d","text":"Esperar a que se levante sola"}]',
        'c',
        3
    )
on conflict (id) do nothing;