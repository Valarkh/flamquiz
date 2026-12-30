import { assert } from './http.js';

const IDENTIFIER = /^[A-Za-z0-9._:-]{1,128}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PERMISSIONS = new Set(['contribute', 'validate_human', 'validate_automated', 'revoke', 'administer']);

function validIdentifier(value) {
  return typeof value === 'string' && IDENTIFIER.test(value);
}

function validText(value, maximum) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maximum;
}

function validPermission(value) {
  return typeof value === 'string' && PERMISSIONS.has(value);
}

export async function getCatalogueAccountAccess(sql, principal) {
  const registrars = await sql`
    select registrar_id, display_name, status from flamquiz.catalogue_registrars
    where account_id = ${principal.accountId}
  `;
  const registrar = registrars[0];
  if (!registrar || registrar.status !== 'active') return { access: false };
  const permissions = await sql`
    select permission from flamquiz.catalogue_registrar_permissions
    where registrar_id = ${registrar.registrar_id} and status = 'active'
    order by permission
  `;
  return {
    access: true,
    registrar: {
      registrarId: registrar.registrar_id,
      displayName: registrar.display_name,
      permissions: permissions.map(row => row.permission)
    }
  };
}

export async function assertCatalogueAccountPermission(tx, principal, permission) {
  const rows = await tx`
    select r.registrar_id, r.display_name
    from flamquiz.catalogue_registrars r
    join flamquiz.catalogue_registrar_permissions p
      on p.registrar_id = r.registrar_id and p.permission = ${permission}
    where r.account_id = ${principal.accountId}
      and r.status = 'active' and p.status = 'active'
    for update of r, p
  `;
  assert(rows[0], 403, 'CATALOGUE_REGISTRAR_FORBIDDEN', 'active registrar account and permission required');
  return rows[0];
}

export async function assertCatalogueRegistrar(tx, principal, registrarId, permission) {
  assert(validIdentifier(registrarId) && validPermission(permission) && UUID.test(principal?.accountId || ''),
    400, 'CATALOGUE_REGISTRAR_INVALID', 'invalid registrar identity or permission');
  const rows = await tx`
    select r.registrar_id
    from flamquiz.catalogue_registrars r
    join flamquiz.catalogue_registrar_permissions p
      on p.registrar_id = r.registrar_id and p.permission = ${permission}
    where r.registrar_id = ${registrarId}
      and r.account_id = ${principal.accountId}
      and r.status = 'active' and p.status = 'active'
    for update of r, p
  `;
  assert(rows[0], 403, 'CATALOGUE_REGISTRAR_FORBIDDEN', 'active registrar account and permission required');
  return rows[0];
}

export async function recordCatalogueAudit(tx, principal, input) {
  assert(validIdentifier(input.eventType), 400, 'CATALOGUE_AUDIT_INVALID', 'invalid catalogue audit event');
  const rows = await tx`
    insert into flamquiz.catalogue_audit_events(
      event_type, registrar_id, account_id, quiz_id, quiz_version,
      contribution_id, submission_id, validation_id, detail
    ) values (
      ${input.eventType}, ${input.registrarId || null}, ${principal.accountId},
      ${input.quizId || null}, ${input.quizVersion || null},
      ${input.contributionId || null}, ${input.submissionId || null},
      ${input.validationId || null}, ${tx.json(input.detail || {})}
    ) returning audit_id
  `;
  return rows[0];
}

async function assertAdministrator(tx, principal, registrarId) {
  return assertCatalogueRegistrar(tx, principal, registrarId, 'administer');
}

export async function registerCatalogueRegistrar(sql, principal, input) {
  assert(input && typeof input === 'object' && validIdentifier(input.actorRegistrarId)
    && validIdentifier(input.registrarId) && UUID.test(input.accountId || '')
    && validText(input.displayName, 120) && Array.isArray(input.permissions)
    && input.permissions.length > 0 && input.permissions.every(validPermission)
    && new Set(input.permissions).size === input.permissions.length,
  400, 'CATALOGUE_REGISTRAR_INVALID', 'invalid registrar registration');
  return await sql.begin(async tx => {
    await assertAdministrator(tx, principal, input.actorRegistrarId);
    assert(input.accountId !== principal.accountId, 403, 'CATALOGUE_SELF_ADMINISTRATION_FORBIDDEN', 'registrar administration cannot target the authenticated account');
    const rows = await tx`
      insert into flamquiz.catalogue_registrars(
        registrar_id, account_id, display_name, created_by
      ) values (
        ${input.registrarId}, ${input.accountId}, ${input.displayName.trim()}, ${input.actorRegistrarId}
      ) returning registrar_id, account_id, display_name, status, created_at
    `;
    for (const permission of input.permissions) {
      await tx`
        insert into flamquiz.catalogue_registrar_permissions(
          registrar_id, permission, status, granted_by
        ) values (${input.registrarId}, ${permission}, 'active', ${input.actorRegistrarId})
      `;
    }
    await recordCatalogueAudit(tx, principal, {
      eventType: 'catalogue.registrar.registered',
      registrarId: input.actorRegistrarId,
      detail: {
        targetRegistrarId: input.registrarId,
        permissions: [...input.permissions].sort(),
        reason: input.reason === undefined ? null : String(input.reason).slice(0, 2000)
      }
    });
    return rows[0];
  });
}

export async function setCatalogueRegistrarPermission(sql, principal, input) {
  assert(input && typeof input === 'object' && validIdentifier(input.actorRegistrarId)
    && validIdentifier(input.registrarId) && validPermission(input.permission)
    && (input.status === 'active' || input.status === 'revoked'),
  400, 'CATALOGUE_REGISTRAR_PERMISSION_INVALID', 'invalid registrar permission change');
  return await sql.begin(async tx => {
    await assertAdministrator(tx, principal, input.actorRegistrarId);
    const targets = await tx`
      select registrar_id, account_id, status from flamquiz.catalogue_registrars
      where registrar_id = ${input.registrarId} for update
    `;
    assert(targets[0] && targets[0].status === 'active', 409, 'CATALOGUE_REGISTRAR_INACTIVE', 'active target registrar not found');
    assert(targets[0].account_id !== principal.accountId, 403, 'CATALOGUE_SELF_ADMINISTRATION_FORBIDDEN', 'registrar administration cannot target the authenticated account');
    if (input.status === 'active') {
      await tx`
        insert into flamquiz.catalogue_registrar_permissions(
          registrar_id, permission, status, granted_by, granted_at,
          revoked_by, revoked_at, reason
        ) values (
          ${input.registrarId}, ${input.permission}, 'active', ${input.actorRegistrarId}, now(),
          null, null, null
        )
        on conflict (registrar_id, permission) do update set
          status = 'active', granted_by = excluded.granted_by, granted_at = excluded.granted_at,
          revoked_by = null, revoked_at = null, reason = null
      `;
    } else {
      const revoked = await tx`
        update flamquiz.catalogue_registrar_permissions
        set status = 'revoked', revoked_by = ${input.actorRegistrarId}, revoked_at = now(),
          reason = ${input.reason === undefined ? null : String(input.reason).slice(0, 2000)}
        where registrar_id = ${input.registrarId} and permission = ${input.permission} and status = 'active'
        returning registrar_id, permission, status, revoked_at
      `;
      assert(revoked[0], 409, 'CATALOGUE_REGISTRAR_PERMISSION_INACTIVE', 'active registrar permission not found');
    }
    await recordCatalogueAudit(tx, principal, {
      eventType: input.status === 'active' ? 'catalogue.permission.granted' : 'catalogue.permission.revoked',
      registrarId: input.actorRegistrarId,
      detail: { targetRegistrarId: input.registrarId, permission: input.permission }
    });
    return { registrarId: input.registrarId, permission: input.permission, status: input.status };
  });
}

export async function revokeCatalogueRegistrar(sql, principal, input) {
  assert(input && typeof input === 'object' && validIdentifier(input.actorRegistrarId)
    && validIdentifier(input.registrarId), 400, 'CATALOGUE_REGISTRAR_INVALID', 'invalid registrar revocation');
  return await sql.begin(async tx => {
    await assertAdministrator(tx, principal, input.actorRegistrarId);
    const targets = await tx`
      select account_id from flamquiz.catalogue_registrars
      where registrar_id = ${input.registrarId} for update
    `;
    assert(targets[0], 409, 'CATALOGUE_REGISTRAR_INACTIVE', 'active registrar not found');
    assert(targets[0].account_id !== principal.accountId, 403, 'CATALOGUE_SELF_ADMINISTRATION_FORBIDDEN', 'registrar administration cannot target the authenticated account');
    const rows = await tx`
      update flamquiz.catalogue_registrars
      set status = 'revoked', revoked_at = now(), revoked_by = ${input.actorRegistrarId},
        revocation_reason = ${input.reason === undefined ? null : String(input.reason).slice(0, 2000)}
      where registrar_id = ${input.registrarId} and status = 'active'
      returning registrar_id, status, revoked_at
    `;
    assert(rows[0], 409, 'CATALOGUE_REGISTRAR_INACTIVE', 'active registrar not found');
    await tx`
      update flamquiz.catalogue_registrar_permissions
      set status = 'revoked', revoked_by = ${input.actorRegistrarId}, revoked_at = now(),
        reason = ${input.reason === undefined ? null : String(input.reason).slice(0, 2000)}
      where registrar_id = ${input.registrarId} and status = 'active'
    `;
    await recordCatalogueAudit(tx, principal, {
      eventType: 'catalogue.registrar.revoked',
      registrarId: input.actorRegistrarId,
      detail: { targetRegistrarId: input.registrarId }
    });
    return rows[0];
  });
}

export async function setCatalogueRegistrarStatus(sql, principal, input) {
  assert(input && typeof input === 'object' && validIdentifier(input.actorRegistrarId)
    && validIdentifier(input.registrarId) && (input.status === 'active' || input.status === 'revoked'),
  400, 'CATALOGUE_REGISTRAR_INVALID', 'invalid registrar status change');
  if (input.status === 'revoked') assert(validText(input.reason, 2000), 400, 'CATALOGUE_REVOCATION_INVALID', 'revocation reason is required');
  return await sql.begin(async tx => {
    await assertAdministrator(tx, principal, input.actorRegistrarId);
    const targets = await tx`
      select account_id, status from flamquiz.catalogue_registrars
      where registrar_id = ${input.registrarId} for update
    `;
    assert(targets[0], 404, 'CATALOGUE_REGISTRAR_NOT_FOUND', 'registrar not found');
    assert(targets[0].account_id !== principal.accountId, 403, 'CATALOGUE_SELF_ADMINISTRATION_FORBIDDEN', 'registrar administration cannot target the authenticated account');
    assert(targets[0].status !== input.status, 409, 'CATALOGUE_REGISTRAR_STATUS_UNCHANGED', 'registrar already has this status');
    const reason = input.reason === undefined ? null : String(input.reason).slice(0, 2000);
    const rows = input.status === 'revoked'
      ? await tx`
          update flamquiz.catalogue_registrars
          set status = 'revoked', revoked_at = now(), revoked_by = ${input.actorRegistrarId}, revocation_reason = ${reason}
          where registrar_id = ${input.registrarId} and status = 'active'
          returning registrar_id, status, revoked_at
        `
      : await tx`
          update flamquiz.catalogue_registrars
          set status = 'active', revoked_at = null, revoked_by = null, revocation_reason = null
          where registrar_id = ${input.registrarId} and status = 'revoked'
          returning registrar_id, status, revoked_at
        `;
    assert(rows[0], 409, 'CATALOGUE_REGISTRAR_STATUS_CONFLICT', 'registrar status changed concurrently');
    if (input.status === 'revoked') {
      await tx`
        update flamquiz.catalogue_registrar_permissions
        set status = 'revoked', revoked_by = ${input.actorRegistrarId}, revoked_at = now(), reason = ${reason}
        where registrar_id = ${input.registrarId} and status = 'active'
      `;
    }
    await recordCatalogueAudit(tx, principal, {
      eventType: input.status === 'active' ? 'catalogue.registrar.activated' : 'catalogue.registrar.deactivated',
      registrarId: input.actorRegistrarId,
      detail: { targetRegistrarId: input.registrarId, reason }
    });
    return rows[0];
  });
}

export async function listCatalogueRegistrars(sql, principal, actorRegistrarId) {
  return await sql.begin(async tx => {
    await assertAdministrator(tx, principal, actorRegistrarId);
    const registrars = await tx`
      select registrar_id, display_name, status, created_at, revoked_at, revocation_reason
      from flamquiz.catalogue_registrars order by created_at, registrar_id
    `;
    const permissions = await tx`
      select registrar_id, permission, status, granted_at, revoked_at, reason
      from flamquiz.catalogue_registrar_permissions order by registrar_id, permission
    `;
    return registrars.map(registrar => ({
      registrarId: registrar.registrar_id,
      displayName: registrar.display_name,
      status: registrar.status,
      createdAt: registrar.created_at,
      revokedAt: registrar.revoked_at,
      revocationReason: registrar.revocation_reason,
      permissions: permissions.filter(row => row.registrar_id === registrar.registrar_id).map(row => ({
        permission: row.permission,
        status: row.status,
        grantedAt: row.granted_at,
        revokedAt: row.revoked_at,
        reason: row.reason
      }))
    }));
  });
}
