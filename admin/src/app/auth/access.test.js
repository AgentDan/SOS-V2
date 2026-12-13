import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_DENIED_MESSAGE,
  resolveAdminScreen,
} from './access.js';

describe('admin access', () => {
  it('sends visitors without a session to Log in', () => {
    assert.equal(resolveAdminScreen(null, '#/home').screen, 'login');
    assert.equal(resolveAdminScreen(null, '#/catalog').screen, 'login');
    assert.equal(resolveAdminScreen(undefined, '#/').screen, 'login');
  });

  it('shows the Client-denied message', () => {
    const result = resolveAdminScreen({ login: 'plain-client', role: 'client' }, '#/home');
    assert.equal(result.screen, 'denied');
    assert.equal(result.message, 'This account has no access to the admin');
    assert.equal(CLIENT_DENIED_MESSAGE, 'This account has no access to the admin');
  });

  it('lets Dev and Admin open Home', () => {
    assert.equal(resolveAdminScreen({ login: 'dev', role: 'dev' }, '#/home').screen, 'home');
    assert.equal(resolveAdminScreen({ login: 'boss', role: 'admin' }, '#/catalog').screen, 'catalog');
  });
});
