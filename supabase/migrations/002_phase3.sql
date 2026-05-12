-- Push subscriptions for web push notifications
create table if not exists public.push_subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.users(id) on delete cascade,
  subscription jsonb not null,
  created_at timestamptz not null default now()
);
create unique index if not exists push_subscriptions_user_endpoint_idx
  on public.push_subscriptions (user_id, (subscription->>'endpoint'));
alter table public.push_subscriptions enable row level security;
create policy "Users manage own subscriptions" on public.push_subscriptions
  for all using (auth.uid() = user_id);

-- Shared track tokens for curriculum sharing
create table if not exists public.shared_tracks (
  id uuid primary key default uuid_generate_v4(),
  track_id uuid not null references public.learning_tracks(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(24), 'hex'),
  created_at timestamptz not null default now(),
  view_count integer not null default 0
);
alter table public.shared_tracks enable row level security;
create policy "Track owners manage shares" on public.shared_tracks
  for all using (
    exists (
      select 1 from public.learning_tracks lt
      where lt.id = shared_tracks.track_id and lt.user_id = auth.uid()
    )
  );
-- Anyone can read shared tracks (for the public share page)
create policy "Anyone can view shares" on public.shared_tracks
  for select using (true);
-- Note: shared track/topic reads are handled via the service role in the API,
-- so no additional RLS policies on learning_tracks or topics are needed here.
-- Adding cross-table policies between shared_tracks <-> learning_tracks causes
-- infinite recursion in Postgres RLS.
