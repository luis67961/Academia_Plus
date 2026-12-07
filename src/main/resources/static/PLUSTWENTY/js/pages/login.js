import { auth } from '../services/auth.js';
import { validators } from '../core/rules.js';
import { LOGO_SVG } from '../ui/logo.js';
import { toast, alert } from '../ui/feedback.js';
await auth.silentLogout();
document.querySelectorAll('[data-logo]').forEach(element => {
    element.innerHTML = LOGO_SVG(Number(element.dataset.logo));
});
const form = document.getElementById('login-form');
const errorBox = document.getElementById('login-error');
const submitButton = document.getElementById('login-submit');
const showError = message => {
    errorBox.querySelector('span').textContent = message;
    errorBox.classList.remove('hidden', 'shake');
    void errorBox.offsetWidth;
    errorBox.classList.add('shake');
};
document.getElementById('toggle-pass').addEventListener('click', event => {
    const input = document.getElementById('login-pass');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    event.currentTarget.innerHTML = `<i class="fa-solid fa-eye${show ? '-slash' : ''}"></i>`;
});
form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitButton.disabled)
        return;
    errorBox.classList.add('hidden');
    const username = form.username.value.trim();
    const password = form.password.value;
    if (!validators.email(username)) {
        showError('Ingresa el correo electrónico de tu cuenta.');
        return;
    }
    if (!password) {
        showError('Ingresa tu contraseña.');
        return;
    }
    submitButton.disabled = true;
    submitButton.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i><span>Validando credenciales…</span>';
    const result = await auth.login(username, password);
    if (!result.ok) {
        submitButton.disabled = false;
        submitButton.innerHTML = '<span>Ingresar al sistema</span><i class="fa-solid fa-arrow-right"></i>';
        showError(result.error);
        return;
    }
    const role = result.user.rol === 'admin' ? 'Administrador' : 'Estudiante';
    toast(`¡Bienvenido, ${result.user.nombre.split(' ')[0]}! (${role})`);
    setTimeout(() => location.href = auth.home(result.user), 450);
});
document.getElementById('forgot-link').addEventListener('click', event => {
    event.preventDefault();
    alert('Recuperar contraseña', '', 'info', 'Por seguridad, el restablecimiento lo realiza la administración de la academia.<br><br><b>Secretaría:</b> (01) 480-2020<br><b>Correo:</b> admin@plustwenty.edu.pe');
});
