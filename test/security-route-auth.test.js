// Every API route must require a logged-in session unless it is part of the
// login / registration flow. This walks the real Express router so newly added
// routes are covered automatically.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@127.0.0.1:1/test';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

const PUBLIC_ROUTES = new Set([
  'GET /api/auth/line/authorize',
  'GET /api/auth/line/register-authorize',
  'GET /api/auth/line/callback',
  'GET /api/auth/config',
  'POST /api/auth/line/verify',
  'POST /api/auth/register',
  'POST /api/auth/login',
  'GET /api/auth/me',
  'POST /api/auth/logout'
]);

function mountPath(layer) {
  // Express 4 router layers expose the mount path only through the regexp.
  const source = layer.regexp.source;
  if (source === '^\\/?(?=\\/|$)' || source === '^\\/?$') return '';
  return source
    .replace(/^\^/, '')
    .replace(/\\\/\?\(\?=\\\/\|\$\)$/, '')
    .replace(/\\\//g, '/');
}

function collect(stack, prefix, inheritedAuth, out) {
  let routerAuth = inheritedAuth;
  for (const layer of stack) {
    if (layer.route) {
      const names = layer.route.stack.map(s => s.name);
      const methods = Object.keys(layer.route.methods).map(m => m.toUpperCase());
      for (const method of methods) {
        out.push({
          key: `${method} ${prefix}${layer.route.path}`,
          protected: routerAuth || names.includes('requireAuth')
        });
      }
    } else if (layer.name === 'router' && layer.handle.stack) {
      collect(layer.handle.stack, prefix + mountPath(layer), routerAuth, out);
    } else if (layer.name === 'requireAuth') {
      routerAuth = true;
    }
  }
  return out;
}

test('all non-login API routes require authentication', () => {
  const api = require(path.join(root, 'src/routes/index.js'));
  const routes = collect(api.stack, '/api', false, []);
  assert.ok(routes.length > 50, `expected the full API surface, got ${routes.length} routes`);
  const unprotected = routes
    .filter(route => !route.protected && !PUBLIC_ROUTES.has(route.key))
    .map(route => route.key);
  assert.deepEqual(unprotected, []);
});

test('destructive master-data routes are admin-only', () => {
  const api = require(path.join(root, 'src/routes/index.js'));
  const find = (stack, prefix, out = []) => {
    for (const layer of stack) {
      if (layer.route) out.push({ key: `${Object.keys(layer.route.methods)[0].toUpperCase()} ${prefix}${layer.route.path}`, names: layer.route.stack.map(s => s.name) });
      else if (layer.name === 'router' && layer.handle.stack) find(layer.handle.stack, prefix + mountPath(layer), out);
    }
    return out;
  };
  const routes = find(api.stack, '/api');
  for (const key of ['DELETE /api/inventory-master/:code', 'DELETE /api/vaccine-master/:code']) {
    const route = routes.find(r => r.key === key);
    assert.ok(route, `${key} is mounted`);
    assert.ok(route.names.includes('requireAdmin'), `${key} requires admin`);
  }
});

test('server does not expose sticker-print server-side source files', () => {
  const fs = require('node:fs');
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  assert.doesNotMatch(server, /express\.static\(\s*path\.join\(\s*__dirname,\s*"src\/modules\/sticker-print"/);
  assert.match(server, /STICKER_PUBLIC_FILES/);
});
