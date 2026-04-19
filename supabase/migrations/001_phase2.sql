-- Phase 2: add topic_tags to scraped_articles for keyword-based relevance matching
alter table public.scraped_articles
  add column if not exists topic_tags text[] not null default '{}',
  add column if not exists key_takeaways text[] not null default '{}',
  add column if not exists flashcard_candidates jsonb not null default '[]'::jsonb,
  add column if not exists quiz_questions jsonb not null default '[]'::jsonb;

create index if not exists scraped_articles_topic_tags_idx
  on public.scraped_articles using gin(topic_tags);

create index if not exists scraped_articles_scraped_at_idx
  on public.scraped_articles(scraped_at desc);
