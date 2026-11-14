-- Pode rodar quantas vezes quiser: só cria o que ainda não existe.

create table if not exists unidades (
  id            serial primary key,
  slug          text not null unique,          -- vira o endereço: /revenda/<slug>
  nome          text not null,                 -- aparece na página: "Protein House <nome>"
  cidade        text not null default '',      -- usado no título: "Revenda o Reset em <cidade>"
  whatsapp      text not null,                 -- só números, com 55 + DDD
  meta_pixel_id text not null default '',
  ativo         boolean not null default true,
  criado_em     timestamptz not null default now()
);

create table if not exists usuarios (
  id          serial primary key,
  nome        text not null,
  email       text not null unique,
  senha_hash  text not null,
  papel       text not null check (papel in ('admin', 'gerente')),
  unidade_id  integer references unidades(id) on delete set null,
  ativo       boolean not null default true,
  criado_em   timestamptz not null default now()
);

create table if not exists leads (
  id            serial primary key,
  unidade_id    integer references unidades(id) on delete set null,
  nome          text not null,
  cidade        text not null,
  whatsapp      text not null,
  momento       text not null default '',
  pacote        text not null default '',
  status        text not null default 'novo'
                check (status in ('novo', 'em_conversa', 'virou_revendedora', 'nao_seguiu')),
  observacao    text not null default '',
  utm_source    text not null default '',
  utm_medium    text not null default '',
  utm_campaign  text not null default '',
  utm_content   text not null default '',
  utm_term      text not null default '',
  fbclid        text not null default '',
  gclid         text not null default '',
  pagina        text not null default '',
  referrer      text not null default '',
  criado_em     timestamptz not null default now()
);
create index if not exists leads_unidade_data on leads (unidade_id, criado_em desc);

create table if not exists cliques (
  id            serial primary key,
  unidade_id    integer references unidades(id) on delete set null,
  botao         text not null default '',
  utm_source    text not null default '',
  utm_campaign  text not null default '',
  utm_content   text not null default '',
  criado_em     timestamptz not null default now()
);
create index if not exists cliques_unidade_data on cliques (unidade_id, criado_em desc);

-- ---------- CRM (v2) ----------
alter table leads add column if not exists proximo_contato date;
alter table leads add column if not exists responsavel_id integer references usuarios(id) on delete set null;
alter table leads add column if not exists atualizado_em timestamptz not null default now();

alter table leads drop constraint if exists leads_status_check;
alter table leads add constraint leads_status_check
  check (status in ('novo', 'em_conversa', 'negociando', 'virou_revendedora', 'nao_seguiu'));

create table if not exists lead_atividades (
  id          serial primary key,
  lead_id     integer not null references leads(id) on delete cascade,
  usuario_id  integer references usuarios(id) on delete set null,
  tipo        text not null check (tipo in ('nota', 'status', 'responsavel', 'retorno', 'whatsapp')),
  texto       text not null default '',
  criado_em   timestamptz not null default now()
);
create index if not exists lead_atividades_lead on lead_atividades (lead_id, criado_em desc);
create index if not exists leads_proximo_contato on leads (proximo_contato) where proximo_contato is not null;
