-- 老师的日历订阅（iPhone 日历订阅这个链接，学生约课/改时间/取消会自动更新）
-- 链接：<rpc>/ical?apikey=<publishable key>&t=<feed token>
-- feed token 另外插入 feed_keys，不放进代码仓库。

create table if not exists feed_keys (token text primary key, created_at timestamptz default now());
alter table feed_keys enable row level security;

-- iPhone 订阅时不带 Accept: text/calendar，所以用 "*/*" 让任何请求都直接拿到日历文本
do $$ begin
  if not exists (select 1 from pg_type where typname = '*/*') then
    create domain "*/*" as bytea;
  end if;
end $$;

create or replace function _ics_esc(s text) returns text language sql immutable as $$
  select replace(replace(replace(replace(coalesce(s, ''), '\', '\\'), ';', '\;'), ',', '\,'), E'\n', '\n')
$$;

drop function if exists ical(text);
create or replace function ical(t text) returns "*/*"
language plpgsql stable security definer set search_path = public as $$
declare out text; nl text := E'\r\n';
begin
  if t is null or not exists (select 1 from feed_keys where token = t) then
    raise exception 'bad token' using errcode = '28000';
  end if;
  select 'BEGIN:VCALENDAR' || nl || 'VERSION:2.0' || nl || 'PRODID:-//book//class//ZH' || nl ||
         'CALSCALE:GREGORIAN' || nl || 'METHOD:PUBLISH' || nl ||
         'X-WR-CALNAME:学生课程' || nl || 'X-WR-TIMEZONE:Asia/Shanghai' || nl ||
         'REFRESH-INTERVAL;VALUE=DURATION:PT15M' || nl || 'X-PUBLISHED-TTL:PT15M' || nl ||
         coalesce(string_agg(
           'BEGIN:VEVENT' || nl ||
           'UID:' || k.id || '@book' || nl ||
           'DTSTAMP:' || to_char(coalesce(k.changed_at, k.created_at, now()) at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') || nl ||
           'LAST-MODIFIED:' || to_char(coalesce(k.changed_at, k.created_at, now()) at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') || nl ||
           'DTSTART:' || to_char(k.start_at at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') || nl ||
           'DTEND:' || to_char((k.start_at + make_interval(mins => k.dur_min)) at time zone 'UTC', 'YYYYMMDD"T"HH24MISS"Z"') || nl ||
           'SUMMARY:' || _ics_esc('class with ' || s.name || case when k.dur_min >= 120 then ' (2h)' else '' end) || nl ||
           case when nullif(trim(k.note), '') is not null then 'DESCRIPTION:' || _ics_esc('想练：' || left(k.note, 60)) || nl else '' end ||
           'BEGIN:VALARM' || nl || 'ACTION:DISPLAY' || nl || 'DESCRIPTION:' || _ics_esc('class with ' || s.name) || nl ||
           'TRIGGER:-PT30M' || nl || 'END:VALARM' || nl ||
           'END:VEVENT' || nl, '' order by k.start_at), '') ||
         'END:VCALENDAR' || nl
  into out
  from bookings k join students s on s.id = k.student_id
  where k.status in ('booked', 'done') and k.start_at > now() - interval '30 days' and k.start_at < now() + interval '120 days';
  perform set_config('response.headers',
    json_build_array(json_build_object('Content-Type', 'text/calendar; charset=utf-8'),
                     json_build_object('Cache-Control', 'no-cache'))::text, true);
  return convert_to(out, 'UTF8');
end $$;

revoke all on function ical(text) from public;
grant execute on function ical(text) to anon;
