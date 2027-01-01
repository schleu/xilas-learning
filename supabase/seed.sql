-- xilas-learning — Seed idempotente para testes E2E (Supabase local)
-- Usuário: e2e_user / SenhaE2E123!

do $$
declare
  v_user_id constant uuid := '00000000-0000-4000-8000-000000000001';
  v_concurso_id constant uuid := '00000000-0000-4000-8000-000000000101';
  v_mat_const_id constant uuid := '00000000-0000-4000-8000-000000000201';
  v_mat_adm_id constant uuid := '00000000-0000-4000-8000-000000000202';
  v_assunto_1 constant uuid := '00000000-0000-4000-8000-000000000301';
  v_assunto_2 constant uuid := '00000000-0000-4000-8000-000000000302';
  v_assunto_3 constant uuid := '00000000-0000-4000-8000-000000000303';
  v_assunto_4 constant uuid := '00000000-0000-4000-8000-000000000304';
begin
  -- Usuário em auth.users
  insert into auth.users (
    id,
    instance_id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    created_at,
    updated_at
  )
  values (
    v_user_id,
    '00000000-0000-0000-0000-000000000000',
    'authenticated',
    'authenticated',
    'e2e_user@users.xilas-learning.app',
    extensions.crypt('SenhaE2E123!', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"nickname":"e2e_user","display_name":"E2E User"}'::jsonb,
    now(),
    now()
  )
  on conflict (id) do nothing;

  -- Garante perfil correspondente (caso o trigger não tenha rodado)
  insert into public.profiles (id, nickname, display_name, show_in_global_ranking)
  values (v_user_id, 'e2e_user', 'E2E User', true)
  on conflict (id) do nothing;

  -- Concurso futuro
  insert into public.concursos (
    id, user_id, titulo, descricao, data_prova, banca_examinadora, inscricao_feita
  )
  values (
    v_concurso_id,
    v_user_id,
    'Concurso E2E Nacional',
    'Concurso seed para testes automatizados.',
    current_date + 60,
    'Cebraspe',
    true
  )
  on conflict (id) do nothing;

  -- Matérias
  insert into public.materias (id, user_id, concurso_id, nome, descricao, cor)
  values
    (v_mat_const_id, v_user_id, v_concurso_id, 'Direito Constitucional', 'Princípios, direitos fundamentais e organização do Estado.', '#3b82f6'),
    (v_mat_adm_id, v_user_id, v_concurso_id, 'Direito Administrativo', 'Princípios, atos administrativos e licitações.', '#10b981')
  on conflict (id) do nothing;

  -- Assuntos
  insert into public.assuntos (id, materia_id, user_id, titulo, descricao, ordem)
  values
    (v_assunto_1, v_mat_const_id, v_user_id, 'Princípios Fundamentais', 'Arts. 1º a 4º da CF/88.', 1),
    (v_assunto_2, v_mat_const_id, v_user_id, 'Direitos Individuais e Coletivos', 'Art. 5º da CF/88.', 2),
    (v_assunto_3, v_mat_adm_id, v_user_id, 'Princípios da Administração (LIMPE)', 'Art. 37 da CF/88.', 1),
    (v_assunto_4, v_mat_adm_id, v_user_id, 'Atos Administrativos', 'Requisitos, atributos e extinção.', 2)
  on conflict (id) do nothing;

  -- 10 Questões de múltipla escolha
  insert into public.questoes (
    id, user_id, materia_id, assunto_id, tipo, nivel, enunciado, alternativas, gabarito_opcao, explicacao
  )
  values
    ('00000000-0000-4000-8000-000000000401', v_user_id, v_mat_const_id, v_assunto_1, 'multipla_escolha', 'iniciante', 'Qual é a forma de governo adotada pelo Brasil na CF/88?', '{"a":"Monarquia","b":"República","c":"Parlamentarismo","d":"Federação","e":"Confederação"}'::jsonb, 'b', 'O art. 1º define República Federativa do Brasil.'),
    ('00000000-0000-4000-8000-000000000402', v_user_id, v_mat_const_id, v_assunto_1, 'multipla_escolha', 'iniciante', 'Qual princípio rege as relações internacionais do Brasil?', '{"a":"Intervenção armada","b":"Prevalência dos direitos humanos","c":"Soberania absoluta alheia","d":"Isolamento diplomático","e":"Colonialismo"}'::jsonb, 'b', 'Art. 4º, II da CF/88.'),
    ('00000000-0000-4000-8000-000000000403', v_user_id, v_mat_const_id, v_assunto_1, 'multipla_escolha', 'intermediario', 'São fundamentos da República, EXCETO:', '{"a":"Soberania","b":"Cidadania","c":"Dignidade da pessoa humana","d":"Erradicar a pobreza","e":"Pluralismo político"}'::jsonb, 'd', 'Erradicar a pobreza é objetivo fundamental (art. 3º).'),
    ('00000000-0000-4000-8000-000000000404', v_user_id, v_mat_const_id, v_assunto_2, 'multipla_escolha', 'iniciante', 'A casa é asilo inviolável, salvo em caso de:', '{"a":"Fofoca de vizinho","b":"Desastre ou prestar socorro","c":"Ordem verbal policial","d":"Qualquer hora com aviso","e":"Cobrança civil"}'::jsonb, 'b', 'Art. 5º, XI da CF/88.'),
    ('00000000-0000-4000-8000-000000000405', v_user_id, v_mat_const_id, v_assunto_2, 'multipla_escolha', 'intermediario', 'O habeas corpus protege o direito de:', '{"a":"Informação pessoal","b":"Locomoção","c":"Propriedade","d":"Voto","e":"Greve"}'::jsonb, 'b', 'Art. 5º, LXVIII da CF/88.'),
    ('00000000-0000-4000-8000-000000000406', v_user_id, v_mat_adm_id, v_assunto_3, 'multipla_escolha', 'iniciante', 'A letra E do mnemônico LIMPE significa:', '{"a":"Equidade","b":"Eficiência","c":"Economia","d":"Ética","e":"Estabilidade"}'::jsonb, 'b', 'Eficiência foi incluída pela EC 19/1998.'),
    ('00000000-0000-4000-8000-000000000407', v_user_id, v_mat_adm_id, v_assunto_3, 'multipla_escolha', 'intermediario', 'A vedação à promoção pessoal na publicidade oficial decorre da:', '{"a":"Eficiência","b":"Publicidade","c":"Impessoalidade","d":"Legalidade","e":"Supremacia"}'::jsonb, 'c', 'Art. 37, §1º da CF/88.'),
    ('00000000-0000-4000-8000-000000000408', v_user_id, v_mat_adm_id, v_assunto_4, 'multipla_escolha', 'iniciante', 'Qual NÃO é requisito de validade do ato administrativo?', '{"a":"Competência","b":"Finalidade","c":"Forma","d":"Motivo","e":"Autoexecutoriedade"}'::jsonb, 'e', 'Autoexecutoriedade é atributo do ato, não requisito.'),
    ('00000000-0000-4000-8000-000000000409', v_user_id, v_mat_adm_id, v_assunto_4, 'multipla_escolha', 'avancado', 'A revogação do ato administrativo fundamenta-se em:', '{"a":"Ilegalidade","b":"Vício de forma","c":"Conveniência e oportunidade","d":"Nulidade absoluta","e":"Decisão penal"}'::jsonb, 'c', 'Súmula 473 do STF.'),
    ('00000000-0000-4000-8000-000000000410', v_user_id, v_mat_adm_id, v_assunto_4, 'multipla_escolha', 'avancado', 'Qual efeito produz, em regra, a anulação de ato administrativo?', '{"a":"Ex nunc","b":"Ex tunc","c":"Ultra-ativo","d":"Prospectivo","e":"Neutro"}'::jsonb, 'b', 'Anulação retroage (ex tunc).')
  on conflict (id) do nothing;

  -- 2 Questões escritas
  insert into public.questoes (
    id, user_id, materia_id, assunto_id, tipo, nivel, enunciado, resposta_esperada, explicacao
  )
  values
    ('00000000-0000-4000-8000-000000000451', v_user_id, v_mat_const_id, v_assunto_1, 'escrita', 'intermediario', 'Diferencie fundamentos de objetivos fundamentais da República.', 'Fundamentos (art. 1º) são os alicerces do Estado (SO-CI-DI-VA-PLU); objetivos (art. 3º) são metas representadas por verbos no infinitivo.', 'Memorize: fundamentos = substantivos; objetivos = verbos.'),
    ('00000000-0000-4000-8000-000000000452', v_user_id, v_mat_adm_id, v_assunto_4, 'escrita', 'intermediario', 'Explique a diferença entre anulação e revogação de atos administrativos.', 'Anulação retira ato ilegal com efeito ex tunc (Administração ou Judiciário). Revogação retira ato válido por mérito com efeito ex nunc (apenas Administração).', 'Súmula 473 do STF.')
  on conflict (id) do nothing;

  -- 4 Flashcards
  insert into public.flashcards (id, user_id, materia_id, assunto_id, nivel, topicos)
  values
    ('00000000-0000-4000-8000-000000000501', v_user_id, v_mat_const_id, v_assunto_1, 'iniciante', array['Soberania', 'Cidadania', 'Dignidade da pessoa humana', 'Valores sociais do trabalho', 'Pluralismo político']),
    ('00000000-0000-4000-8000-000000000502', v_user_id, v_mat_const_id, v_assunto_2, 'iniciante', array['Habeas Corpus: locomoção', 'Habeas Data: informação pessoal', 'Mandado de Segurança: direito líquido e certo']),
    ('00000000-0000-4000-8000-000000000503', v_user_id, v_mat_adm_id, v_assunto_3, 'iniciante', array['Legalidade', 'Impessoalidade', 'Moralidade', 'Publicidade', 'Eficiência']),
    ('00000000-0000-4000-8000-000000000504', v_user_id, v_mat_adm_id, v_assunto_4, 'intermediario', array['Requisitos: CO-FI-FO-M-OB', 'Atributos: P-A-T-I'])
  on conflict (id) do nothing;

  -- 4 Flipcards
  insert into public.flipcards (id, user_id, materia_id, assunto_id, nivel, pergunta, resposta)
  values
    ('00000000-0000-4000-8000-000000000601', v_user_id, v_mat_const_id, v_assunto_1, 'iniciante', 'Quais são os poderes da União?', 'Legislativo, Executivo e Judiciário (art. 2º).'),
    ('00000000-0000-4000-8000-000000000602', v_user_id, v_mat_const_id, v_assunto_2, 'iniciante', 'O que é remédio constitucional para acesso a informação própria?', 'Habeas Data (art. 5º, LXXII).'),
    ('00000000-0000-4000-8000-000000000603', v_user_id, v_mat_adm_id, v_assunto_3, 'iniciante', 'Qual emenda incluiu a Eficiência no art. 37?', 'EC nº 19/1998.'),
    ('00000000-0000-4000-8000-000000000604', v_user_id, v_mat_adm_id, v_assunto_4, 'intermediario', 'Judiciário pode revogar ato administrativo do Executivo?', 'Não, apenas anular por ilegalidade.')
  on conflict (id) do nothing;
end $$;
