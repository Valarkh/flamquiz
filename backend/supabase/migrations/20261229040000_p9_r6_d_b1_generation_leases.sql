alter table flamquiz.ai_generations
  add column owner_id text,
  add column owner_token text,
  add column lease_expires_at timestamptz,
  add column quota_released boolean not null default false;

update flamquiz.ai_generations
set quota_released = true
where status in ('failed_retryable', 'failed_final', 'unusable_source')
  and quota_debited = false;

update flamquiz.ai_generations
set owner_id = 'legacy',
  owner_token = md5(random()::text || clock_timestamp()::text || generation_id),
  lease_expires_at = now() + interval '5 minutes'
where status in ('accepted', 'running', 'outcome_unknown')
  and lease_expires_at is null;

alter table flamquiz.ai_generations
  add constraint ai_generations_quota_settlement_check check (not (quota_debited and quota_released));

create index ai_generations_lease_reconciliation
  on flamquiz.ai_generations (status, lease_expires_at);
