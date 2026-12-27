const stubs = new Map([
  ['../src/errors.js', 'errors.mjs'],
  ['../src/d1.js', 'd1.mjs'],
  ['../v3/repository.js', 'repository.mjs'],
  ['../src/validation.js', 'validation.mjs'],
  ['../v4/auth.js', 'v4-auth.mjs']
]);

export async function resolve(specifier, context, nextResolve) {
  if (context.parentURL?.endsWith('/sources/prototype-local/v6/sync.js') && stubs.has(specifier)) {
    return {
      url: new URL(`./stubs/${stubs.get(specifier)}`, import.meta.url).href,
      shortCircuit: true
    };
  }
  return nextResolve(specifier, context);
}
