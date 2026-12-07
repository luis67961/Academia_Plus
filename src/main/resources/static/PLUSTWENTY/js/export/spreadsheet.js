import { ACADEMIA } from '../config/constants.js';
const excel = {
    disponible: () => !!globalThis.ExcelJS,
    fecha(iso) {
        if (!iso)
            return null;
        const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
        return new Date(Date.UTC(y, m - 1, d));
    },
    async generar({ hoja, titulo, periodo, usuario, columnas, filas, totales, resumen }) {
        const XL = globalThis.ExcelJS;
        const NAVY = 'FF1F2937', AZUL = 'FF2563EB', ZEBRA = 'FFF9FAFB', LINEA = 'FFE5E7EB';
        const FORMATO = { fecha: 'dd/mm/yyyy', dinero: '"S/" #,##0.00', entero: '0', texto: '@', codigo: '@' };
        const borde = { style: 'thin', color: { argb: LINEA } };
        const bordes = { top: borde, left: borde, bottom: borde, right: borde };
        const n = columnas.length;
        const HEADER_ROW = 7;
        const wb = new XL.Workbook();
        wb.creator = ACADEMIA.nombre;
        wb.created = new Date();
        const ws = wb.addWorksheet(hoja, {
            views: [{ state: 'frozen', ySplit: HEADER_ROW, showGridLines: false }],
            pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .4, right: .4, top: .6, bottom: .6, header: .3, footer: .3 } }
        });
        ws.columns = columnas.map(c => ({ width: c.ancho || 16 }));
        const linea = (fila, texto, est = {}) => {
            ws.mergeCells(fila, 1, fila, n);
            const c = ws.getCell(fila, 1);
            c.value = texto;
            c.font = { name: 'Calibri', size: est.size || 10, bold: !!est.bold, italic: !!est.italic, color: { argb: est.color || 'FF475569' } };
            c.alignment = { vertical: 'middle', horizontal: est.align || 'left' };
            if (est.alto)
                ws.getRow(fila).height = est.alto;
        };
        linea(1, ACADEMIA.nombre.toUpperCase(), { size: 17, bold: true, color: NAVY, alto: 30 });
        linea(2, `RUC ${ACADEMIA.ruc}  ·  ${ACADEMIA.direccion}  ·  Tel. ${ACADEMIA.telefono}`, { size: 9, color: 'FF6B7280' });
        linea(3, titulo, { size: 13, bold: true, color: AZUL, alto: 22 });
        linea(4, `Periodo: ${periodo}`, { size: 10, bold: true, color: 'FF1F2937' });
        linea(5, `Fecha de emisión: ${new Date().toLocaleDateString('es-PE')}   ·   Generado por: ${usuario}`, { size: 9, color: 'FF6B7280' });
        ws.mergeCells(6, 1, 6, n);
        ws.getCell(6, 1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: AZUL } };
        ws.getRow(6).height = 4;
        const cab = ws.getRow(HEADER_ROW);
        columnas.forEach((c, i) => {
            const cell = cab.getCell(i + 1);
            cell.value = c.titulo;
            cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
            cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
            cell.border = bordes;
        });
        cab.height = 26;
        filas.forEach((f, r) => {
            const row = ws.getRow(HEADER_ROW + 1 + r);
            f.forEach((valor, i) => {
                const c = columnas[i], cell = row.getCell(i + 1);
                cell.value = valor;
                cell.numFmt = FORMATO[c.tipo] || '@';
                cell.font = { name: 'Calibri', size: 10 };
                cell.border = bordes;
                cell.alignment = { vertical: 'middle', horizontal: c.tipo === 'dinero' ? 'right' : (['fecha', 'entero', 'codigo'].includes(c.tipo) ? 'center' : 'left') };
                if (r % 2 === 1)
                    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
            });
        });
        const primera = HEADER_ROW + 1, ultima = HEADER_ROW + filas.length;
        let siguiente = ultima + 1;
        if (totales && filas.length) {
            const row = ws.getRow(siguiente);
            const idxs = totales.columnas.map(c => c.idx);
            const hasta = Math.min(...idxs) - 1;
            if (hasta >= 1) {
                if (hasta >= 2)
                    ws.mergeCells(siguiente, 1, siguiente, hasta);
                const l = row.getCell(1);
                l.value = totales.etiqueta;
                l.font = { name: 'Calibri', size: 10, bold: true, color: NAVY };
                l.alignment = { horizontal: 'right', vertical: 'middle' };
            }
            for (let i = 1; i <= n; i++) {
                const cell = row.getCell(i);
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F0FE' } };
                cell.border = { top: { style: 'medium', color: { argb: NAVY } }, bottom: borde, left: borde, right: borde };
            }
            totales.columnas.forEach(t => {
                const letra = ws.getColumn(t.idx).letter;
                const cell = row.getCell(t.idx);
                cell.value = { formula: `${t.tipo === 'conteo' ? 'COUNTA' : 'SUM'}(${letra}${primera}:${letra}${ultima})`, result: t.valor };
                cell.numFmt = t.tipo === 'conteo' ? '0' : FORMATO.dinero;
                cell.font = { name: 'Calibri', size: 11, bold: true, color: NAVY };
                cell.alignment = { horizontal: t.tipo === 'conteo' ? 'center' : 'right', vertical: 'middle' };
            });
            row.height = 22;
            siguiente++;
        }
        ws.mergeCells(siguiente + 1, 1, siguiente + 1, n);
        const nota = ws.getCell(siguiente + 1, 1);
        nota.value = 'Documento generado automáticamente por el sistema PLUSTWENTY. Uso interno; no constituye comprobante de pago tributario.';
        nota.font = { name: 'Calibri', size: 8, italic: true, color: { argb: 'FF9CA3AF' } };
        if (filas.length)
            ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: ultima, column: n } };
        ws.pageSetup.printTitlesRow = `${HEADER_ROW}:${HEADER_ROW}`;
        ws.headerFooter.oddFooter = '&L&8PLUSTWENTY · Academia Preuniversitaria&C&8Página &P de &N&R&8&D';
        if (resumen) {
            const rs = wb.addWorksheet('Resumen', { views: [{ showGridLines: false }] });
            const m = resumen.encabezados.length;
            rs.columns = resumen.encabezados.map((_, i) => ({ width: i === 0 ? 34 : 18 }));
            rs.mergeCells(1, 1, 1, m);
            rs.getCell(1, 1).value = ACADEMIA.nombre.toUpperCase();
            rs.getCell(1, 1).font = { name: 'Calibri', size: 15, bold: true, color: { argb: NAVY } };
            rs.getRow(1).height = 26;
            rs.mergeCells(2, 1, 2, m);
            rs.getCell(2, 1).value = `${resumen.titulo}  ·  Periodo: ${periodo}`;
            rs.getCell(2, 1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: AZUL } };
            const hr = rs.getRow(4);
            resumen.encabezados.forEach((h, i) => {
                const c = hr.getCell(i + 1);
                c.value = h;
                c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
                c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
                c.alignment = { horizontal: 'center', vertical: 'middle' };
                c.border = bordes;
            });
            hr.height = 22;
            resumen.filas.forEach((f, r) => {
                const row = rs.getRow(5 + r);
                f.forEach((v, i) => {
                    const c = row.getCell(i + 1);
                    c.value = v;
                    c.numFmt = FORMATO[resumen.tipos[i]] || '@';
                    c.font = { name: 'Calibri', size: 10, bold: !!resumen.ultimaEsTotal && r === resumen.filas.length - 1 };
                    c.border = bordes;
                    c.alignment = { horizontal: i === 0 ? 'left' : (resumen.tipos[i] === 'dinero' ? 'right' : 'center') };
                    if (r % 2 === 1)
                        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
                });
            });
        }
        const buffer = await wb.xlsx.writeBuffer();
        return new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    }
};
export { excel };
