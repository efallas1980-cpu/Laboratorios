import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ESTADOS_PEDIDO = ['Pendiente', 'Coordinado', 'Entregado', 'Cancelado'];

let pedidosCache = [];
let usuariosMapa = new Map();
let modalDetalleInstancia = null;

function formatearColones(monto) {
    return new Intl.NumberFormat('es-CR', {
        style: 'currency',
        currency: 'CRC',
        minimumFractionDigits: 0
    }).format(Number(monto) || 0);
}

function formatearFecha(fechaIso) {
    if (!fechaIso) return '-';
    const d = new Date(fechaIso);
    if (Number.isNaN(d.getTime())) return String(fechaIso);
    return d.toLocaleString('es-CR');
}

function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function construirEnlaceWhatsApp(telefonoRaw, idPedido) {
    if (!telefonoRaw) return null;
    const soloDigitos = String(telefonoRaw).replace(/\D/g, '');
    if (!soloDigitos) return null;

    // Si tiene 8 dígitos (formato local en Costa Rica), antepone 506
    const numeroInternacional = soloDigitos.length === 8 ? `506${soloDigitos}` : soloDigitos;
    const texto = encodeURIComponent(`Hola, te escribimos de DEY Online Store por tu pedido #${idPedido}.`);
    return `https://wa.me/${numeroInternacional}?text=${texto}`;
}

function badgeEstadoClase(estado) {
    switch (estado) {
        case 'Entregado':
            return 'bg-success';
        case 'Coordinado':
            return 'bg-primary';
        case 'Cancelado':
            return 'bg-danger';
        default:
            return 'bg-warning text-dark';
    }
}

async function verificarAccesoAdmin() {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        await Swal.fire({
            icon: 'info',
            title: 'Inicia sesión',
            text: 'Debes iniciar sesión como administrador para ver los pedidos.',
            confirmButtonColor: '#ff66c4'
        });
        window.location.href = 'login.html';
        return false;
    }

    const { data: perfil, error: perfilError } = await supabase
        .from('usuarios')
        .select('rol, nombre')
        .eq('id_usuario', user.id)
        .maybeSingle();

    if (perfilError || perfil?.rol !== 'admin') {
        await Swal.fire({
            icon: 'warning',
            title: 'Acceso restringido',
            text: 'Esta vista está disponible únicamente para cuentas con rol de administrador.',
            confirmButtonColor: '#ff66c4'
        });
        window.location.href = 'index.html';
        return false;
    }

    return true;
}

function renderizarTablaPedidos() {
    const tbody = document.getElementById('cuerpoTablaPedidos');
    const filtro = document.getElementById('filtroEstadoPedido')?.value || 'todos';
    if (!tbody) return;

    const lista = filtro === 'todos'
        ? pedidosCache
        : pedidosCache.filter(p => (p.estado || 'Pendiente') === filtro);

    if (!lista || lista.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">No hay pedidos que coincidan con el filtro.</td></tr>';
        return;
    }

    tbody.innerHTML = lista.map(pedido => {
        const idPedido = pedido.id_pedido;
        const usuario = usuariosMapa.get(pedido.id_usuario) || {};
        const nombreCliente = usuario.nombre || usuario.correo || 'Cliente';
        const telefono = usuario.telefono || '';
        const waUrl = construirEnlaceWhatsApp(telefono, idPedido);
        const estadoActual = pedido.estado || 'Pendiente';

        const opcionesEstado = ESTADOS_PEDIDO.map(est =>
            `<option value="${escapeHtml(est)}" ${est === estadoActual ? 'selected' : ''}>${escapeHtml(est)}</option>`
        ).join('');

        return `
            <tr>
                <td class="fw-bold">#${idPedido}</td>
                <td>
                    <div class="fw-semibold">${escapeHtml(nombreCliente)}</div>
                    ${usuario.correo ? `<div class="small text-muted">${escapeHtml(usuario.correo)}</div>` : ''}
                </td>
                <td>
                    ${telefono ? `
                        <div class="d-flex align-items-center gap-2">
                            <span>${escapeHtml(telefono)}</span>
                            ${waUrl ? `
                                <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-success py-0 px-2" title="Abrir WhatsApp">
                                    <i class="bi bi-whatsapp"></i>
                                </a>
                            ` : ''}
                        </div>
                    ` : '<span class="text-muted small">Sin teléfono</span>'}
                </td>
                <td class="small">${escapeHtml(formatearFecha(pedido.fecha))}</td>
                <td class="fw-bold text-dey-blue">${formatearColones(pedido.total)}</td>
                <td>
                    <span class="badge ${badgeEstadoClase(estadoActual)} mb-1 d-inline-block">${escapeHtml(estadoActual)}</span>
                    <select class="form-select form-select-sm select-estado-pedido" data-id="${idPedido}" aria-label="Cambiar estado del pedido #${idPedido}">
                        ${opcionesEstado}
                    </select>
                </td>
                <td class="text-end">
                    <button type="button" class="btn btn-outline-dark btn-sm btn-ver-detalle" data-id="${idPedido}">
                        <i class="bi bi-eye me-1"></i> Detalle
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function cargarPedidos() {
    const tbody = document.getElementById('cuerpoTablaPedidos');
    if (tbody) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">Cargando pedidos...</td></tr>';
    }

    const { data: pedidos, error: errorPedidos } = await supabase
        .from('pedidos')
        .select('id_pedido, id_usuario, id_direccion, fecha, total, estado')
        .order('id_pedido', { ascending: false });

    if (errorPedidos) {
        console.error('Error al cargar pedidos:', errorPedidos.message);
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center text-danger py-4">Error al consultar pedidos en Supabase.</td></tr>';
        }
        return;
    }

    pedidosCache = pedidos || [];

    const idsUsuario = [...new Set(pedidosCache.map(p => p.id_usuario).filter(Boolean))];
    usuariosMapa = new Map();

    if (idsUsuario.length > 0) {
        const { data: usuarios, error: errorUsuarios } = await supabase
            .from('usuarios')
            .select('id_usuario, nombre, correo, telefono')
            .in('id_usuario', idsUsuario);

        if (!errorUsuarios && usuarios) {
            usuarios.forEach(u => usuariosMapa.set(u.id_usuario, u));
        }
    }

    renderizarTablaPedidos();
}

async function cambiarEstadoPedido(idPedido, nuevoEstado) {
    const { error } = await supabase
        .from('pedidos')
        .update({ estado: nuevoEstado })
        .eq('id_pedido', idPedido);

    if (error) {
        console.error('Error al actualizar estado del pedido:', error.message);
        Swal.fire('Error', 'No se pudo actualizar el estado del pedido.', 'error');
        await cargarPedidos();
        return;
    }

    const pedidoLocal = pedidosCache.find(p => Number(p.id_pedido) === idPedido);
    if (pedidoLocal) {
        pedidoLocal.estado = nuevoEstado;
    }

    renderizarTablaPedidos();

    Swal.fire({
        icon: 'success',
        title: 'Estado actualizado',
        text: `El pedido #${idPedido} ahora está en "${nuevoEstado}".`,
        confirmButtonColor: '#ff66c4',
        timer: 1300,
        showConfirmButton: false
    });
}

async function abrirDetallePedido(idPedido) {
    const titulo = document.getElementById('tituloModalDetalle');
    const cuerpo = document.getElementById('cuerpoModalDetalle');
    const modalEl = document.getElementById('modalDetallePedido');

    if (!modalEl || !cuerpo || !titulo) return;

    if (!modalDetalleInstancia) {
        modalDetalleInstancia = new bootstrap.Modal(modalEl);
    }

    const pedido = pedidosCache.find(p => Number(p.id_pedido) === idPedido);
    const usuario = pedido ? (usuariosMapa.get(pedido.id_usuario) || {}) : {};

    titulo.textContent = `Detalle del Pedido #${idPedido}`;
    cuerpo.innerHTML = '<p class="text-muted mb-0">Cargando artículos del pedido...</p>';
    modalDetalleInstancia.show();

    const { data: detalles, error } = await supabase
        .from('detalle_pedido')
        .select(`
            id_detalle_pedido,
            id_producto,
            cantidad,
            precio_unitario,
            productos (
                nombre,
                imagen_url
            )
        `)
        .eq('id_pedido', idPedido)
        .order('id_detalle_pedido', { ascending: true });

    if (error) {
        console.error('Error al cargar detalle_pedido:', error.message);
        cuerpo.innerHTML = '<p class="text-danger mb-0">No se pudo cargar el detalle de este pedido.</p>';
        return;
    }

    const filas = (detalles || []).map(d => {
        const nombreProd = d.productos?.nombre || `Producto #${d.id_producto}`;
        const cant = Number(d.cantidad || 1);
        const precio = Number(d.precio_unitario || 0);
        const subtotal = cant * precio;
        return `
            <tr>
                <td>${escapeHtml(nombreProd)}</td>
                <td class="text-center">${cant}</td>
                <td class="text-end">${formatearColones(precio)}</td>
                <td class="text-end fw-semibold">${formatearColones(subtotal)}</td>
            </tr>
        `;
    }).join('');

    cuerpo.innerHTML = `
        <div class="mb-3 small">
            <div><strong>Cliente:</strong> ${escapeHtml(usuario.nombre || usuario.correo || 'Cliente')}</div>
            <div><strong>Teléfono / WhatsApp:</strong> ${escapeHtml(usuario.telefono || 'No registrado')}</div>
            <div><strong>Fecha:</strong> ${escapeHtml(formatearFecha(pedido?.fecha))}</div>
            <div><strong>Estado actual:</strong> ${escapeHtml(pedido?.estado || 'Pendiente')}</div>
        </div>
        <div class="table-responsive">
            <table class="table table-sm table-bordered align-middle mb-0">
                <thead class="table-light">
                    <tr>
                        <th>Producto</th>
                        <th class="text-center">Cant.</th>
                        <th class="text-end">Precio Unit.</th>
                        <th class="text-end">Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    ${filas || '<tr><td colspan="4" class="text-center text-muted">Sin líneas registradas.</td></tr>'}
                </tbody>
            </table>
        </div>
        <div class="text-end mt-3 fs-5 fw-bold text-dey-blue">
            Total del Pedido: ${formatearColones(pedido?.total || 0)}
        </div>
    `;
}

document.addEventListener('DOMContentLoaded', async () => {
    const autorizado = await verificarAccesoAdmin();
    if (!autorizado) return;

    await cargarPedidos();

    const filtroEstado = document.getElementById('filtroEstadoPedido');
    if (filtroEstado) {
        filtroEstado.addEventListener('change', renderizarTablaPedidos);
    }

    const btnRefrescar = document.getElementById('btnRefrescarPedidos');
    if (btnRefrescar) {
        btnRefrescar.addEventListener('click', cargarPedidos);
    }

    const tbody = document.getElementById('cuerpoTablaPedidos');
    if (tbody) {
        tbody.addEventListener('change', (e) => {
            const selectEstado = e.target.closest('.select-estado-pedido');
            if (!selectEstado) return;
            const idPedido = Number(selectEstado.dataset.id);
            const nuevoEstado = selectEstado.value;
            if (!Number.isNaN(idPedido) && nuevoEstado) {
                cambiarEstadoPedido(idPedido, nuevoEstado);
            }
        });

        tbody.addEventListener('click', (e) => {
            const btnDetalle = e.target.closest('.btn-ver-detalle');
            if (!btnDetalle) return;
            const idPedido = Number(btnDetalle.dataset.id);
            if (!Number.isNaN(idPedido)) {
                abrirDetallePedido(idPedido);
            }
        });
    }
});