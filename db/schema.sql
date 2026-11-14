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

-- ---------- Kit Reset (v3): a mesma unidade gera a página do Kit ----------
-- `ativo` continua valendo para a página de revenda; `kit_ativo` liga a página do Kit.
alter table unidades add column if not exists kit_ativo boolean not null default false;
alter table unidades add column if not exists kit_whatsapp text not null default '';      -- vazio = usa o whatsapp da unidade
alter table unidades add column if not exists kit_mensagem text not null default '';      -- vazio = mensagem padrão
alter table unidades add column if not exists kit_preco integer not null default 50;       -- em reais
alter table unidades add column if not exists kit_area_entrega text not null default '';
alter table unidades add column if not exists kit_retirada text not null default '';
alter table unidades add column if not exists kit_prazo_entrega text not null default '';
alter table unidades add column if not exists instagram text not null default '';         -- usuário, sem @

-- Visitas e cliques das duas páginas (kit e revenda), com a origem do anúncio.
create table if not exists eventos (
  id            bigserial primary key,
  unidade_id    integer references unidades(id) on delete set null,
  pagina        text not null check (pagina in ('kit', 'revenda')),
  tipo          text not null,                 -- visita, click_whatsapp, click_instagram, open_faq...
  botao         text not null default '',
  detalhe       text not null default '',
  utm_source    text not null default '',
  utm_medium    text not null default '',
  utm_campaign  text not null default '',
  utm_content   text not null default '',
  visitante_id  text not null default '',      -- aleatório, guardado no navegador; sem dado pessoal
  sessao_id     text not null default '',
  dispositivo   text not null default '',      -- celular, tablet, computador
  legado_clique_id integer unique,             -- cliques antigos copiados da tabela `cliques`
  criado_em     timestamptz not null default now()
);
create index if not exists eventos_unidade_data on eventos (unidade_id, criado_em desc);
create index if not exists eventos_pagina_tipo_data on eventos (pagina, tipo, criado_em desc);

-- Copia uma vez os cliques que a página de revenda já registrou.
insert into eventos (unidade_id, pagina, tipo, botao, utm_source, utm_campaign, utm_content, criado_em, legado_clique_id)
select c.unidade_id, 'revenda', 'click_whatsapp', c.botao, c.utm_source, c.utm_campaign, c.utm_content, c.criado_em, c.id
from cliques c
on conflict (legado_clique_id) do nothing;
