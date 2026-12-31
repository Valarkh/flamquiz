alter table flamquiz.ai_generations
  add column if not exists metrics_version integer,
  add column if not exists attempt_count integer,
  add column if not exists provider_call_count integer,
  add column if not exists generated_bytes integer,
  add column if not exists question_count integer,
  add column if not exists classification_counts jsonb not null default '{}'::jsonb;

alter table flamquiz.ai_generations
  add constraint ai_generations_metrics_version_check
    check (metrics_version is null or metrics_version = 1),
  add constraint ai_generations_attempt_count_check
    check (attempt_count is null or attempt_count >= 0),
  add constraint ai_generations_provider_call_count_check
    check (provider_call_count is null or provider_call_count >= 0),
  add constraint ai_generations_generated_bytes_check
    check (generated_bytes is null or generated_bytes >= 0),
  add constraint ai_generations_question_count_check
    check (question_count is null or question_count >= 0),
  add constraint ai_generations_classification_counts_check
    check (jsonb_typeof(classification_counts) = 'object');

create index if not exists ai_generations_profile_metrics
  on flamquiz.ai_generations (family_id, profile_id, metrics_version, created_at);
