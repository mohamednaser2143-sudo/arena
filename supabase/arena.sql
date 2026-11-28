-- =====================================================================
--  BASEPLATE ARENA — database setup
--  Run this in the SAME Supabase project as Fight On A Baseplate
--  (it uses the same accounts, friends and admin tools).
--  Supabase → SQL Editor → New query → paste everything → Run.
--  Safe to run again later; it keeps everyone's progress.
-- =====================================================================

create table if not exists public.fps_profiles (
  id            uuid primary key references public.profiles(id) on delete cascade,
  xp            integer not null default 0,
  level         integer not null default 1,
  credits       integer not null default 250,
  kills         integer not null default 0,
  deaths        integer not null default 0,
  headshots     integer not null default 0,
  wins          integer not null default 0,
  matches       integer not null default 0,
  damage        bigint  not null default 0,
  play_seconds  integer not null default 0,
  owned         text[]  not null default '{}',
  weapon_levels jsonb   not null default '{}',
  loadout       jsonb   not null default '{"primary":"ar","secondary":"pistol","melee":"knife","utility":"grenade"}',
  gear          jsonb   not null default '{}',
  equipped      jsonb   not null default '{"skin":"skin_default","name":"name_white"}',
  last_submit   timestamptz
);

create table if not exists public.fps_items (
  id text primary key,          -- w:weapon  a:attachment  c:camo  s:cosmetic
  kind text not null,           -- weapon | attach | camo | skin | name | emote
  price int not null
);
-- ⭐ Battle Pass progress (added in v1.6 — safe to run on an existing database)
alter table public.fps_profiles add column if not exists bp_season  int     not null default 1;
alter table public.fps_profiles add column if not exists bp_xp      int     not null default 0;
alter table public.fps_profiles add column if not exists bp_premium boolean not null default false;
alter table public.fps_profiles add column if not exists bp_claimed text[]  not null default '{}';
create table if not exists public.fps_bp_rewards (
  season int not null, tier int not null, track text not null check (track in ('free','premium')),
  reward text not null,          -- 's:cosmetic', 'c:camo' or 'coins:N'
  primary key (season, tier, track)
);
alter table public.fps_bp_rewards enable row level security;
delete from public.fps_bp_rewards where season = 1;
insert into public.fps_bp_rewards (season, tier, track, reward) values
  (1,1,'free','s:emote_salute'),
  (1,1,'premium','s:outfit_ranger'),
  (1,2,'premium','coins:100'),
  (1,3,'free','coins:150'),
  (1,3,'premium','s:emote_chicken'),
  (1,4,'premium','c:toxic'),
  (1,5,'free','s:skin_beanie'),
  (1,5,'premium','coins:150'),
  (1,6,'premium','s:skin_antlers'),
  (1,7,'free','c:snowcamo'),
  (1,7,'premium','s:outfit_lumber'),
  (1,8,'premium','c:prism'),
  (1,9,'free','coins:200'),
  (1,9,'premium','s:emote_pushups'),
  (1,10,'premium','c:ice'),
  (1,11,'free','s:name_frost'),
  (1,11,'premium','coins:200'),
  (1,12,'premium','s:skin_headphones'),
  (1,13,'free','s:emote_shiver'),
  (1,13,'premium','s:outfit_astro'),
  (1,14,'premium','s:outfit_sand'),
  (1,15,'free','c:sandstorm'),
  (1,15,'premium','s:emote_guitar'),
  (1,16,'premium','coins:200'),
  (1,17,'free','coins:250'),
  (1,17,'premium','c:lava'),
  (1,18,'premium','s:name_lava'),
  (1,19,'free','s:outfit_explorer'),
  (1,19,'premium','c:matrix'),
  (1,20,'premium','s:outfit_yeti'),
  (1,21,'free','s:emote_jacks'),
  (1,21,'premium','coins:250'),
  (1,22,'premium','s:emote_floss'),
  (1,23,'free','coins:250'),
  (1,23,'premium','c:aurora'),
  (1,24,'premium','s:outfit_pharaoh'),
  (1,25,'free','c:autumn'),
  (1,25,'premium','s:skin_tophat'),
  (1,26,'premium','c:storm'),
  (1,27,'free','s:skin_cowboy'),
  (1,27,'premium','s:outfit_lava'),
  (1,28,'premium','coins:300'),
  (1,29,'free','coins:300'),
  (1,29,'premium','s:emote_backflip'),
  (1,30,'premium','c:dragon'),
  (1,31,'free','s:name_toxic'),
  (1,31,'premium','s:outfit_mecha'),
  (1,32,'premium','coins:350'),
  (1,33,'free','coins:300'),
  (1,33,'premium','c:void'),
  (1,34,'premium','c:inferno'),
  (1,35,'free','c:jungle'),
  (1,35,'premium','s:skin_flame'),
  (1,36,'premium','coins:400'),
  (1,37,'free','c:plasma'),
  (1,37,'premium','s:emote_victory'),
  (1,38,'premium','s:outfit_phantom'),
  (1,39,'premium','c:nebula'),
  (1,40,'free','s:emote_robot'),
  (1,40,'premium','s:outfit_frostking');
grant select on public.fps_bp_rewards to anon, authenticated;
revoke insert, update, delete on public.fps_bp_rewards from anon, authenticated;
drop policy if exists "bp rewards readable" on public.fps_bp_rewards;
create policy "bp rewards readable" on public.fps_bp_rewards for select using (true);

-- new players start with 250 coins
alter table public.fps_profiles alter column credits set default 250;

insert into public.fps_items (id, kind, price) values
  ('w:ar','weapon',0),
  ('w:smg','weapon',300),
  ('w:shotgun','weapon',450),
  ('w:sniper','weapon',600),
  ('w:burst','weapon',400),
  ('w:dmr','weapon',500),
  ('w:lmg','weapon',900),
  ('w:rpg','weapon',1000),
  ('w:pistol','weapon',0),
  ('w:revolver','weapon',350),
  ('w:uzi','weapon',300),
  ('w:knife','weapon',0),
  ('w:katana','weapon',450),
  ('w:bat','weapon',250),
  ('w:grenade','weapon',0),
  ('w:flash','weapon',200),
  ('w:smoke','weapon',200),
  ('w:medkit','weapon',300),
  ('w:pickaxe','weapon',0),
  ('w:overdrive','weapon',0),
  ('a:iron','attach',0),
  ('a:reddot','attach',150),
  ('a:holo','attach',200),
  ('a:classic','attach',0),
  ('a:x2','attach',300),
  ('a:x4','attach',450),
  ('a:x8','attach',600),
  ('a:comp','attach',250),
  ('a:supp','attach',300),
  ('a:longb','attach',250),
  ('a:extmag','attach',250),
  ('a:fastmag','attach',250),
  ('a:grip','attach',200),
  ('a:laser','attach',200),
  ('c:none','camo',0),
  ('c:forest','camo',150),
  ('c:desert','camo',150),
  ('c:urban','camo',200),
  ('c:tiger','camo',300),
  ('c:neon','camo',450),
  ('c:ruby','camo',500),
  ('c:gold','camo',900),
  ('c:diamond','camo',1400),
  ('c:galaxy','camo',1800),
  ('c:snowcamo','camo',-1),
  ('c:sandstorm','camo',-1),
  ('c:autumn','camo',-1),
  ('c:jungle','camo',-1),
  ('c:toxic','camo',-1),
  ('c:ice','camo',-1),
  ('c:lava','camo',-1),
  ('c:aurora','camo',-1),
  ('c:dragon','camo',-1),
  ('c:void','camo',-1),
  ('c:plasma','camo',-1),
  ('c:prism','camo',-1),
  ('c:matrix','camo',-1),
  ('c:storm','camo',-1),
  ('c:inferno','camo',-1),
  ('c:nebula','camo',-1),
  ('c:biohazard','camo',-1),
  ('c:cyberwave','camo',-1),
  ('c:hellfire','camo',-1),
  ('c:icecrystal','camo',-1),
  ('c:voidrift','camo',-1),
  ('c:golddragon','camo',-1),
  ('c:neonstrike','camo',-1),
  ('c:solarflare','camo',-1),
  ('c:shadowsmoke','camo',-1),
  ('s:skin_default','skin',0),
  ('s:skin_cap','skin',150),
  ('s:skin_ninja','skin',300),
  ('s:skin_wizard','skin',400),
  ('s:skin_viking','skin',500),
  ('s:skin_knight','skin',600),
  ('s:skin_robot','skin',800),
  ('s:skin_crown','skin',1000),
  ('s:skin_halo','skin',1200),
  ('s:name_white','name',0),
  ('s:name_cyan','name',200),
  ('s:name_pink','name',200),
  ('s:name_red','name',200),
  ('s:name_purple','name',250),
  ('s:name_gold','name',300),
  ('s:name_rainbow','name',1000),
  ('s:outfit_default','outfit',0),
  ('s:outfit_soldier','outfit',250),
  ('s:outfit_arctic','outfit',300),
  ('s:outfit_desert','outfit',300),
  ('s:outfit_ninja','outfit',400),
  ('s:outfit_agent','outfit',450),
  ('s:outfit_zombie','outfit',500),
  ('s:outfit_neon','outfit',700),
  ('s:outfit_robot','outfit',800),
  ('s:outfit_royal','outfit',1000),
  ('s:outfit_gold','outfit',1500),
  ('s:emote_wave','emote',0),
  ('s:emote_cheer','emote',0),
  ('s:emote_sit','emote',150),
  ('s:emote_bow','emote',150),
  ('s:emote_laugh','emote',200),
  ('s:emote_groove','emote',0),
  ('s:emote_dance','emote',250),
  ('s:emote_hype','emote',400),
  ('s:emote_wiggle','emote',500),
  ('s:emote_runman','emote',600),
  ('s:emote_disco','emote',700),
  ('s:emote_twist','emote',800),
  ('s:emote_flex','emote',300),
  ('s:emote_spin','emote',300),
  ('s:skin_beanie','skin',-1),
  ('s:skin_cowboy','skin',-1),
  ('s:skin_antlers','skin',-1),
  ('s:skin_tophat','skin',-1),
  ('s:skin_headphones','skin',-1),
  ('s:skin_flame','skin',-1),
  ('s:name_frost','name',-1),
  ('s:name_lava','name',-1),
  ('s:name_toxic','name',-1),
  ('s:outfit_explorer','outfit',-1),
  ('s:outfit_ranger','outfit',-1),
  ('s:outfit_lumber','outfit',-1),
  ('s:outfit_sand','outfit',-1),
  ('s:outfit_yeti','outfit',-1),
  ('s:outfit_lava','outfit',-1),
  ('s:outfit_astro','outfit',-1),
  ('s:outfit_pharaoh','outfit',-1),
  ('s:outfit_mecha','outfit',-1),
  ('s:outfit_phantom','outfit',-1),
  ('s:outfit_hazmat','outfit',-1),
  ('s:outfit_cybersuit','outfit',-1),
  ('s:outfit_infernolord','outfit',-1),
  ('s:outfit_frostlord','outfit',-1),
  ('s:outfit_voidwalker','outfit',-1),
  ('s:outfit_golddragon','outfit',-1),
  ('s:outfit_neonstrike','outfit',-1),
  ('s:outfit_solar','outfit',-1),
  ('s:outfit_reaper','outfit',-1),
  ('s:outfit_frostking','outfit',-1),
  ('s:emote_salute','emote',-1),
  ('s:emote_shiver','emote',-1),
  ('s:emote_jacks','emote',-1),
  ('s:emote_robot','emote',-1),
  ('s:emote_chicken','emote',-1),
  ('s:emote_pushups','emote',-1),
  ('s:emote_guitar','emote',-1),
  ('s:emote_floss','emote',-1),
  ('s:emote_backflip','emote',-1),
  ('s:emote_victory','emote',-1)
on conflict (id) do update set kind = excluded.kind, price = excluded.price;

create table if not exists public.fps_matches (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  mode text not null, online boolean not null default false, diff text, won boolean not null default false,
  kills int not null default 0, deaths int not null default 0, headshots int not null default 0,
  damage int not null default 0, seconds int not null default 0, xp int not null default 0, credits int not null default 0
);
create index if not exists fps_matches_user on public.fps_matches (user_id, created_at desc);
create index if not exists fps_matches_time on public.fps_matches (created_at);

create table if not exists public.fps_missions (
  id text primary key, period text not null check (period in ('daily','weekly')),
  stat text not null, goal int not null, reward_xp int not null, reward_credits int not null, title text not null
);
insert into public.fps_missions (id, period, stat, goal, reward_xp, reward_credits, title) values
  ('ad_kills',   'daily','kills',     25, 80,  60,'Get 25 kills'),
  ('ad_hs',      'daily','headshots', 10, 80,  60,'Land 10 headshot kills'),
  ('ad_matches', 'daily','matches',   3,  60,  50,'Play 3 matches'),
  ('ad_wins',    'daily','wins',      1,  80,  70,'Win a match'),
  ('ad_damage',  'daily','damage',    3000,70, 50,'Deal 3,000 damage'),
  ('ad_gungame', 'daily','gungame',   1,  70,  60,'Play a Gun Game match'),
  ('ad_duel',    'daily','duelwins',  1,  90,  70,'Win a Duel'),
  ('ad_mp',      'daily','mp',        1,  80,  60,'Play an online match'),
  ('ad_minutes', 'daily','minutes',   20, 60,  50,'Play for 20 minutes'),
  ('aw_kills',   'weekly','kills',    250,400, 350,'Get 250 kills'),
  ('aw_hs',      'weekly','headshots',80, 400, 350,'Land 80 headshot kills'),
  ('aw_wins',    'weekly','wins',     10, 400, 350,'Win 10 matches'),
  ('aw_matches', 'weekly','matches',  25, 350, 300,'Play 25 matches'),
  ('aw_insane',  'weekly','insane',   5,  450, 400,'Play 5 matches vs Insane bots'),
  ('aw_duel',    'weekly','duelwins', 8,  450, 400,'Win 8 Duels'),
  ('aw_damage',  'weekly','damage',   40000,400,350,'Deal 40,000 damage'),
  ('aw_mp',      'weekly','mp',       8,  450, 400,'Play 8 online matches'),
  ('aw_minutes', 'weekly','minutes',  180,350, 300,'Play for 3 hours')
on conflict (id) do update set stat=excluded.stat, goal=excluded.goal, reward_xp=excluded.reward_xp, reward_credits=excluded.reward_credits, title=excluded.title, period=excluded.period;

create table if not exists public.fps_mission_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  period_key text not null, mission text not null references public.fps_missions(id) on delete cascade,
  progress int not null default 0, claimed boolean not null default false,
  primary key (user_id, period_key, mission)
);

-- ---------------------------------------------------------------- security
alter table public.fps_profiles enable row level security;
alter table public.fps_items enable row level security;
alter table public.fps_matches enable row level security;
alter table public.fps_missions enable row level security;
alter table public.fps_mission_progress enable row level security;
drop policy if exists "fps profiles public" on public.fps_profiles;
create policy "fps profiles public" on public.fps_profiles for select using (true);
drop policy if exists "fps items public" on public.fps_items;
create policy "fps items public" on public.fps_items for select using (true);
drop policy if exists "fps own matches" on public.fps_matches;
create policy "fps own matches" on public.fps_matches for select using (user_id = auth.uid());
drop policy if exists "fps missions public" on public.fps_missions;
create policy "fps missions public" on public.fps_missions for select using (true);
drop policy if exists "fps own progress" on public.fps_mission_progress;
create policy "fps own progress" on public.fps_mission_progress for select using (user_id = auth.uid());
grant select on public.fps_profiles, public.fps_items, public.fps_matches, public.fps_missions, public.fps_mission_progress to anon, authenticated;
revoke insert, update, delete on public.fps_profiles, public.fps_items, public.fps_matches, public.fps_missions, public.fps_mission_progress from anon, authenticated;

-- ---------------------------------------------------------------- helpers
create or replace function public.fps_level_for_xp(total int) returns int
language plpgsql immutable as $$
declare l int := 1; need int; left_xp int := greatest(total, 0);
begin
  loop need := 120 + (l - 1) * 45; exit when left_xp < need or l >= 300; left_xp := left_xp - need; l := l + 1; end loop;
  return l;
end $$;

create or replace function public.fps_owns(p public.fps_profiles, item text) returns boolean
language sql stable as $$
  select item = any(p.owned) or coalesce((select price = 0 from public.fps_items where id = item), false)
$$;

-- your Arena profile (made automatically the first time) + your shared account info
create or replace function public.fps_me() returns jsonb
language plpgsql security definer set search_path = public as $$
declare f public.fps_profiles; pr public.profiles;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into pr from public.profiles where id = auth.uid();
  if pr.id is null then raise exception 'profile missing — run setup.sql from BedWars first'; end if;
  insert into public.fps_profiles (id) values (auth.uid()) on conflict (id) do nothing;
  perform public.fps_bp_check(auth.uid());
  select * into f from public.fps_profiles where id = auth.uid();
  return to_jsonb(f) || jsonb_build_object('username', pr.username, 'is_admin', pr.is_admin, 'banned', pr.banned, 'created_at', pr.created_at);
end $$;

create or replace function public.fps_active_missions()
returns table (id text, period text, stat text, goal int, reward_xp int, reward_credits int, title text, period_key text)
language sql stable as $$
  (select m.id, m.period, m.stat, m.goal, m.reward_xp, m.reward_credits, m.title, public.period_key('daily')
     from public.fps_missions m where m.period = 'daily' order by md5(m.id || public.period_key('daily')) limit 3)
  union all
  (select m.id, m.period, m.stat, m.goal, m.reward_xp, m.reward_credits, m.title, public.period_key('weekly')
     from public.fps_missions m where m.period = 'weekly' order by md5(m.id || public.period_key('weekly')) limit 3)
$$;

-- ---------------------------------------------------------------- matches → XP, credits, missions
-- p: {mode, online, diff, won, kills, deaths, headshots, damage, seconds}
create or replace function public.fps_submit_match(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.fps_profiles; pr public.profiles;
  secs int; k int; d int; hs int; dmg int; won boolean; mode text; diff text; onl boolean;
  mult numeric; xp_gain int; cr_gain int; new_level int; old_level int; m record; amount int; place int; players int; br_bonus int := 0;
begin
  select * into pr from public.profiles where id = auth.uid();
  if pr.id is null then raise exception 'not signed in'; end if;
  if pr.banned then raise exception 'banned'; end if;
  insert into public.fps_profiles (id) values (auth.uid()) on conflict (id) do nothing;
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if me.last_submit is not null and now() - me.last_submit < interval '25 seconds' then raise exception 'too soon'; end if;
  mode := coalesce(p->>'mode', 'ffa'); if mode not in ('ffa','tdm','gungame','duel','br','br2') then mode := 'ffa'; end if;
  onl := coalesce((p->>'online')::boolean, false);
  diff := p->>'diff'; if diff not in ('easy','normal','hard','insane') then diff := null; end if;
  secs := least(greatest(coalesce((p->>'seconds')::int, 0), 0), 3600);
  if me.last_submit is not null then secs := least(secs, greatest(0, extract(epoch from (now() - me.last_submit))::int)); end if;
  k   := least(greatest(coalesce((p->>'kills')::int, 0), 0), 3 + secs / 3);
  d   := least(greatest(coalesce((p->>'deaths')::int, 0), 0), 3 + secs / 2);
  hs  := least(greatest(coalesce((p->>'headshots')::int, 0), 0), k);
  dmg := least(greatest(coalesce((p->>'damage')::int, 0), 0), secs * 120);
  won := coalesce((p->>'won')::boolean, false) and secs >= 60;
  -- XP from playing and fighting. Harder bots = more XP, online = bonus.
  mult := case when onl then 1.3 when diff = 'insane' then 2.0 when diff = 'hard' then 1.5 when diff = 'normal' then 1.0 else 0.5 end;
  if secs < 40 then xp_gain := 0;
  else xp_gain := least(800, round((least(secs, 1800) / 10 + k * 12 + hs * 4 + dmg / 40) * mult)); end if;
  -- Battle Royale: bonus for how long you survived (placement), big bonus for the win
  if mode in ('br','br2') and secs >= 40 then
    players := least(greatest(coalesce((p->>'players')::int, 2), 2), 24);
    place := least(greatest(coalesce((p->>'place')::int, players), 1), players);
    if won then place := 1; end if;
    br_bonus := round((players - place) * 160.0 / (players - 1) * mult);
    xp_gain := least(1100, xp_gain + br_bonus);
  end if;
  cr_gain := round(xp_gain * 0.8) + case when won and mode in ('br','br2') then 100 when won then 25 else 0 end;
  old_level := me.level; new_level := public.fps_level_for_xp(me.xp + xp_gain);
  perform public.fps_bp_check(me.id);
  update public.fps_profiles set xp = xp + xp_gain, bp_xp = bp_xp + xp_gain, level = new_level, credits = credits + cr_gain,
    kills = kills + k, deaths = deaths + d, headshots = headshots + hs, damage = damage + dmg,
    wins = wins + case when won then 1 else 0 end, matches = matches + case when secs >= 40 then 1 else 0 end,
    play_seconds = play_seconds + secs, last_submit = now()
  where id = me.id;
  insert into public.fps_matches (user_id, mode, online, diff, won, kills, deaths, headshots, damage, seconds, xp, credits)
    values (me.id, mode, onl, diff, won, k, d, hs, dmg, secs, xp_gain, cr_gain);
  if secs >= 40 then
    for m in select * from public.fps_active_missions() loop
      amount := case m.stat when 'kills' then k when 'headshots' then hs when 'damage' then dmg when 'matches' then 1
        when 'wins' then (case when won then 1 else 0 end) when 'minutes' then secs / 60
        when 'gungame' then (case when mode = 'gungame' then 1 else 0 end)
        when 'duelwins' then (case when mode = 'duel' and won then 1 else 0 end)
        when 'insane' then (case when diff = 'insane' then 1 else 0 end)
        when 'mp' then (case when onl then 1 else 0 end) else 0 end;
      if amount > 0 then
        insert into public.fps_mission_progress (user_id, period_key, mission, progress) values (me.id, m.period_key, m.id, least(amount, m.goal))
        on conflict (user_id, period_key, mission) do update set progress = least(public.fps_mission_progress.progress + amount, m.goal);
      end if;
    end loop;
  end if;
  return jsonb_build_object('xp_gain', xp_gain, 'credit_gain', cr_gain, 'level', new_level, 'leveled_up', new_level > old_level, 'mult', mult);
end $$;

create or replace function public.fps_get_missions()
returns table (id text, period text, title text, goal int, reward_xp int, reward_credits int, period_key text, progress int, claimed boolean)
language sql stable security definer set search_path = public as $$
  select a.id, a.period, a.title, a.goal, a.reward_xp, a.reward_credits, a.period_key, coalesce(mp.progress, 0), coalesce(mp.claimed, false)
  from public.fps_active_missions() a
  left join public.fps_mission_progress mp on mp.user_id = auth.uid() and mp.period_key = a.period_key and mp.mission = a.id
$$;

create or replace function public.fps_claim_mission(mission_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a record; mp public.fps_mission_progress;
begin
  select * into a from public.fps_active_missions() x where x.id = mission_id;
  if a.id is null then raise exception 'mission not active'; end if;
  select * into mp from public.fps_mission_progress where user_id = auth.uid() and period_key = a.period_key and mission = a.id for update;
  if mp.user_id is null or mp.progress < a.goal then raise exception 'not finished'; end if;
  if mp.claimed then raise exception 'already claimed'; end if;
  update public.fps_mission_progress set claimed = true where user_id = auth.uid() and period_key = a.period_key and mission = a.id;
  perform public.fps_bp_check(auth.uid());
  update public.fps_profiles set xp = xp + a.reward_xp, bp_xp = bp_xp + a.reward_xp, credits = credits + a.reward_credits, level = public.fps_level_for_xp(xp + a.reward_xp) where id = auth.uid();
  return jsonb_build_object('reward_xp', a.reward_xp, 'reward_credits', a.reward_credits);
end $$;

-- ---------------------------------------------------------------- shop
create or replace function public.fps_buy(item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it public.fps_items; me public.fps_profiles;
begin
  select * into it from public.fps_items where id = item;
  if it.id is null then raise exception 'unknown item'; end if;
  if it.price < 0 then raise exception 'this item comes from the Battle Pass or a set'; end if;
  insert into public.fps_profiles (id) values (auth.uid()) on conflict (id) do nothing;
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  if public.fps_owns(me, item) then raise exception 'already owned'; end if;
  if me.credits < it.price then raise exception 'not enough coins'; end if;
  update public.fps_profiles set credits = credits - it.price, owned = array_append(owned, item) where id = me.id returning * into me;
  return jsonb_build_object('credits', me.credits);
end $$;

-- weapon upgrade levels 1→5. Costs: 250, 500, 850, 1300
create or replace function public.fps_upgrade_weapon(weapon text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.fps_profiles; lvl int; cost int;
begin
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.fps_items where id = 'w:' || weapon) then raise exception 'unknown weapon'; end if;
  if not public.fps_owns(me, 'w:' || weapon) then raise exception 'unlock the weapon first'; end if;
  lvl := coalesce((me.weapon_levels->>weapon)::int, 1);
  if lvl >= 5 then raise exception 'already max level'; end if;
  cost := (array[250, 500, 850, 1300])[lvl];
  if me.credits < cost then raise exception 'not enough coins'; end if;
  update public.fps_profiles set credits = credits - cost, weapon_levels = jsonb_set(weapon_levels, array[weapon], to_jsonb(lvl + 1)) where id = me.id returning * into me;
  return jsonb_build_object('credits', me.credits, 'level', lvl + 1);
end $$;

-- save loadout + attachments/camos (only things you own are kept)
create or replace function public.fps_save_loadout(loadout jsonb, gear jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.fps_profiles; k text; w text; g jsonb := '{}'; att jsonb; sl text; a text; camo text; slot_ok boolean;
begin
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  foreach k in array array['primary','secondary','melee','utility'] loop
    w := loadout->>k;
    if w is null or not public.fps_owns(me, 'w:' || w) then raise exception 'you do not own %', coalesce(w, k); end if;
  end loop;
  for w in select jsonb_object_keys(coalesce(gear, '{}')) loop
    att := '{}';
    for sl, a in select key, value #>> '{}' from jsonb_each(coalesce(gear->w->'att', '{}')) loop
      if public.fps_owns(me, 'a:' || a) then att := att || jsonb_build_object(sl, a); end if;
    end loop;
    camo := gear->w->>'camo';
    if camo is null or not public.fps_owns(me, 'c:' || camo) then camo := 'none'; end if;
    g := g || jsonb_build_object(w, jsonb_build_object('att', att, 'camo', camo));
  end loop;
  update public.fps_profiles set loadout = fps_save_loadout.loadout, gear = g where id = me.id;
  return g;
end $$;

create or replace function public.fps_equip(item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it public.fps_items; me public.fps_profiles;
begin
  select * into it from public.fps_items where id = 's:' || item;
  if it.id is null or it.kind not in ('skin','name','outfit') then raise exception 'cannot equip that'; end if;
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if not public.fps_owns(me, it.id) then raise exception 'not owned'; end if;
  update public.fps_profiles set equipped = jsonb_set(equipped, array[it.kind], to_jsonb(item)) where id = me.id returning * into me;
  return me.equipped;
end $$;

-- ---------------------------------------------------------------- 🛒 item shop sets
-- an animated gun skin + matching animated avatar, only sold together (prices in js/config.js → SETS)
create table if not exists public.fps_sets (id text primary key, price int not null, items text[] not null);
alter table public.fps_sets enable row level security;
delete from public.fps_sets;
insert into public.fps_sets (id, price, items) values
  ('toxic',3500,array['c:biohazard','s:outfit_hazmat']),
  ('cyber',4000,array['c:cyberwave','s:outfit_cybersuit']),
  ('inferno',4500,array['c:hellfire','s:outfit_infernolord']),
  ('frost',5000,array['c:icecrystal','s:outfit_frostlord']),
  ('void',5500,array['c:voidrift','s:outfit_voidwalker']),
  ('dragon',6000,array['c:golddragon','s:outfit_golddragon']),
  ('neon',3500,array['c:neonstrike','s:outfit_neonstrike']),
  ('solar',4000,array['c:solarflare','s:outfit_solar']),
  ('reaper',5000,array['c:shadowsmoke','s:outfit_reaper']);
grant select on public.fps_sets to anon, authenticated;
drop policy if exists "sets readable" on public.fps_sets;
create policy "sets readable" on public.fps_sets for select using (true);

create or replace function public.fps_buy_set(set_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.fps_profiles; st public.fps_sets; it text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select * into st from public.fps_sets where id = set_id;
  if st.id is null then raise exception 'unknown set'; end if;
  insert into public.fps_profiles (id) values (auth.uid()) on conflict (id) do nothing;
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if st.items <@ me.owned then raise exception 'you already own this set'; end if;
  if me.credits < st.price then raise exception 'not enough coins'; end if;
  foreach it in array st.items loop if not (it = any(me.owned)) then me.owned := array_append(me.owned, it); end if; end loop;
  update public.fps_profiles set credits = credits - st.price, owned = me.owned where id = me.id returning * into me;
  return jsonb_build_object('credits', me.credits, 'owned', me.owned);
end $$;

-- ---------------------------------------------------------------- admin: reset an account
-- Wipes a player's Baseplate Arena progress (coins, level, guns, skins, battle pass, stats, missions) so they start fresh,
-- like they just joined. Their login and their BedWars stuff are NOT touched. Works on yourself too.
create or replace function public.fps_admin_reset(target uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare f public.fps_profiles;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  delete from public.fps_mission_progress where user_id = target;
  delete from public.fps_matches where user_id = target;
  delete from public.fps_profiles where id = target;
  insert into public.fps_profiles (id) values (target) returning * into f;
  return to_jsonb(f);
end $$;

-- ---------------------------------------------------------------- ⭐ battle pass
-- a new season (bp_season changed in the SQL) starts everyone from tier 1 again
create or replace function public.fps_bp_check(uid uuid) returns void
language sql security definer set search_path = public as $$
  update public.fps_profiles set bp_season = 1, bp_xp = 0, bp_premium = false, bp_claimed = '{}'
  where id = uid and bp_season <> 1
$$;

-- buy the premium track with coins
create or replace function public.fps_bp_buy() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.fps_profiles;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.fps_profiles (id) values (auth.uid()) on conflict (id) do nothing;
  perform public.fps_bp_check(auth.uid());
  select * into me from public.fps_profiles where id = auth.uid() for update;
  if me.bp_premium then raise exception 'you already have the battle pass'; end if;
  if me.credits < 3000 then raise exception 'not enough coins'; end if;
  update public.fps_profiles set credits = credits - 3000, bp_premium = true where id = me.id returning * into me;
  return jsonb_build_object('credits', me.credits, 'bp_premium', true);
end $$;

-- claim every reward you've reached (free, plus premium if you have the pass)
create or replace function public.fps_bp_claim_all() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.fps_profiles; r record; got jsonb := '[]'; tier_now int; k text; coins int := 0;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.fps_profiles (id) values (auth.uid()) on conflict (id) do nothing;
  perform public.fps_bp_check(auth.uid());
  select * into me from public.fps_profiles where id = auth.uid() for update;
  tier_now := least(40, me.bp_xp / 500 + 1);
  for r in select * from public.fps_bp_rewards where season = 1 and tier <= tier_now and (track = 'free' or me.bp_premium) order by tier, track loop
    k := r.track || ':' || r.tier;
    continue when k = any(me.bp_claimed);
    me.bp_claimed := array_append(me.bp_claimed, k);
    if r.reward like 'coins:%' then coins := coins + substr(r.reward, 7)::int;
    elsif not (r.reward = any(me.owned)) then me.owned := array_append(me.owned, r.reward); end if;
    got := got || jsonb_build_array(jsonb_build_object('tier', r.tier, 'track', r.track, 'reward', r.reward));
  end loop;
  update public.fps_profiles set bp_claimed = me.bp_claimed, owned = me.owned, credits = least(2000000000, credits::bigint + coins)::int where id = me.id;
  return jsonb_build_object('rewards', got, 'coins', coins);
end $$;

-- ---------------------------------------------------------------- leaderboards
create or replace function public.fps_leaderboard(stat text default 'xp', weekly boolean default false, lim int default 10)
returns table (username text, level int, value bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if stat not in ('xp','kills','headshots','wins','matches') then stat := 'xp'; end if;
  lim := least(greatest(lim, 1), 100);
  if weekly then
    return query execute format(
      'select p.username, f.level, sum(%s)::bigint as v from public.fps_matches r join public.profiles p on p.id = r.user_id join public.fps_profiles f on f.id = r.user_id
        where r.created_at >= date_trunc(''week'', now() at time zone ''utc'') and not p.banned
        group by p.username, f.level having sum(%s) > 0 order by v desc limit %s',
      case when stat = 'wins' then '(case when r.won then 1 else 0 end)' when stat = 'matches' then '1' else 'r.' || stat end,
      case when stat = 'wins' then '(case when r.won then 1 else 0 end)' when stat = 'matches' then '1' else 'r.' || stat end, lim);
  else
    return query execute format(
      'select p.username, f.level, f.%I::bigint from public.fps_profiles f join public.profiles p on p.id = f.id where not p.banned and f.%I > 0 order by f.%I desc limit %s', stat, stat, stat, lim);
  end if;
end $$;

-- ---------------------------------------------------------------- admin (uses is_admin() from the BedWars setup)
create or replace function public.fps_admin_get(target uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return (select to_jsonb(f) from public.fps_profiles f where id = target);
end $$;

-- changes: {add_xp, add_credits, give_item, weapon, weapon_level}
create or replace function public.fps_admin_update(target uuid, changes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare f public.fps_profiles;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  insert into public.fps_profiles (id) values (target) on conflict (id) do nothing;
  update public.fps_profiles set
    xp = greatest(0, xp + coalesce((changes->>'add_xp')::int, 0)),
    credits = least(2000000000, greatest(0, credits::bigint + coalesce((changes->>'add_credits')::bigint, 0)))::int,
    owned = case when coalesce((changes->>'unlock_all')::boolean, false) then array(select id from public.fps_items order by id)
                 when changes ? 'give_item' and not ((changes->>'give_item') = any(owned)) then array_append(owned, changes->>'give_item') else owned end,
    weapon_levels = case when coalesce((changes->>'max_weapons')::boolean, false) then (select jsonb_object_agg(substr(id, 3), 5) from public.fps_items where kind = 'weapon')
                         when changes ? 'weapon' then jsonb_set(weapon_levels, array[changes->>'weapon'], to_jsonb(least(5, greatest(1, coalesce((changes->>'weapon_level')::int, 1))))) else weapon_levels end
  where id = target returning * into f;
  perform public.fps_bp_check(target);
  if coalesce((changes->>'bp_max')::boolean, false) then
    update public.fps_profiles set bp_xp = greatest(bp_xp, 40 * 500), bp_premium = true where id = target;
  end if;
  update public.fps_profiles set level = public.fps_level_for_xp(xp) where id = target returning * into f;
  return to_jsonb(f);
end $$;

revoke execute on function public.fps_me(), public.fps_submit_match(jsonb), public.fps_claim_mission(text), public.fps_buy(text),
  public.fps_upgrade_weapon(text), public.fps_save_loadout(jsonb, jsonb), public.fps_equip(text),
  public.fps_admin_get(uuid), public.fps_admin_update(uuid, jsonb), public.fps_bp_buy(), public.fps_bp_claim_all(), public.fps_bp_check(uuid), public.fps_admin_reset(uuid), public.fps_buy_set(text) from anon, public;
grant execute on function public.fps_me(), public.fps_submit_match(jsonb), public.fps_claim_mission(text), public.fps_buy(text),
  public.fps_upgrade_weapon(text), public.fps_save_loadout(jsonb, jsonb), public.fps_equip(text),
  public.fps_admin_get(uuid), public.fps_admin_update(uuid, jsonb), public.fps_bp_buy(), public.fps_bp_claim_all(), public.fps_admin_reset(uuid), public.fps_buy_set(text) to authenticated;
