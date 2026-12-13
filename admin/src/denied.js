import { CLIENT_DENIED_MESSAGE } from './access.js';

export function renderDenied(container, { onLogout }) {
  container.innerHTML = `
    <main class="denied-page">
      <div class="denied-card">
        <div class="logo">
          <span class="logo-mark" aria-hidden="true">S</span>
          <span class="logo-word">SOS</span>
        </div>
        <h1>No access</h1>
        <p>${CLIENT_DENIED_MESSAGE}</p>
        <button type="button" id="denied-logout">Log out</button>
      </div>
    </main>
  `;
  container.querySelector('#denied-logout').addEventListener('click', () => onLogout());
}
