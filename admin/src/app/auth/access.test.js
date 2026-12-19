import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIENT_DENIED_MESSAGE,
  SECTION_DENIED_MESSAGE,
  resolveAdminScreen,
} from './access.js';

const staff = { login: 'dev', role: 'dev', permissions: ['projects', 'users', 'ai'] };
const admin = { login: 'boss', role: 'admin', permissions: ['projects', 'users', 'ai'] };

describe('admin access', () => {
  it('sends visitors without a session to the client sign-in', () => {
    assert.equal(resolveAdminScreen(null, '#/home').screen, 'signin');
    assert.equal(resolveAdminScreen(null, '#/catalog').screen, 'signin');
    assert.equal(resolveAdminScreen(undefined, '#/').screen, 'signin');
  });

  it('shows the Client-denied message', () => {
    const result = resolveAdminScreen({ login: 'plain-client', role: 'client' }, '#/home');
    assert.equal(result.screen, 'denied');
    assert.equal(result.message, 'This account has no access to the admin');
    assert.equal(CLIENT_DENIED_MESSAGE, 'This account has no access to the admin');
  });

  it('lets Dev and Admin open Home', () => {
    assert.equal(resolveAdminScreen(staff, '#/home').screen, 'home');
    assert.equal(resolveAdminScreen(admin, '#/catalog').screen, 'catalog');
  });

  it('blocks a section when the signed-in user lacks its permission', () => {
    const result = resolveAdminScreen({ login: 'boss', role: 'admin', permissions: [] }, '#/users');
    assert.equal(result.screen, 'section-denied');
    assert.equal(result.message, 'You do not have access to this section');
    assert.equal(SECTION_DENIED_MESSAGE, 'You do not have access to this section');
    assert.equal(resolveAdminScreen({ login: 'boss', role: 'admin', permissions: [] }, '#/home').screen, 'home');
  });
});
