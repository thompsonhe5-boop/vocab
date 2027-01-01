-- 老师手机通知（Bark）：学生约课 / 改时间 / 取消时推送，课前 30 分钟再提醒一次。
-- 推送地址存在 notify_cfg（不放进代码仓库），用 ad_notify 设置。
-- 需要 Supabase 的 pg_net（发请求）和 pg_cron（每 5 分钟查一次快上课的）。

create extension if not exists pg_net;
create extension if not exists pg_cron;

create table if not exists notify_cfg (k text primary key, v text);
alter table notify_cfg enable row level security;
alter table bookings add column if not exists reminded_at timestamptz;

create or replace function _when(p_at timestamptz) returns text language sql stable set search_path = public as $$
  select to_char(p_at at time zone (_set('tz') #>> '{}'), 'FMMM/FMDD') || ' 周' ||
         (array['日','一','二','三','四','五','六'])[extract(dow from p_at at time zone (_set('tz') #>> '{}'))::int + 1] || ' ' ||
         to_char(p_at at time zone (_set('tz') #>> '{}'), 'HH24:MI')
$$;

create or replace function _who(p_student text) returns text language sql stable security definer set search_path = public as $$
  select case when coalesce((select v from notify_cfg where k = 'names'), 'on') = 'off' then '学生'
              else coalesce((select name from students where id = p_student), '学生') end
$$;

create or replace function _push(p_title text, p_body text) returns void
language plpgsql volatile security definer set search_path = public, extensions as $$
declare u text := (select v from notify_cfg where k = 'bark_url');
begin
  if u is null or u = '' then return; end if;
  perform net.http_post(
    url := u,
    body := jsonb_build_object('title', p_title, 'body', p_body, 'group', '约课', 'sound', 'minuet'),
    headers := '{"Content-Type": "application/json; charset=utf-8"}'::jsonb);
exception when others then
  raise warning 'push failed: %', sqlerrm;  -- 推送失败不能影响学生约课
end $$;

create or replace function _bk_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare w text := _who(new.student_id); d text := case when new.dur_min >= 120 then '（2小时）' else '' end;
begin
  if tg_op = 'INSERT' then
    if new.status = 'booked' and not new.by_teacher then
      perform _push('新约课：' || w, _when(new.start_at) || d || coalesce(' · 想练：' || nullif(left(trim(new.note), 40), ''), ''));
    end if;
  elsif new.status = 'booked' and old.status = 'booked' and new.start_at <> old.start_at then
    new.reminded_at := null;
    perform _push('改时间：' || w, _when(old.start_at) || ' → ' || _when(new.start_at) || d);
  elsif new.status = 'cancelled' and old.status = 'booked' then
    perform _push('取消了：' || w, _when(old.start_at) || d);
  elsif new.status = 'booked' and old.status <> 'booked' then
    new.reminded_at := null;
    perform _push('恢复：' || w, _when(new.start_at) || d);
  end if;
  return new;
end $$;

drop trigger if exists bk_notify on bookings;
create trigger bk_notify before insert or update of status, start_at on bookings
  for each row execute function _bk_notify();

-- 课前提醒：每 5 分钟跑一次，35 分钟内要开始、还没提醒过的课
create or replace function _remind() returns int
language plpgsql volatile security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select k.* from bookings k
           where k.status = 'booked' and k.reminded_at is null
             and k.start_at > now() and k.start_at <= now() + interval '35 minutes'
           order by k.start_at for update skip locked loop
    perform _push(greatest(1, round(extract(epoch from r.start_at - now()) / 60))::int || ' 分钟后上课：' || _who(r.student_id),
                  _when(r.start_at) || case when r.dur_min >= 120 then '（2小时）' else '' end);
    update bookings set reminded_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 老师设置推送地址 / 要不要写名字，并发一条测试
create or replace function ad_notify(p_key text, p_url text default null, p_names text default null) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
begin
  perform _admin(p_key);
  if p_url is not null then
    if p_url !~ '^https://[a-z0-9.-]+/[A-Za-z0-9]+/?$' then raise exception '推送地址不对' using errcode = 'P0001'; end if;
    insert into notify_cfg values ('bark_url', p_url) on conflict (k) do update set v = excluded.v;
  end if;
  if p_names in ('on', 'off') then
    insert into notify_cfg values ('names', p_names) on conflict (k) do update set v = excluded.v;
  end if;
  perform _push('约课通知已接通 ✅', '学生约课、改时间、取消会通知你，课前 30 分钟也会提醒。');
  return jsonb_build_object('ok', (select v is not null from notify_cfg where k = 'bark_url'));
end $$;

revoke all on function _push(text, text), _remind(), _bk_notify(), _who(text) from public, anon;
revoke all on function ad_notify(text, text, text) from public;
grant execute on function ad_notify(text, text, text) to anon;

select cron.schedule('class-remind', '*/5 * * * *', 'select public._remind()');
