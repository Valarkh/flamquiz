-- Persist the server's daily-per-quiz reward decision.
-- Existing events remain readable; historical rows keep NULL reward_day/quiz_id.
alter table flamquiz.reward_events
  add column if not exists quiz_id text,
  add column if not exists reward_day date,
  add column if not exists record_bonus boolean not null default false,
  add column if not exists new_record boolean not null default false;

create unique index if not exists reward_events_one_daily_award_idx
  on flamquiz.reward_events(family_id, profile_id, quiz_id, reward_day)
  where stars > 0 and quiz_id is not null and reward_day is not null;
