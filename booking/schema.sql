-- 约课平台 · 数据库（Supabase / PostgreSQL）
-- 在 Supabase 的 SQL Editor 里整段运行一次即可；重复运行也安全（函数会被替换，表已存在就跳过）。
-- 学生和老师都只能通过下面的函数读写；表本身开了 RLS 且没有任何 policy，匿名 key 直接查表什么也拿不到。

-- 只用 Postgres 自带的 gen_random_uuid()，不需要扩展

-- ---------- 表 ----------
create table if not exists students (
  id         text primary key,                 -- rebecca / jade …（和今日任务页的 #id 一样）
  name       text not null,
  token      text not null unique,             -- 学生专属链接里的密钥
  dur_min    int  not null default 60,         -- 每节课时长（Lexy / Xiangxiang = 120）
  hours_left numeric,                          -- 剩余课时（null = 学生页不显示）
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists settings (
  k text primary key,
  v jsonb not null
);

-- 每周可约时间（老师时区；wd = 0 周日 … 6 周六；分钟数，例如 19:00 = 1140）
create table if not exists avail (
  id      serial primary key,
  wd      int not null check (wd between 0 and 6),
  start_m int not null check (start_m between 0 and 1440),
  end_m   int not null check (end_m between 0 and 1440 and end_m > start_m)
);

-- 不可约的日子（老师时区的日期，含首尾）
create table if not exists blocks (
  id       serial primary key,
  day_from date not null,
  day_to   date not null check (day_to >= day_from),
  reason   text
);

create table if not exists bookings (
  id         uuid primary key default gen_random_uuid(),
  student_id text not null references students(id),
  start_at   timestamptz not null,
  dur_min    int not null,
  status     text not null default 'booked' check (status in ('booked','cancelled','done','noshow','leave')),
  note       text,                            -- 学生：这节课想练什么
  by_teacher boolean not null default false,
  created_at timestamptz not null default now(),
  changed_at timestamptz
);
create index if not exists bookings_start on bookings (start_at);

-- 提问 q / 课程意见 fb
create table if not exists posts (
  id         uuid primary key default gen_random_uuid(),
  student_id text references students(id),    -- 匿名意见 = null
  kind       text not null check (kind in ('q','fb')),
  body       text not null,
  reply      text,
  public     boolean not null default false,  -- 老师勾选后进「常见问题」，不显示是谁问的
  seen       boolean not null default false,  -- 老师已读
  created_at timestamptz not null default now(),
  replied_at timestamptz
);

create table if not exists admin_keys (key text primary key);

alter table students   enable row level security;
alter table settings   enable row level security;
alter table avail      enable row level security;
alter table blocks     enable row level security;
alter table bookings   enable row level security;
alter table posts      enable row level security;
alter table admin_keys enable row level security;

insert into settings values
  ('tz',        '"America/New_York"'),  -- 老师排课时区
  ('notice_h',  '24'),                  -- 至少提前几小时约 / 改 / 取消
  ('horizon_d', '28'),                  -- 学生能看到未来几天
  ('step_min',  '60'),                  -- 时间格间隔
  ('max_open',  '8'),                   -- 每个学生最多同时约几节
  ('notice',    '""')                   -- 学生页顶部公告
on conflict (k) do nothing;

-- ---------- 内部工具 ----------
create or replace function _set(p_k text) returns jsonb
language sql stable security definer set search_path = public as
$$ select v from settings where k = p_k $$;

create or replace function _stu(p_token text) returns students
language plpgsql stable security definer set search_path = public as $$
declare s students;
begin
  select * into s from students where token = p_token and active;
  if not found then raise exception '链接无效，请找老师要新的约课链接' using errcode = 'P0001'; end if;
  return s;
end $$;

create or replace function _admin(p_key text) returns void
language plpgsql stable security definer set search_path = public as $$
begin
  if p_key is null or not exists (select 1 from admin_keys where key = p_key) then
    raise exception '老师密钥不对' using errcode = 'P0001';
  end if;
end $$;

-- 某段时间里还空着的开始时间（p_skip = 改课时忽略自己原来那节）
create or replace function _slots(p_dur int, p_from timestamptz, p_to timestamptz, p_skip uuid default null)
returns setof timestamptz
language sql stable security definer set search_path = public as $$
  with c as (
    select _set('tz')#>>'{}' as tz, (_set('step_min'))::text::int as step, (_set('notice_h'))::text::int as nh
  ), cand as (
    select ((d::date)::timestamp + make_interval(mins => a.start_m + n * c.step)) at time zone c.tz as ts,
           d::date as day
    from c,
         generate_series((p_from at time zone c.tz)::date, (p_to at time zone c.tz)::date, interval '1 day') d
         join avail a on a.wd = extract(dow from d)::int
         cross join generate_series(0, 1440) n
    where a.start_m + n * c.step + p_dur <= a.end_m
  )
  select ts from cand, c
  where ts >= p_from and ts < p_to
    and ts >= now() + make_interval(hours => c.nh)
    and not exists (select 1 from blocks b where cand.day between b.day_from and b.day_to)
    and not exists (select 1 from bookings k
                    where k.status = 'booked' and k.id is distinct from p_skip
                      and tstzrange(k.start_at, k.start_at + make_interval(mins => k.dur_min))
                       && tstzrange(cand.ts, cand.ts + make_interval(mins => p_dur)))
  order by ts
$$;

create or replace function _post_json(p posts) returns jsonb
language sql stable as $$
  select jsonb_build_object('id', p.id, 'kind', p.kind, 'body', p.body, 'reply', p.reply,
                            'public', p.public, 'at', p.created_at, 'replied_at', p.replied_at)
$$;

-- ---------- 学生 ----------
create or replace function st_get(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s students := _stu(p_token);
begin
  return jsonb_build_object(
    'me', jsonb_build_object('id', s.id, 'name', s.name, 'dur', s.dur_min, 'hours_left', s.hours_left),
    'notice_h', _set('notice_h'), 'notice', _set('notice'), 'tz', _set('tz'),
    'slots', coalesce((select jsonb_agg(t) from _slots(s.dur_min, now(), now() + make_interval(days => (_set('horizon_d'))::text::int)) t), '[]'),
    'upcoming', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'start', start_at, 'dur', dur_min, 'note', note) order by start_at)
                          from bookings where student_id = s.id and status = 'booked' and start_at + make_interval(mins => dur_min) > now()), '[]'),
    'done', (select count(*) from bookings where student_id = s.id and status = 'done'),
    'past', coalesce((select jsonb_agg(x order by x->>'start' desc) from (
                        select jsonb_build_object('start', start_at, 'dur', dur_min, 'status', status) x
                        from bookings where student_id = s.id and start_at < now() and status <> 'cancelled'
                        order by start_at desc limit 6) q), '[]'),
    'mine', coalesce((select jsonb_agg(_post_json(p) order by p.created_at desc) from posts p where p.student_id = s.id), '[]'),
    'faq', coalesce((select jsonb_agg(jsonb_build_object('q', body, 'a', reply) order by replied_at desc)
                     from posts where public and reply is not null), '[]')
  );
end $$;

create or replace function st_book(p_token text, p_start timestamptz, p_note text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s students := _stu(p_token); b bookings;
begin
  perform pg_advisory_xact_lock(4242);
  if (select count(*) from bookings where student_id = s.id and status = 'booked' and start_at > now())
     >= (_set('max_open'))::text::int then
    raise exception '已经约了很多节了，先上完几节再约吧' using errcode = 'P0001';
  end if;
  if not exists (select 1 from _slots(s.dur_min, p_start, p_start + interval '1 second') t where t = p_start) then
    raise exception '这个时间刚刚被约走或已经不能约了，换一个吧' using errcode = 'P0001';
  end if;
  insert into bookings (student_id, start_at, dur_min, note)
  values (s.id, p_start, s.dur_min, nullif(left(trim(p_note), 300), '')) returning * into b;
  return jsonb_build_object('id', b.id, 'start', b.start_at);
end $$;

create or replace function _own_open(s students, p_id uuid) returns bookings
language plpgsql stable security definer set search_path = public as $$
declare b bookings;
begin
  select * into b from bookings where id = p_id and student_id = s.id and status = 'booked';
  if not found then raise exception '找不到这节课' using errcode = 'P0001'; end if;
  if b.start_at < now() + make_interval(hours => (_set('notice_h'))::text::int) then
    raise exception '离上课不到 % 小时，网上不能改了，请直接微信找老师', (_set('notice_h'))::text using errcode = 'P0001';
  end if;
  return b;
end $$;

create or replace function st_cancel(p_token text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s students := _stu(p_token); b bookings := _own_open(s, p_id);
begin
  update bookings set status = 'cancelled', changed_at = now() where id = b.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function st_move(p_token text, p_id uuid, p_start timestamptz) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s students := _stu(p_token); b bookings := _own_open(s, p_id);
begin
  perform pg_advisory_xact_lock(4242);
  if not exists (select 1 from _slots(b.dur_min, p_start, p_start + interval '1 second', b.id) t where t = p_start) then
    raise exception '这个时间刚刚被约走或已经不能约了，换一个吧' using errcode = 'P0001';
  end if;
  update bookings set start_at = p_start, changed_at = now() where id = b.id;
  return jsonb_build_object('id', b.id, 'start', p_start);
end $$;

create or replace function st_post(p_token text, p_kind text, p_body text, p_anon boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare s students := _stu(p_token); n int;
begin
  if p_kind not in ('q','fb') then raise exception '类型不对' using errcode = 'P0001'; end if;
  if length(trim(coalesce(p_body, ''))) < 2 then raise exception '写点内容再发吧' using errcode = 'P0001'; end if;
  if length(p_body) > 2000 then raise exception '太长啦，2000 字以内' using errcode = 'P0001'; end if;
  -- 防刷：每人每天最多 20 条（匿名的也算在内，但不记名字）
  select count(*) into n from posts where student_id = s.id and created_at > now() - interval '1 day';
  if n >= 20 then raise exception '今天发得太多了，明天再来吧' using errcode = 'P0001'; end if;
  insert into posts (student_id, kind, body)
  values (case when p_kind = 'fb' and p_anon then null else s.id end, p_kind, trim(p_body));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- 老师 ----------
create or replace function ad_get(p_key text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform _admin(p_key);
  return jsonb_build_object(
    'settings', (select jsonb_object_agg(k, v) from settings),
    'students', coalesce((select jsonb_agg(to_jsonb(s) order by s.name) from students s), '[]'),
    'avail',    coalesce((select jsonb_agg(to_jsonb(a) order by a.wd, a.start_m) from avail a), '[]'),
    'blocks',   coalesce((select jsonb_agg(to_jsonb(b) order by b.day_from) from blocks b where b.day_to >= current_date - 30), '[]'),
    'bookings', coalesce((select jsonb_agg(to_jsonb(k) || jsonb_build_object('name', s.name) order by k.start_at)
                          from bookings k join students s on s.id = k.student_id
                          where k.start_at > now() - interval '45 days'), '[]'),
    'posts',    coalesce((select jsonb_agg(to_jsonb(p) || jsonb_build_object('name', s.name) order by p.created_at desc)
                          from posts p left join students s on s.id = p.student_id), '[]')
  );
end $$;

create or replace function ad_slots(p_key text, p_dur int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform _admin(p_key);
  return coalesce((select jsonb_agg(t) from _slots(p_dur, now(), now() + make_interval(days => (_set('horizon_d'))::text::int)) t), '[]');
end $$;

-- 老师代约 / 改时间：不受 24 小时和可约时间限制，只查撞课（p_force 连撞课也不管）
create or replace function ad_book(p_key text, p_student text, p_start timestamptz, p_dur int default null,
                                   p_id uuid default null, p_force boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare d int; bid uuid;
begin
  perform _admin(p_key);
  perform pg_advisory_xact_lock(4242);
  d := coalesce(p_dur, (select dur_min from students where id = p_student));
  if d is null then raise exception '没有这个学生' using errcode = 'P0001'; end if;
  if not p_force and exists (select 1 from bookings k where k.status = 'booked' and k.id is distinct from p_id
         and tstzrange(k.start_at, k.start_at + make_interval(mins => k.dur_min)) && tstzrange(p_start, p_start + make_interval(mins => d))) then
    raise exception '和别的课撞了' using errcode = 'P0001';
  end if;
  if p_id is null then
    insert into bookings (student_id, start_at, dur_min, by_teacher) values (p_student, p_start, d, true) returning id into bid;
  else
    update bookings set start_at = p_start, dur_min = d, status = 'booked', changed_at = now() where id = p_id returning id into bid;
  end if;
  return jsonb_build_object('id', bid);
end $$;

create or replace function ad_status(p_key text, p_id uuid, p_status text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  update bookings set status = p_status, changed_at = now() where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

create or replace function ad_reply(p_key text, p_id uuid, p_reply text, p_public boolean) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  update posts set reply = nullif(trim(p_reply), ''), public = p_public, seen = true,
                   replied_at = case when nullif(trim(p_reply), '') is null then null else coalesce(replied_at, now()) end
  where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

create or replace function ad_seen(p_key text, p_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  update posts set seen = true where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

create or replace function ad_block(p_key text, p_from date, p_to date, p_reason text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  insert into blocks (day_from, day_to, reason) values (p_from, p_to, nullif(trim(p_reason), ''));
  return jsonb_build_object('ok', true);
end $$;

create or replace function ad_unblock(p_key text, p_id int) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  delete from blocks where id = p_id;
  return jsonb_build_object('ok', found);
end $$;

-- 整周可约时间一次替换：[{wd, start_m, end_m}, …]
create or replace function ad_set_avail(p_key text, p_rows jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  delete from avail where true;
  insert into avail (wd, start_m, end_m)
  select (r->>'wd')::int, (r->>'start_m')::int, (r->>'end_m')::int from jsonb_array_elements(p_rows) r;
  return jsonb_build_object('ok', true);
end $$;

create or replace function ad_setting(p_key text, p_k text, p_v jsonb) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  if p_k not in ('tz','notice_h','horizon_d','step_min','max_open','notice') then
    raise exception '没有这个设置' using errcode = 'P0001';
  end if;
  if p_k = 'tz' and not exists (select 1 from pg_timezone_names where name = p_v#>>'{}') then
    raise exception '时区写法不对，例如 America/New_York 或 Asia/Shanghai' using errcode = 'P0001';
  end if;
  if p_k in ('notice_h','horizon_d','step_min','max_open')
     and (jsonb_typeof(p_v) <> 'number' or (p_v#>>'{}')::numeric < case when p_k = 'notice_h' then 0 else 1 end
          or (p_k = 'step_min' and (p_v#>>'{}')::numeric < 5)) then
    raise exception '数字不对' using errcode = 'P0001';
  end if;
  insert into settings values (p_k, p_v) on conflict (k) do update set v = excluded.v;
  return jsonb_build_object('ok', true);
end $$;

-- 新建或修改学生；新学生自动生成链接密钥
create or replace function ad_student(p_key text, p_id text, p_name text, p_dur int, p_hours numeric, p_active boolean default true) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare t text;
begin
  perform _admin(p_key);
  if p_id !~ '^[a-z0-9]{2,20}$' then raise exception 'id 只能用小写字母和数字' using errcode = 'P0001'; end if;
  insert into students (id, name, token, dur_min, hours_left, active)
  values (p_id, p_name, p_id || '-' || left(replace(gen_random_uuid()::text, '-', ''), 12), coalesce(p_dur, 60), p_hours, p_active)
  on conflict (id) do update set name = excluded.name, dur_min = excluded.dur_min,
                                 hours_left = excluded.hours_left, active = excluded.active
  returning token into t;
  return jsonb_build_object('token', t);
end $$;

-- ---------- 权限 ----------
revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant usage on schema public to anon;
grant execute on function st_get(text), st_book(text, timestamptz, text), st_cancel(text, uuid),
  st_move(text, uuid, timestamptz), st_post(text, text, text, boolean),
  ad_get(text), ad_slots(text, int), ad_book(text, text, timestamptz, int, uuid, boolean),
  ad_status(text, uuid, text), ad_reply(text, uuid, text, boolean), ad_seen(text, uuid),
  ad_block(text, date, date, text), ad_unblock(text, int), ad_set_avail(text, jsonb),
  ad_setting(text, text, jsonb), ad_student(text, text, text, int, numeric, boolean)
to anon;
