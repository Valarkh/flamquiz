function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

export function createSupabaseAuth({ createClient, config, storage }) {
  assert(typeof createClient === "function", "Supabase createClient factory is required");
  assert(config?.url && config?.anonKey, "public Supabase URL and anon key are required");
  const client = createClient(config.url, config.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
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

  return Object.freeze({
    client,
    async signUp(email, password) {
      assert(typeof email === "string" && email.trim(), "email is required");
      assert(typeof password === "string" && password.length > 0, "password is required");
      return unwrap(await client.auth.signUp({ email: email.trim(), password }));
    },
    async signIn(email, password) {
      assert(typeof email === "string" && email.trim(), "email is required");
      assert(typeof password === "string" && password.length > 0, "password is required");
      return unwrap(await client.auth.signInWithPassword({ email: email.trim(), password }));
    },
    async signInAnonymously() {
      return unwrap(await client.auth.signInAnonymously());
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
      return unwrap(await client.auth.refreshSession());
    },
    async signOut() {
      return unwrap(await client.auth.signOut());
    },
    async getSession() {
      const data = await unwrap(await client.auth.getSession());
      return data?.session ?? null;
    },
    onChange(callback) {
      assert(typeof callback === "function", "auth callback is required");
      const result = client.auth.onAuthStateChange((event, session) => callback(event, session ?? null));
      return () => result?.data?.subscription?.unsubscribe?.();
    }
  });
}
