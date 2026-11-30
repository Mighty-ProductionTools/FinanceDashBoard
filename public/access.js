(() => {
  const form = document.getElementById('login-form');
  const button = document.getElementById('login-submit');
  const message = document.getElementById('access-message');
  let loaded = false;
  async function request(path, options = {}) {
    const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...options });
    let result;
    try { result = await response.json(); } catch { throw new Error('No fue posible conectar con el acceso privado.'); }
    if (!response.ok) throw Object.assign(new Error(result.error || 'No fue posible completar la solicitud.'), { status: response.status });
    return result;
  }
  async function enter() {
    const snapshot = await request('/api/dashboard');
    window.MIGHTY_DATA = snapshot;
    if (loaded) return location.reload();
    const app = document.createElement('script'); app.src = 'app.js';
    app.addEventListener('load', () => {
      loaded = true;
      document.getElementById('login-panel').hidden = true;
      document.getElementById('dashboard-main').hidden = false;
      window.dispatchEvent(new Event('resize'));
    });
    app.addEventListener('error', () => { message.textContent = 'No se pudo abrir el dashboard. Recarga la página.'; });
    document.body.appendChild(app);
  }
  form.addEventListener('submit', async event => {
    event.preventDefault(); button.disabled = true; message.textContent = 'Comprobando tu acceso…';
    const password = document.getElementById('password');
    try {
      await request('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: document.getElementById('email').value, password: password.value }) });
      password.value = ''; await enter();
    } catch (error) { message.textContent = error.message; }
    finally { password.value = ''; button.disabled = false; }
  });
  document.getElementById('logout').addEventListener('click', async () => {
    try { await request('/api/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); location.reload(); }
    catch (error) { window.alert(error.message); }
  });
  enter().catch(error => { message.textContent = error.status === 401 ? 'Ingresa con tu cuenta autorizada.' : error.message; });
})();
