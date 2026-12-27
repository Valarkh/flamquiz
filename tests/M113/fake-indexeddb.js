const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));

class FakeObjectStore {
  constructor(transaction, name) {
    this.transaction = transaction;
    this.name = name;
  }
  get(key) {
    return this.transaction.request('get', this.name, key);
  }
  getAll() {
    return this.transaction.request('getAll', this.name);
  }
  put(value) {
    return this.transaction.request('put', this.name, value);
  }
  delete(key) {
    return this.transaction.request('delete', this.name, key);
  }
}

class FakeTransaction {
  constructor(database, names, mode) {
    this.database = database;
    this.names = names;
    this.mode = mode;
    this.working = null;
    this.pending = 0;
    this.finished = false;
    this.completing = false;
    this.error = null;
    this.ready = database.tail;
    let release;
    database.tail = new Promise(resolve => { release = resolve; });
    this.release = release;
    queueMicrotask(() => this.maybeComplete());
  }
  objectStore(name) {
    if (!this.names.includes(name)) throw new Error('Store hors transaction : ' + name);
    return new FakeObjectStore(this, name);
  }
  ensureWorking() {
    if (this.working) return;
    this.working = {};
    for (const [name, records] of Object.entries(this.database.stores)) {
      this.working[name] = new Map(clone([...records.entries()]));
    }
  }
  request(method, store, argument) {
    const request = { result: undefined, error: null, onsuccess: null, onerror: null };
    this.pending++;
    queueMicrotask(async () => {
      await this.ready;
      if (this.finished) return;
      try {
        this.ensureWorking();
        const owner = this.database.owner;
        const failureIndex = owner.failures.findIndex(failure => failure.store === store && failure.method === method);
        if (failureIndex >= 0) {
          const [failure] = owner.failures.splice(failureIndex, 1);
          throw failure.error;
        }
        const records = this.working[store];
        if (!records) throw new Error('Store absent : ' + store);
        let result;
        if (method === 'get') result = records.get(argument);
        else if (method === 'getAll') result = [...records.values()];
        else if (method === 'put') {
          if (!argument || argument.key == null) throw new Error('Clé absente');
          records.set(argument.key, clone(argument));
          result = argument.key;
        } else if (method === 'delete') {
          records.delete(argument);
          result = undefined;
        } else throw new Error('Méthode inconnue : ' + method);
        request.result = clone(result);
        if (request.onsuccess) request.onsuccess({ target: request });
      } catch (error) {
        request.error = error;
        this.error = error;
        if (request.onerror) request.onerror({ target: request });
        this.abort(error);
      } finally {
        this.pending--;
        queueMicrotask(() => this.maybeComplete());
      }
    });
    return request;
  }
  maybeComplete() {
    if (this.finished || this.completing || this.pending) return;
    this.completing = true;
    queueMicrotask(async () => {
      await this.ready;
      if (this.finished) {
        this.completing = false;
        return;
      }
      if (this.pending) {
        this.completing = false;
        this.maybeComplete();
        return;
      }
      const owner = this.database.owner;
      if (owner.failCommit) {
        owner.failCommit = false;
        this.abort(new Error('Échec de commit fixture'));
        this.completing = false;
        return;
      }
      this.ensureWorking();
      this.database.stores = this.working;
      this.finished = true;
      this.completing = false;
      if (this.oncomplete) this.oncomplete({ target: this });
      this.release();
    });
  }
  abort(error) {
    if (this.finished) return;
    this.finished = true;
    this.error = error || this.error || new Error('Transaction annulée');
    queueMicrotask(() => {
      if (this.onabort) this.onabort({ target: this });
      this.release();
    });
  }
}

class FakeDatabase {
  constructor(owner, name, version = 1, stores = {}) {
    this.owner = owner;
    this.name = name;
    this.version = version;
    this.stores = {};
    this.tail = Promise.resolve();
    this.onversionchange = null;
    for (const [store, records] of Object.entries(stores)) {
      this.stores[store] = new Map(records.map(record => [record.key, clone(record)]));
    }
    this.objectStoreNames = { contains: name => Object.prototype.hasOwnProperty.call(this.stores, name) };
  }
  createObjectStore(name, options) {
    if (!this.stores[name]) this.stores[name] = new Map();
    return { name, keyPath: options?.keyPath };
  }
  transaction(names, mode) {
    for (const name of names) if (!this.stores[name]) throw new Error('Store absent : ' + name);
    return new FakeTransaction(this, names, mode);
  }
  close() {}
}

class FakeIndexedDB {
  constructor() {
    this.databases = new Map();
    this.failures = [];
    this.failCommit = false;
    this.failOpen = false;
  }
  open(name, version = 1) {
    const request = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
    queueMicrotask(() => {
      try {
        if (this.failOpen) {
          this.failOpen = false;
          throw new Error('Ouverture IndexedDB refusée');
        }
        let database = this.databases.get(name);
        const created = !database;
        if (!database) {
          database = new FakeDatabase(this, name, 0);
          this.databases.set(name, database);
        }
        request.result = database;
        if (created || database.version < version) {
          if (request.onupgradeneeded) request.onupgradeneeded({ target: request });
          database.version = version;
        }
        if (request.onsuccess) request.onsuccess({ target: request });
      } catch (error) {
        request.error = error;
        if (request.onerror) request.onerror({ target: request });
      }
    });
    return request;
  }
  seed(name, stores = {}, version = 1) {
    const database = new FakeDatabase(this, name, version, stores);
    this.databases.set(name, database);
    return database;
  }
  failNext(store, method, message = 'Erreur IndexedDB fixture') {
    this.failures.push({ store, method, error: new Error(message) });
  }
  all(name, store) {
    const database = this.databases.get(name);
    if (!database?.stores[store]) return [];
    return clone([...database.stores[store].values()]);
  }
}

module.exports = { FakeIndexedDB, clone };
