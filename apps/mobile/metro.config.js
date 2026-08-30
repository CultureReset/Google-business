const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');
const fs = require('node:fs');

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);

// The app imports @gbp/core straight from source, which lives outside this
// package, so Metro has to watch the whole workspace.
config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(workspaceRoot, 'node_modules'),
];

// Hierarchical lookup stays ON deliberately. pnpm gives every package its own
// nested node_modules inside the virtual store, so Metro has to walk up from
// the importing file to find a package's own dependencies (expo-modules-core
// inside expo, for instance). Disabling it -- the usual advice for a hoisted
// yarn workspace -- breaks resolution here.
config.resolver.unstable_enableSymlinks = true;

// @gbp/core is ESM-correct TypeScript: relative imports carry a .js specifier
// that resolves to the .ts source. Next does this with extensionAlias; Metro
// needs the same mapping spelled out.
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName.startsWith('.') && moduleName.endsWith('.js')) {
    const dir = path.dirname(context.originModulePath);
    const candidate = path.resolve(dir, `${moduleName.slice(0, -3)}.ts`);
    if (fs.existsSync(candidate)) {
      return { type: 'sourceFile', filePath: candidate };
    }
  }
  return originalResolveRequest
    ? originalResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
