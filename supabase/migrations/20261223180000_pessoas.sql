-- Partidas entre pessoas e sincronização do que cada uma tem no aparelho.

-- Salas: só a função "sala" escreve. Quem joga apenas lê.
create table public.salas (
  id uuid primary key,
  brancas uuid references auth.users (id) on delete set null,
  pretas uuid references auth.users (id) on delete set null,
  estado jsonb not null,
  versao integer not null default 0,
  terminada boolean not null default false,
  criada timestamptz not null default now(),
  mudou timestamptz not null default now()
);
create index salas_brancas on public.salas (brancas) where not terminada;
create index salas_pretas on public.salas (pretas) where not terminada;

alter table public.salas enable row level security;
revoke all on public.salas from anon, authenticated;
grant select on public.salas to authenticated;
create policy "quem joga lê a sala" on public.salas for select to authenticated
  using ((select auth.uid()) in (brancas, pretas));
alter publication supabase_realtime add table public.salas;

-- Registros: cópia, um a um, do que o app guarda no aparelho.
create sequence public.registros_ordem;
create table public.registros (
  usuario uuid not null references auth.users (id) on delete cascade,
  tabela text not null check (tabela in (
    'partidas', 'eventos', 'forcas', 'perfil', 'cartoes', 'ciclos', 'repertorio', 'linhas',
    'tatica', 'leituras', 'marcas'
  )),
  chave text not null check (length(chave) between 1 and 200),
  -- Nulo quando o registro foi apagado.
  dados jsonb check (dados is null or pg_column_size(dados) <= 65536),
  -- Ordem em que o servidor recebeu. O aparelho pede só o que veio depois do que já viu.
  ordem bigint not null,
  primary key (usuario, tabela, chave)
);
create unique index registros_ordem_por_usuario on public.registros (usuario, ordem);

alter table public.registros enable row level security;
revoke all on public.registros from anon, authenticated;
grant select on public.registros to authenticated;
create policy "cada um lê os seus registros" on public.registros for select to authenticated
  using (usuario = (select auth.uid()));

-- Recebe os registros mudados. O que outro aparelho mudou no meio volta como conflito, sem gravar.
create function public.enviar_registros(novos jsonb)
returns table (tabela text, chave text, ordem bigint, conflito boolean, dados jsonb)
language plpgsql security definer set search_path = ''
as $$
declare
  eu uuid := (select auth.uid());
  novo record;
  atual public.registros%rowtype;
  nova_ordem bigint;
begin
  if eu is null then
    raise exception 'Entre na conta' using errcode = '42501';
  end if;
  if coalesce((select auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Crie uma conta para sincronizar' using errcode = '42501';
  end if;
  if jsonb_typeof(novos) <> 'array' or jsonb_array_length(novos) > 500 then
    raise exception 'Mande até 500 registros por vez' using errcode = '22023';
  end if;
  -- Um aparelho por vez em cada conta: a ordem nunca aparece fora de sequência para quem lê.
  perform pg_advisory_xact_lock(hashtextextended(eu::text, 0));
  if (select count(*) from public.registros r where r.usuario = eu) > 100000 then
    raise exception 'Limite de registros da conta' using errcode = '54000';
  end if;

  for novo in
    select * from jsonb_to_recordset(novos) as n(tabela text, chave text, visto bigint, dados jsonb)
  loop
    select * into atual from public.registros r
      where r.usuario = eu and r.tabela = novo.tabela and r.chave = novo.chave;
    if found and atual.ordem > coalesce(novo.visto, 0) then
      return query select atual.tabela, atual.chave, atual.ordem, true, atual.dados;
      continue;
    end if;
    nova_ordem := nextval('public.registros_ordem');
    insert into public.registros as r (usuario, tabela, chave, dados, ordem)
      values (eu, novo.tabela, novo.chave, nullif(novo.dados, 'null'::jsonb), nova_ordem)
      on conflict on constraint registros_pkey
      do update set dados = excluded.dados, ordem = excluded.ordem;
    return query select novo.tabela, novo.chave, nova_ordem, false, null::jsonb;
  end loop;
end;
$$;
revoke all on function public.enviar_registros(jsonb) from public, anon;
grant execute on function public.enviar_registros(jsonb) to authenticated;

-- Apaga a conta e tudo o que é dela. Na partida já jogada, o rival fica com os lances, sem o nome.
create function public.apagar_conta()
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  eu uuid := (select auth.uid());
begin
  if eu is null then
    raise exception 'Entre na conta' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.salas s
    where eu in (s.brancas, s.pretas) and s.brancas is not null and s.pretas is not null
      and not s.terminada
  ) then
    raise exception 'Termine a partida antes de apagar a conta' using errcode = '55000';
  end if;
  delete from public.salas s
    where (s.brancas = eu and s.pretas is null) or (s.pretas = eu and s.brancas is null);
  update public.salas s set estado = jsonb_set(jsonb_set(s.estado,
      '{nomes,white}', '"Conta apagada"'), '{jogadores,white}', 'null')
    where s.brancas = eu;
  update public.salas s set estado = jsonb_set(jsonb_set(s.estado,
      '{nomes,black}', '"Conta apagada"'), '{jogadores,black}', 'null')
    where s.pretas = eu;
  delete from auth.users u where u.id = eu;
end;
$$;
revoke all on function public.apagar_conta() from public, anon;
grant execute on function public.apagar_conta() to authenticated;
