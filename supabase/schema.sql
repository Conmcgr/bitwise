-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── Users (public profile mirroring auth.users) ────────────────────────────
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  preferences jsonb not null default '{
    "theme": "dark",
    "daily_goal_minutes": 15,
    "notifications_enabled": false
  }'::jsonb
);

alter table public.users enable row level security;
create policy "Users can read own profile" on public.users
  for select using (auth.uid() = id);
create policy "Users can update own profile" on public.users
  for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.users
  for insert with check (auth.uid() = id);

-- Auto-create user profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.users (id, email, display_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─── Learning Tracks ─────────────────────────────────────────────────────────
create table if not exists public.learning_tracks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  icon text not null default '📚',
  status text not null default 'active' check (status in ('active', 'paused', 'completed', 'archived')),
  created_at timestamptz not null default now(),
  config jsonb not null default '{
    "difficulty": "beginner",
    "focus_areas": [],
    "custom_instructions": ""
  }'::jsonb
);

alter table public.learning_tracks enable row level security;
create policy "Users manage own tracks" on public.learning_tracks
  for all using (auth.uid() = user_id);

-- ─── Topics ──────────────────────────────────────────────────────────────────
create table if not exists public.topics (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references public.learning_tracks(id) on delete cascade,
  title text not null,
  description text not null default '',
  order_index integer not null default 0,
  parent_topic_id uuid references public.topics(id) on delete set null
);

alter table public.topics enable row level security;
create policy "Users can access topics in own tracks" on public.topics
  for all using (
    exists (
      select 1 from public.learning_tracks lt
      where lt.id = topics.track_id and lt.user_id = auth.uid()
    )
  );

create index if not exists topics_track_id_order_idx on public.topics(track_id, order_index);

-- ─── Content Items ────────────────────────────────────────────────────────────
create table if not exists public.content_items (
  id uuid primary key default uuid_generate_v4(),
  topic_id uuid not null references public.topics(id) on delete cascade,
  type text not null check (type in ('flashcard', 'explainer', 'quiz', 'article_summary', 'exercise')),
  content jsonb not null,
  difficulty integer not null default 1 check (difficulty between 1 and 5),
  source_url text,
  created_at timestamptz not null default now(),
  is_ai_generated boolean not null default true
);

alter table public.content_items enable row level security;
create policy "Users can access content in own tracks" on public.content_items
  for all using (
    exists (
      select 1 from public.topics t
      join public.learning_tracks lt on lt.id = t.track_id
      where t.id = content_items.topic_id and lt.user_id = auth.uid()
    )
  );

create index if not exists content_items_topic_id_idx on public.content_items(topic_id);
create index if not exists content_items_type_idx on public.content_items(type);

-- ─── User Progress ────────────────────────────────────────────────────────────
create table if not exists public.user_progress (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  content_item_id uuid not null references public.content_items(id) on delete cascade,
  status text not null default 'unseen' check (status in ('unseen', 'seen', 'attempted', 'mastered')),
  correct_count integer not null default 0,
  attempt_count integer not null default 0,
  last_seen_at timestamptz,
  next_review_at timestamptz not null default now(),
  ease_factor float not null default 2.5,
  interval_days float not null default 0,
  unique (user_id, content_item_id)
);

alter table public.user_progress enable row level security;
create policy "Users manage own progress" on public.user_progress
  for all using (auth.uid() = user_id);

create index if not exists user_progress_user_id_idx on public.user_progress(user_id);
create index if not exists user_progress_next_review_idx on public.user_progress(user_id, next_review_at);

-- ─── Chat Sessions ────────────────────────────────────────────────────────────
create table if not exists public.chat_sessions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  track_id uuid references public.learning_tracks(id) on delete set null,
  topic_id uuid references public.topics(id) on delete set null,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.chat_sessions enable row level security;
create policy "Users manage own sessions" on public.chat_sessions
  for all using (auth.uid() = user_id);

-- ─── Scraped Articles ─────────────────────────────────────────────────────────
create table if not exists public.scraped_articles (
  id uuid primary key default uuid_generate_v4(),
  url text unique not null,
  title text not null,
  source text not null,
  content text not null default '',
  summary text not null default '',
  relevant_tracks uuid[] not null default '{}',
  scraped_at timestamptz not null default now(),
  published_at timestamptz,
  is_processed boolean not null default false
);

alter table public.scraped_articles enable row level security;
create policy "Authenticated users read articles" on public.scraped_articles
  for select using (auth.role() = 'authenticated');

-- ─── Daily Activity ───────────────────────────────────────────────────────────
create table if not exists public.daily_activity (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  date date not null default current_date,
  items_completed integer not null default 0,
  time_spent_seconds integer not null default 0,
  tracks_touched uuid[] not null default '{}',
  streak_count integer not null default 0,
  unique (user_id, date)
);

alter table public.daily_activity enable row level security;
create policy "Users manage own activity" on public.daily_activity
  for all using (auth.uid() = user_id);

create index if not exists daily_activity_user_date_idx on public.daily_activity(user_id, date desc);
