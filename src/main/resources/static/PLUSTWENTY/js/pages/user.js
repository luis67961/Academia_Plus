import { initializeApplication } from '../bootstrap/app.js';
import { Shell } from '../ui/shell.js';
import { auth } from '../services/auth.js';
import { notifications } from '../services/store.js';
import { docs } from '../export/documents.js';
await initializeApplication({ loadData: true });
document.addEventListener('click', event => {
    const button = event.target.closest('[data-print-recibo]');
    if (button)
        docs.printRecibo(button.dataset.printRecibo);
});
await Promise.all([notifications.refreshCount(), notifications.refreshList(0, 100)]);
const { user, estudiante, updateNotifBadges } = await import('../usuario/context.js');
if (user && !estudiante) {
    document.body.innerHTML = '<div class="p-8 text-center"><h2 class="text-xl font-bold text-red-600">Error de vinculación</h2><p class="mt-2 text-slate-600">Esta cuenta no tiene un expediente de estudiante asociado.</p><button id="logout-unlinked" class="btn btn-primary mt-4">Salir</button></div>';
    document.getElementById('logout-unlinked').addEventListener('click', () => auth.logout());
}
else if (user && estudiante) {
    const [{ InicioView }, { MatriculasView }, { PensionesView }, { HistorialView }, { ReportarView }, { PerfilView }, { NotificacionesView }] = await Promise.all([
        import('../usuario/vistas/inicio.js'),
        import('../usuario/vistas/matriculas.js'),
        import('../usuario/vistas/pensiones.js'),
        import('../usuario/vistas/historial.js'),
        import('../usuario/vistas/reportar.js'),
        import('../usuario/vistas/perfil.js'),
        import('../usuario/vistas/notificaciones.js')
    ]);
    Shell.init({
        views: {
            inicio: InicioView,
            matriculas: MatriculasView,
            pensiones: PensionesView,
            historial: HistorialView,
            reportar: ReportarView,
            perfil: PerfilView,
            notificaciones: NotificacionesView
        },
        defaultView: 'inicio',
        user,
        onRender: updateNotifBadges
    });
    updateNotifBadges();
}
