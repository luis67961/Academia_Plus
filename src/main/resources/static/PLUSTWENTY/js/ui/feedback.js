const swal = () => globalThis.Swal;
export const toast = (message, icon = 'success') => swal().fire({
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 2500,
    timerProgressBar: true,
    icon,
    title: message
});
export const alert = (title, text = '', icon = 'info', html = '') => swal().fire({
    title,
    text: html ? undefined : text,
    html: html || undefined,
    icon,
    confirmButtonText: 'Entendido',
    confirmButtonColor: '#2563eb'
});
