import { db } from '../../services/store.js';
import { notify } from '../../services/events.js';
import { finance } from '../../core/finance.js';
import { RULES, validators } from '../../core/rules.js';
import { ACADEMIA } from '../../config/constants.js';
import { UI } from '../../ui/ui.js';
import { Shell } from '../../ui/shell.js';
import { Cargando } from '../../ui/loading.js';
import * as fmt from '../../utils/format.js';
import { user, estudiante } from '../context.js';
const ReportarView = {
    title: 'Reportar Pago',
    subtitle: 'Registre su transferencia por Yape o Plin adjuntando la captura del comprobante',
    render(params) {
        const pagosAll = db.all('pagos');
        const conSaldo = finance.pensionesDe(estudiante.id, pagosAll).filter(p => !p.anulada && p.saldo > 0);
        const pensionesPendientes = conSaldo.filter(p => p.disponible > 0);
        const habilitadas = finance.habilitadas(estudiante.id, pagosAll);
        const pedida = params.penId ? pensionesPendientes.find(p => p.id === params.penId) : null;
        const pedidaBloqueada = !!pedida && !habilitadas.ids.has(pedida.id);
        const penFija = pedidaBloqueada ? habilitadas.primera : pedida;
        const fechaMin = fmt.addDays(fmt.today(), -RULES.diasPagoAtras);
        return `
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">

          <div class="lg:col-span-2 space-y-6">
            <div class="card">
              <h3 class="card-title mb-4"><i class="fa-solid fa-receipt"></i> Formulario de Reporte de Pago</h3>

              ${pensionesPendientes.length === 0 ? (conSaldo.length > 0 ? `
                <div class="alert alert-info">
                  <i class="fa-solid fa-hourglass-half text-xl ai"></i>
                  <div><b>Pagos en revisión.</b> Todas tus cuotas pendientes ya tienen un pago reportado que está siendo verificado. Revisa su estado en el <a href="#historial" data-go="historial" class="font-bold underline">Historial de Pagos</a>.</div>
                </div>
              ` : `
                <div class="alert alert-success">
                  <i class="fa-solid fa-circle-check text-xl ai"></i>
                  <div><b>¡Felicitaciones!</b> No tienes pensiones ni cuotas pendientes de pago en este momento.</div>
                </div>
              `) : `
                <form id="form-reportar-pago" class="space-y-5">
                  ${pedidaBloqueada ? `
                  <div class="alert alert-warning text-sm" role="alert">
                    <i class="fa-solid fa-lock ai"></i>
                    <div><b>Primero debe pagar la cuota más antigua.</b> «${fmt.esc(pedida.concepto)}» se habilitará cuando cancele «${fmt.esc(habilitadas.primera.concepto)}».</div>
                  </div>` : ''}

                  <div class="field">
                    <label class="label">Pensión / Cuota a Cancelar <span class="text-red-500">*</span></label>
                    ${penFija ? `

                      <div class="locked-field">
                        <i class="fa-solid fa-lock"></i>
                        <div class="min-w-0">
                          <p class="font-bold text-slate-800">${fmt.esc(penFija.concepto)}</p>
                          <p class="text-xs text-slate-500">Vence: ${fmt.date(penFija.fechaVencimiento)} · A pagar: <b>S/ ${penFija.disponible.toFixed(2)}</b>${penFija.mora > 0 ? ` <span class="mora-tag">(incl. mora S/ ${penFija.mora.toFixed(2)})</span>` : ''}</p>
                        </div>
                      </div>
                      <input type="hidden" name="pensionId" id="rep-pension" value="${penFija.id}" data-saldo="${penFija.disponible}">
                      ${habilitadas.ids.size > 1 ? `<button type="button" class="link-sutil" data-go="reportar"><i class="fa-solid fa-list"></i> ¿Desea pagar otra cuota? Ver todas mis cuotas pendientes</button>` : ''}
                    ` : `
                      <select name="pensionId" id="rep-pension" class="select" required>
                        <option value="">Seleccione la cuota que va a pagar...</option>
                        ${pensionesPendientes.map(p => habilitadas.ids.has(p.id) ? `
                          <option value="${p.id}" data-saldo="${p.disponible}">
                            ${fmt.esc(p.concepto)} — A pagar: S/ ${p.disponible.toFixed(2)}${p.mora > 0 ? ` (incl. mora S/ ${p.mora.toFixed(2)})` : ''} (Vence: ${fmt.date(p.fechaVencimiento)})
                          </option>` : `
                          <option value="${p.id}" disabled>
                            🔒 ${fmt.esc(p.concepto)} — Bloqueada: pague primero la cuota anterior
                          </option>`).join('')}
                      </select>
                    `}
                  </div>


                  <div class="field">
                    <label class="label">Seleccione Método Utilizado <span class="text-red-500">*</span></label>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label class="method-card">
                        <input type="radio" name="metodo" value="Yape" checked>
                        <div class="method-logo yape">Y</div>
                        <div>
                          <p class="font-extrabold text-sm text-slate-800">Yape</p>
                          <p class="text-xs text-slate-500">${ACADEMIA.yape}</p>
                        </div>
                        <div class="mc-check"><i class="fa-solid fa-check"></i></div>
                      </label>

                      <label class="method-card">
                        <input type="radio" name="metodo" value="Plin">
                        <div class="method-logo plin">P</div>
                        <div>
                          <p class="font-extrabold text-sm text-slate-800">Plin</p>
                          <p class="text-xs text-slate-500">${ACADEMIA.plin}</p>
                        </div>
                        <div class="mc-check"><i class="fa-solid fa-check"></i></div>
                      </label>
                    </div>
                  </div>


                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="field">
                      <label class="label">Monto a Pagar (S/) <span class="text-xs text-slate-400 font-normal">(automático)</span></label>
                      <div class="input-prefix">
                        <span>S/</span>
                        <input type="text" name="monto" id="rep-monto" class="input font-extrabold text-lg text-navy" readonly tabindex="-1"
                               value="${penFija ? penFija.disponible.toFixed(2) : ''}" placeholder="Seleccione una cuota">
                      </div>
                      <span class="hint">El monto se toma del saldo de la cuota (más la mora, si corresponde) y no se puede modificar.</span>
                      <div id="rep-mora" class="hint-warn mora-incluye" hidden></div>
                    </div>
                    <div class="field">
                      <label class="label">Fecha en que realizó el pago <span class="text-red-500">*</span></label>
                      <input type="date" name="fechaPago" class="input" value="${fmt.today()}" min="${fechaMin}" max="${fmt.today()}" required>
                      <span class="hint">No se aceptan fechas de hace más de ${RULES.diasPagoAtras} días.</span>
                    </div>
                  </div>


                  <div class="field">
                    <label class="label">Número de Operación <span class="text-red-500">*</span></label>
                    <div class="input-icon">
                      <i class="fa-solid fa-hashtag"></i>
                      <input type="text" inputmode="numeric" maxlength="6" pattern="\\d{6}" name="numeroOperacion" id="rep-op" class="input font-mono font-bold" placeholder="Ej: 482230" required>
                    </div>
                    <span class="hint">Código numérico que aparece en la constancia de su app bancaria.</span>
                    <p id="rep-op-aviso" class="hint-warn" hidden></p>
                  </div>


                  <div class="field">
                    <label class="label">Adjuntar Captura del Comprobante / Voucher <span class="text-red-500">*</span></label>
                    <div id="dropzone" class="dropzone">
                      <input type="file" id="rep-file" accept="image/png,image/jpeg,image/webp,image/svg+xml" class="hidden">
                      <div id="dz-empty" class="space-y-2">
                        <div class="w-12 h-12 rounded-xl bg-blue-50 text-brand grid place-items-center mx-auto text-xl">
                          <i class="fa-solid fa-cloud-arrow-up"></i>
                        </div>
                        <p class="font-bold text-sm text-slate-700">Arrastre aquí su comprobante o haga clic para subir</p>
                        <p class="text-xs text-slate-400">PNG, JPG o WEBP (máx. 6 MB) · Se comprimirá automáticamente</p>
                      </div>
                      <div id="dz-preview" class="hidden">
                        <img id="dz-img" src="" alt="Voucher" class="max-h-48 mx-auto rounded-lg shadow border">
                        <button type="button" id="btn-remove-voucher" class="btn btn-secondary btn-sm mt-3">
                          <i class="fa-solid fa-rotate-left"></i> Cambiar imagen
                        </button>
                      </div>
                    </div>
                  </div>


                  <div class="alert alert-warning text-xs">
                    <i class="fa-solid fa-shield-halved ai text-amber-600 text-lg"></i>
                    <div>
                      <b>Verificación en plazo máximo de 24 horas:</b> Al enviar este formulario, el pago ingresará en estado <i>Pendiente de Verificación</i> y el personal de caja lo validará contra la cuenta bancaria.
                    </div>
                  </div>

                  <button type="submit" id="btn-submit-pago" class="btn btn-primary btn-block btn-lg">
                    <i class="fa-solid fa-paper-plane"></i>
                    <span>Enviar Reporte de Pago</span>
                  </button>
                </form>
              `}
            </div>
          </div>


          <div class="space-y-5">
            <div class="card space-y-4">
              <h4 class="card-title"><i class="fa-solid fa-wallet"></i> Cuentas Oficiales</h4>
              <p class="text-xs text-slate-500 leading-relaxed">Transfiera únicamente a las cuentas oficiales de la academia:</p>


              <div class="p-4 rounded-xl border border-purple-200 bg-purple-50/50 space-y-2">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl yape text-white grid place-items-center font-extrabold">Y</div>
                  <div>
                    <p class="font-extrabold text-sm text-purple-950">Yape Academia</p>
                    <p class="text-lg font-black font-mono text-purple-900">${ACADEMIA.yape}</p>
                  </div>
                </div>
                <p class="text-[11px] text-purple-800 font-semibold">Titular: <b>${ACADEMIA.titular}</b></p>
              </div>


              <div class="p-4 rounded-xl border border-cyan-200 bg-cyan-50/50 space-y-2">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-xl plin text-white grid place-items-center font-extrabold">P</div>
                  <div>
                    <p class="font-extrabold text-sm text-cyan-950">Plin Academia</p>
                    <p class="text-lg font-black font-mono text-cyan-900">${ACADEMIA.plin}</p>
                  </div>
                </div>
                <p class="text-[11px] text-cyan-800 font-semibold">Titular: <b>${ACADEMIA.titular}</b></p>
              </div>

              <div class="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 space-y-1 border">
                <p class="font-bold text-slate-800"><i class="fa-solid fa-circle-question text-brand"></i> Pasos para pagar:</p>
                <ol class="list-decimal pl-4 space-y-1">
                  <li>Abre Yape o Plin y envía el importe de tu cuota al número oficial.</li>
                  <li>Toma una captura de pantalla clara al comprobante generado.</li>
                  <li>Copia el número de operación y adjunta la captura en este formulario.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      `;
    },
    mount(_params, _root) {
        const selP = document.getElementById('rep-pension');
        const inMonto = document.getElementById('rep-monto');
        const dropzone = document.getElementById('dropzone');
        const fileInput = document.getElementById('rep-file');
        const dzEmpty = document.getElementById('dz-empty');
        const dzPrev = document.getElementById('dz-preview');
        const dzImg = document.getElementById('dz-img');
        const btnRemove = document.getElementById('btn-remove-voucher');
        let voucherBase64 = null;
        const repOp = document.getElementById('rep-op');
        repOp?.addEventListener('input', e => {
            e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6);
        });
        const form = document.getElementById('form-reportar-pago');
        const avisoOp = document.getElementById('rep-op-aviso');
        const fechaMin = fmt.addDays(fmt.today(), -RULES.diasPagoAtras);
        const calcular = () => {
            const pen = selP && selP.value ? db.find('pensiones', selP.value) : null;
            if (!pen)
                return null;
            const inf = finance.info(pen, db.all('pagos'));
            const f = form?.elements.fechaPago?.value;
            const fecha = (f && f <= fmt.today()) ? f : fmt.today();
            const mora = inf.moraFija ? inf.mora : finance.moraA(inf, fecha);
            return { inf, fecha, mora, monto: finance.disponibleA(inf, fecha) };
        };
        const updateMonto = () => {
            const c = calcular();
            inMonto.value = c ? c.monto.toFixed(2) : '';
            const box = document.getElementById('rep-mora');
            if (!box)
                return;
            if (c && c.mora > 0) {
                const d = finance.moraDetalle(c.inf, c.fecha);
                box.hidden = false;
                box.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span>Incluye <b>mora de ${fmt.money(c.mora)}</b> (${d.diasMora} ${d.diasMora === 1 ? 'día' : 'días'} con mora, hasta el ${fmt.date(c.fecha)})</span>
            <button type="button" class="mora-eye" data-mora="${c.inf.id}" data-mora-fecha="${c.fecha}" title="Ver cuánto aumentó por mora" aria-label="Ver cuánto aumentó por mora"><i class="fa-solid fa-eye"></i></button>`;
            }
            else
                box.hidden = true;
        };
        if (selP) {
            selP.addEventListener('change', updateMonto);
            updateMonto();
        }
        form?.elements.fechaPago?.addEventListener('input', updateMonto);
        form?.elements.fechaPago?.addEventListener('change', updateMonto);
        const metodoActual = () => form?.querySelector('input[name="metodo"]:checked')?.value || 'Yape';
        const existeDuplicado = (op, metodo) => db.all('pagos').some(p => p.metodo === metodo && p.estado !== 'Rechazado' && String(p.numeroOperacion).trim() === op);
        const revisarDuplicado = () => {
            if (!avisoOp)
                return;
            const op = (repOp?.value || '').trim();
            const m = metodoActual();
            const dup = /^\d{6}$/.test(op) && existeDuplicado(op, m);
            avisoOp.hidden = !dup;
            if (dup)
                avisoOp.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> El N° de operación <b>${fmt.esc(op)}</b> ya fue reportado con <b>${fmt.esc(m)}</b>. Verifique que sea correcto.`;
        };
        repOp?.addEventListener('input', revisarDuplicado);
        form?.querySelectorAll('input[name="metodo"]').forEach(r => r.addEventListener('change', revisarDuplicado));
        if (dropzone && fileInput) {
            dropzone.addEventListener('click', e => {
                if (e.target !== btnRemove && !btnRemove?.contains(e.target))
                    fileInput.click();
            });
            dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.classList.add('drag'); });
            dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag'));
            dropzone.addEventListener('drop', e => {
                e.preventDefault();
                dropzone.classList.remove('drag');
                if (e.dataTransfer.files.length)
                    handleFile(e.dataTransfer.files[0]);
            });
            fileInput.addEventListener('change', () => {
                if (fileInput.files.length)
                    handleFile(fileInput.files[0]);
            });
            async function handleFile(file) {
                try {
                    voucherBase64 = await UI.fileToDataURL(file, 800, 0.7);
                    dropzone.classList.remove('invalid');
                    dzImg.src = voucherBase64;
                    dzEmpty.classList.add('hidden');
                    dzPrev.classList.remove('hidden');
                    UI.toast('Comprobante cargado correctamente');
                }
                catch (err) {
                    UI.alert('Error con la imagen', err.message, 'error');
                }
            }
            btnRemove?.addEventListener('click', e => {
                e.stopPropagation();
                voucherBase64 = null;
                fileInput.value = '';
                dzImg.src = '';
                dzPrev.classList.add('hidden');
                dzEmpty.classList.remove('hidden');
            });
        }
        form?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(form);
            const pensionId = fd.get('pensionId');
            const metodo = fd.get('metodo');
            const numeroOperacion = String(fd.get('numeroOperacion') || '').trim();
            const fechaPago = fd.get('fechaPago');
            const pen = db.find('pensiones', pensionId);
            const info = pen && pen.estudianteId === estudiante.id ? finance.info(pen, db.all('pagos')) : null;
            if (!info || info.disponible <= 0) {
                return UI.alert('Cuota no disponible', 'Esta cuota ya no tiene saldo disponible para reportar (está cancelada o ya tiene un pago en revisión).', 'warning');
            }
            const fPago = (fechaPago && fechaPago <= fmt.today()) ? fechaPago : fmt.today();
            const monto = finance.disponibleA(info, fPago);
            if (!(monto > 0)) {
                return UI.alert('Cuota no disponible', 'Esta cuota ya no tiene saldo disponible para reportar.', 'warning');
            }
            const moraPago = info.moraFija ? info.mora : finance.moraA(info, fPago);
            const orden = finance.habilitadas(estudiante.id, db.all('pagos'));
            if (!orden.ids.has(pensionId)) {
                return UI.alert('Cuota no habilitada', `Las cuotas se pagan en orden. Primero debe pagar «${orden.primera ? orden.primera.concepto : 'la cuota más antigua'}».`, 'warning');
            }
            if (!['Yape', 'Plin'].includes(metodo)) {
                return UI.alert('Método no válido', 'Seleccione Yape o Plin como método de pago.', 'warning');
            }
            if (!fechaPago || fechaPago > fmt.today() || fechaPago < fechaMin) {
                return UI.alert('Fecha no válida', `La fecha del pago no puede ser futura ni anterior a ${RULES.diasPagoAtras} días.`, 'warning');
            }
            if (!validators.operacion(numeroOperacion)) {
                return UI.alert('N° de Operación Inválido', 'El número de operación debe tener exactamente 6 dígitos numéricos.', 'warning');
            }
            if (!voucherBase64) {
                dropzone?.classList.add('invalid');
                dropzone?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                return UI.alert('Falta el comprobante', 'Debe adjuntar la captura del comprobante o voucher para verificar la operación.', 'warning');
            }
            if (existeDuplicado(numeroOperacion, metodo)) {
                const conf = await UI.confirm({
                    title: '¿Número de Operación Duplicado?',
                    text: `El número de operación ${numeroOperacion} ya figura registrado con ${metodo}. ¿Está seguro de que desea reportarlo nuevamente?`,
                    icon: 'warning'
                });
                if (!conf)
                    return;
            }
            await Cargando.ejecutar(async () => {
                await db.insert('pagos', {
                    pensionId,
                    estudianteId: estudiante.id,
                    monto,
                    metodo,
                    numeroOperacion,
                    fechaPago,
                    comprobante: voucherBase64,
                    estado: 'Pendiente',
                    motivoRechazo: '',
                    observacion: 'Reportado por estudiante/apoderado' + (moraPago > 0 ? ` · Incluye mora de ${fmt.money(moraPago)} (${finance.moraDetalle(info, fPago).diasMora} días con mora)` : ''),
                    fechaReporte: fmt.nowISO(),
                    registradoPor: 'usuario',
                    revisadoPor: null,
                    fechaRevision: null,
                    reciboNumero: null
                }, 'pag');
                await notify(user.id, {
                    titulo: 'Pago Reportado en Revisión',
                    mensaje: `Hemos recibido tu reporte de pago de ${fmt.money(monto)} por "${pen?.concepto || 'Cuota'}". Será validado en las próximas horas.`,
                    tipo: 'info',
                    link: 'historial'
                });
            }, 'Enviando tu pago…');
            UI.alert('¡Pago Reportado con Éxito!', '', 'success', '<p>Tu pago ha sido registrado y ha entrado a la cola de verificación del personal administrativo.</p>' +
                '<p style="margin-top:.9rem">Recibirás una notificación cuando sea aprobado y tu recibo oficial sea generado.</p>')
                .then(() => {
                Shell.go('historial');
            });
        });
    }
};
export { ReportarView };
