function assert(condition, message) {
  if (!condition) throw new TypeError(message);
}

const AUTH_STORAGE_KEY = "flamquiz.auth-storage-key.v1";

function parsedSession(value) {
  try {
    const session = typeof value === "string" ? JSON.parse(value) : value;
    return session && typeof session.access_token === "string" && session.access_token.length > 0
      && typeof session.refresh_token === "string" && session.refresh_token.length > 0
      && typeof session.user?.id === "string" && session.user.id.length > 0 ? session : null;
  } catch {
    return null;
  }
}

function findSessionKey(storage) {
  try {
    const indexed = storage.getItem(AUTH_STORAGE_KEY);
    if (indexed && parsedSession(storage.getItem(indexed))) return indexed;
    if (indexed) storage.removeItem(AUTH_STORAGE_KEY);
    if (typeof storage.length === "number" && typeof storage.key === "function") {
      for (let index = 0; index < storage.length; index += 1) {
        const key = storage.key(index);
        if (!key || !/^sb-.*-auth-token$/.test(key)) continue;
        if (parsedSession(storage.getItem(key))) {
          try { storage.setItem(AUTH_STORAGE_KEY, key); } catch {}
          return key;
        }
      }
    }
  } catch {}
  return null;
}

export function createBrowserAuthStorage(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== "function" || typeof storage.setItem !== "function"
    || typeof storage.removeItem !== "function") throw new TypeError("persistent auth storage is required");
  return Object.freeze({
    getItem(key) { return storage.getItem(key); },
    setItem(key, value) {
      storage.setItem(key, value);
      if (parsedSession(value)) {
        try { storage.setItem(AUTH_STORAGE_KEY, key); } catch {}
      }
    },
    removeItem(key) {
      storage.removeItem(key);
      try {
        if (storage.getItem(AUTH_STORAGE_KEY) === key) storage.removeItem(AUTH_STORAGE_KEY);
      } catch {}
    },
    getLastSession() {
      try {
        const key = findSessionKey(storage);
        return key ? parsedSession(storage.getItem(key)) : null;
      } catch {
        return null;
      }
    }
  });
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
    async getOfflineSession() {
      return typeof storage?.getLastSession === "function" ? await storage.getLastSession() : null;
    },
    onChange(callback) {
      assert(typeof callback === "function", "auth callback is required");
      const result = client.auth.onAuthStateChange((event, session) => callback(event, session ?? null));
      return () => result?.data?.subscription?.unsubscribe?.();
    }
  });
}
