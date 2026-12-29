function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

export function createSupabaseAuth({ createClient, config, storage, hooks = null, fetchImpl = globalThis.fetch }) {
  assert(typeof createClient === "function", "Supabase createClient factory is required");
  assert(config?.url && config?.anonKey, "public Supabase URL and anon key are required");
  assert(hooks === null || typeof hooks === "object", "auth hooks must be an object");
  for (const name of ["beforeSignup", "afterSignup", "restoreSession", "beforeRefresh", "afterRefresh"]) {
    assert(hooks?.[name] === undefined || typeof hooks[name] === "function", `auth hook ${name} must be a function`);
  }
  assert(!hooks?.beforeRefresh || typeof fetchImpl === "function", "fetch is required for controlled refresh");
  const client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: hooks ? false : true,
      detectSessionInUrl: true,
      ...(storage ? { storage } : {})
    },
    global: { headers: { "x-application-name": "flamquiz-runtime" } }
  });

  async function unwrap(result) {
    if (result?.error) {
      const error = new Error(result.error.message || "Authentication failed");
      error.code = result.error.code || result.error.name || "AUTH_ERROR";
      throw error;
    }
    return result?.data;
  }

  async function signupMetadata() {
    if (!hooks?.beforeSignup) return null;
    const intent = await hooks.beforeSignup();
    assert(typeof intent?.operationId === "string" && Number.isSafeInteger(intent?.ruleVersion), "signup preflight response is invalid");
    return {
      p9_operation_id: intent.operationId,
      p9_rule_version: intent.ruleVersion
    };
  }

  return Object.freeze({
    client,
    async signUp(email, password) {
      assert(typeof email === "string" && email.trim(), "email is required");
      assert(typeof password === "string" && password.length > 0, "password is required");
      const metadata = await signupMetadata();
      const data = await unwrap(await client.auth.signUp({
        email: email.trim(),
        password,
        ...(metadata ? { options: { data: metadata } } : {})
      }));
      if (metadata) {
        if (data?.session && hooks.afterRefresh) await hooks.afterRefresh(data.session);
        hooks.afterSignup?.();
      }
      return data;
    },
    async signIn(email, password) {
      assert(typeof email === "string" && email.trim(), "email is required");
      assert(typeof password === "string" && password.length > 0, "password is required");
      return unwrap(await client.auth.signInWithPassword({ email: email.trim(), password }));
    },
    async signInAnonymously() {
      const metadata = await signupMetadata();
      const data = await unwrap(await client.auth.signInAnonymously(
        metadata ? { options: { data: metadata } } : undefined
      ));
      if (metadata) {
        if (data?.session && hooks.afterRefresh) await hooks.afterRefresh(data.session);
        hooks.afterSignup?.();
      }
      return data;
    },
    async resetPassword(email, redirectTo) {
      assert(typeof email === "string" && email.trim(), "email is required");
      const options = typeof redirectTo === "string" && redirectTo
        ? { redirectTo }
        : undefined;
      return unwrap(await client.auth.resetPasswordForEmail(email.trim(), options));
    },
    async updatePassword(password) {
      assert(typeof password === "string" && password.length > 0, "password is required");
      return unwrap(await client.auth.updateUser({ password }));
    },
    async refreshSession() {
      if (!hooks?.beforeRefresh) {
        const data = await unwrap(await client.auth.refreshSession());
        if (hooks?.afterRefresh) await hooks.afterRefresh(data?.session ?? null);
        return data;
      }
      const current = (await unwrap(await client.auth.getSession()))?.session ?? null;
      await hooks.beforeRefresh(current);
      assert(typeof current?.refresh_token === "string" && current.refresh_token, "refresh token is required");
      let response;
      try {
        response = await fetchImpl(config.url.replace(/\/$/, "") + "/auth/v1/token?grant_type=refresh_token", {
          method: "POST",
          headers: { apikey: config.anonKey, "content-type": "application/json" },
          body: JSON.stringify({ refresh_token: current.refresh_token }),
          credentials: "omit",
          cache: "no-store",
          redirect: "error"
        });
      } catch {
        const error = new Error("Authentication refresh could not be reached");
        error.code = "NETWORK_UNAVAILABLE";
        error.retryable = true;
        throw error;
      }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.access_token || typeof payload?.refresh_token !== "string") {
        const error = new Error("Authentication refresh failed");
        error.code = response.ok ? "AUTH_REFRESH_OUTCOME_UNKNOWN" : "AUTH_REFRESH_FAILED";
        // A successful HTTP status with an unusable body may still mean that
        // Supabase rotated the refresh token. Do not classify it as a final denial.
        error.retryable = response.ok || response.status >= 500;
        error.status = response.status;
        throw error;
      }
      const next = { ...payload, user: payload.user ?? current.user };
      // Persist the rotated refresh token before the P9 restoration hook. If
      // restoration is temporarily unavailable or denies access, the next
      // attempt must not reuse the already-rotated token from the old session.
      await unwrap(await client.auth.setSession({
        access_token: next.access_token,
        refresh_token: next.refresh_token
      }));
      if (hooks.afterRefresh) await hooks.afterRefresh(next);
      return { session: next, user: next.user };
    },
    async signOut() {
      return unwrap(await client.auth.signOut());
    },
    async getSession({ bypassP9 = false } = {}) {
      const data = await unwrap(await client.auth.getSession());
      const session = data?.session ?? null;
      return !bypassP9 && hooks?.restoreSession ? await hooks.restoreSession(session) : session;
    },
    onChange(callback) {
      assert(typeof callback === "function", "auth callback is required");
      const result = client.auth.onAuthStateChange((event, session) => callback(event, session ?? null));
      return () => result?.data?.subscription?.unsubscribe?.();
    }
  });
}
