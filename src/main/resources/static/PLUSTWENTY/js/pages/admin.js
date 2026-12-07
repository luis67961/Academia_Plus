import { initializeApplication } from '../bootstrap/app.js';
import { Shell } from '../ui/shell.js';
import { docs } from '../export/documents.js';
await initializeApplication({ loadData: true });
document.addEventListener('click', event => {
    const button = event.target.closest('[data-print-recibo]');
    if (button)
        docs.printRecibo(button.dataset.printRecibo);
});
const { admin, updatePendingBadge } = await import('../admin/context.js');
if (admin) {
    const [{ DashboardView }, { MatriculasView }, { EstudiantesView }, { PensionesView }, { PagosView }, { ReportesView }, { UsuariosView }, { ConfiguracionView }, { AuditoriaView }] = await Promise.all([
        import('../admin/vistas/dashboard.js'),
        import('../admin/vistas/matriculas.js'),
        import('../admin/vistas/estudiantes.js'),
        import('../admin/vistas/pensiones.js'),
        import('../admin/vistas/pagos.js'),
        import('../admin/vistas/reportes.js'),
        import('../admin/vistas/usuarios.js'),
        import('../admin/vistas/configuracion.js'),
        import('../admin/vistas/auditoria.js')
    ]);
    Shell.init({
        views: {
            dashboard: DashboardView,
            matriculas: MatriculasView,
            estudiantes: EstudiantesView,
            pensiones: PensionesView,
            pagos: PagosView,
            reportes: ReportesView,
            usuarios: UsuariosView,
            configuracion: ConfiguracionView,
            auditoria: AuditoriaView
        },
        defaultView: 'dashboard',
        user: admin,
        onRender: updatePendingBadge
    });
    updatePendingBadge();
}
