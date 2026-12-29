alter table flamquiz.conversion_intents
  add column external_call_state text not null default 'not_started',
  add column external_call_started_at timestamptz,
  add column external_call_settled_at timestamptz,
  add constraint conversion_intents_external_call_state_check
    check (external_call_state in ('not_started', 'in_flight', 'accepted', 'rejected', 'unknown'));
