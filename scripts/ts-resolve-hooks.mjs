/**
 * Resolve hook: maps the ESM-correct `./thing.js` specifiers in TypeScript
 * source onto the `./thing.ts` files that actually exist on disk.
 *
 * TypeScript requires .js specifiers in ESM output, bundlers are configured for
 * it (next.config.mjs extensionAlias, metro.config.js), and this gives plain
 * `node --experimental-strip-types` the same ability so scripts and tests can
 * import the source directly.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve as resolvePath } from 'node:path';

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && specifier.endsWith('.js') && context.parentURL?.startsWith('file:')) {
    const parentDir = dirname(fileURLToPath(context.parentURL));
    const candidate = resolvePath(parentDir, specifier.slice(0, -3) + '.ts');
    if (existsSync(candidate)) {
      // Deliberately no `format`: Node must classify the .ts file itself so
      // that type stripping applies, rather than treating it as plain JS.
      return { url: pathToFileURL(candidate).href, shortCircuit: true };
    }
  }
  return nextResolve(specifier, context);
}
