import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let carritoActualId = null;
let itemsCache = [];
let procesandoCompra = false;

function formatearColones(monto) {
    return new Intl.NumberFormat('es-CR', {
        style: 'currency',
        currency: 'CRC',
        minimumFractionDigits: 0
    }).format(Number(monto) || 0);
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

function actualizarResumen(totalUnidades, totalMonto, hayItems) {
    const elCant = document.getElementById('resumenCantidad');
    const elSub = document.getElementById('resumenSubtotal');
    const elTot = document.getElementById('resumenTotal');
    const btnFinalizar = document.getElementById('btnFinalizarCompra');
    const btnVaciar = document.getElementById('btnVaciarCarrito');

    if (elCant) elCant.textContent = `${totalUnidades} ud${totalUnidades === 1 ? '' : 's'}.`;
    if (elSub) elSub.textContent = formatearColones(totalMonto);
    if (elTot) elTot.textContent = formatearColones(totalMonto);
    if (btnFinalizar) btnFinalizar.disabled = !hayItems || procesandoCompra;
    if (btnVaciar) btnVaciar.disabled = !hayItems || procesandoCompra;
}

function renderizarCarritoVacio(mensaje = 'Tu carrito está vacío por ahora.') {
    const contenedor = document.getElementById('contenedorItemsCarrito');
    if (contenedor) {
        contenedor.innerHTML = `
            <div class="text-center py-5">
                <div class="display-4 text-muted mb-3"><i class="bi bi-cart-x"></i></div>
                <h5 class="fw-bold text-dey-blue">${escapeHtml(mensaje)}</h5>
                <p class="text-muted mb-4">Explora el catálogo y agrega tus productos favoritos.</p>
                <a href="index.html#productos" class="btn btn-dey-pink fw-bold px-4">Ir al Catálogo</a>
            </div>
        `;
    }
    actualizarResumen(0, 0, false);
}

function renderizarItems() {
    const contenedor = document.getElementById('contenedorItemsCarrito');
    if (!contenedor) return;

    if (!itemsCache || itemsCache.length === 0) {
        renderizarCarritoVacio();
        return;
    }

    let totalUnidades = 0;
    let totalMonto = 0;

    const filasHtml = itemsCache.map(item => {
        const prod = item.productos || {};
        const idItem = item.id_item_carrito;
        const cantidad = Number(item.cantidad || 1);
        const precioUnit = Number(prod.precio || 0);
        const stockMax = Number(prod.stock ?? 0);
        const subtotal = cantidad * precioUnit;
        const imgUrl = prod.imagen_url || 'logo.jpeg';

        totalUnidades += cantidad;
        totalMonto += subtotal;

        const alcanzaMax = cantidad >= stockMax;

        return `
            <div class="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3 border-bottom py-3">
                <div class="d-flex align-items-center gap-3">
                    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prod.nombre || 'Producto')}" width="72" height="72" class="object-fit-cover rounded border">
                    <div>
                        <h6 class="fw-bold mb-1">${escapeHtml(prod.nombre || 'Producto no disponible')}</h6>
                        <div class="text-muted small">Precio unitario: ${formatearColones(precioUnit)}</div>
                        <div class="small ${stockMax > 0 ? 'text-success' : 'text-danger'}">
                            ${stockMax > 0 ? `Stock disponible: ${stockMax} uds.` : 'Sin stock disponible'}
                        </div>
                    </div>
                </div>

                <div class="d-flex align-items-center justify-content-between justify-content-sm-end gap-3">
                    <div class="input-group input-group-sm" style="width: 115px;">
                        <button type="button" class="btn btn-outline-secondary btn-cant-item" data-id="${idItem}" data-delta="-1" title="Restar 1">
                            <i class="bi bi-dash"></i>
                        </button>
                        <input type="text" class="form-control text-center fw-bold bg-white" value="${cantidad}" readonly aria-label="Cantidad">
                        <button type="button" class="btn btn-outline-secondary btn-cant-item" data-id="${idItem}" data-delta="1" ${alcanzaMax ? 'disabled' : ''} title="Sumar 1">
                            <i class="bi bi-plus"></i>
                        </button>
                    </div>

                    <div class="fw-bold text-dey-blue text-end" style="min-width: 95px;">
                        ${formatearColones(subtotal)}
                    </div>

                    <button type="button" class="btn btn-outline-danger btn-sm btn-eliminar-item" data-id="${idItem}" title="Quitar del carrito">
                        <i class="bi bi-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');

    contenedor.innerHTML = filasHtml;
    actualizarResumen(totalUnidades, totalMonto, true);
}

async function cargarCarrito() {
    const contenedor = document.getElementById('contenedorItemsCarrito');
    if (contenedor) {
        contenedor.innerHTML = '<p class="text-center text-muted py-4 mb-0">Cargando tu carrito...</p>';
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        await Swal.fire({
            icon: 'info',
            title: 'Inicia sesión',
            text: 'Debes iniciar sesión para ver tu carrito de compras.',
            confirmButtonColor: '#ff66c4'
        });
        window.location.href = 'login.html';
        return;
    }

    const { data: carritoActivo, error: errorCarrito } = await supabase
        .from('carrito')
        .select('id_carrito')
        .eq('id_usuario', user.id)
        .eq('estado', 'activo')
        .order('id_carrito', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (errorCarrito) {
        console.error('Error al buscar carrito:', errorCarrito.message);
        renderizarCarritoVacio('No se pudo cargar tu carrito.');
        return;
    }

    if (!carritoActivo) {
        carritoActualId = null;
        itemsCache = [];
        renderizarCarritoVacio();
        return;
    }

    carritoActualId = carritoActivo.id_carrito;

    const { data: items, error: errorItems } = await supabase
        .from('item_carrito')
        .select(`
            id_item_carrito,
            id_carrito,
            id_producto,
            cantidad,
            productos (
                id_producto,
                nombre,
                precio,
                imagen_url,
                stock,
                activo
            )
        `)
        .eq('id_carrito', carritoActualId)
        .order('id_item_carrito', { ascending: true });

    if (errorItems) {
        console.error('Error al cargar ítems del carrito:', errorItems.message);
        renderizarCarritoVacio('Error al leer los artículos del carrito.');
        return;
    }

    itemsCache = items || [];
    renderizarItems();
}

async function actualizarFechaCarrito() {
    if (!carritoActualId) return;
    await supabase
        .from('carrito')
        .update({ fecha_actualizacion: new Date().toISOString() })
        .eq('id_carrito', carritoActualId);
}

async function cambiarCantidadItem(idItem, delta) {
    const item = itemsCache.find(i => Number(i.id_item_carrito) === idItem);
    if (!item) return;

    const cantidadActual = Number(item.cantidad || 1);
    const nuevaCantidad = cantidadActual + delta;
    const stockMax = Number(item.productos?.stock ?? 0);

    if (nuevaCantidad <= 0) {
        await eliminarItemCarrito(idItem);
        return;
    }

    if (nuevaCantidad > stockMax) {
        Swal.fire(
            'Stock insuficiente',
            `Solo hay ${stockMax} unidad(es) disponible(s) de "${item.productos?.nombre || 'este producto'}".`,
            'warning'
        );
        return;
    }

    const { error } = await supabase
        .from('item_carrito')
        .update({ cantidad: nuevaCantidad })
        .eq('id_item_carrito', idItem);

    if (error) {
        console.error('Error al actualizar cantidad:', error.message);
        Swal.fire('Error', 'No se pudo actualizar la cantidad.', 'error');
        return;
    }

    await actualizarFechaCarrito();
    await cargarCarrito();
}

async function eliminarItemCarrito(idItem) {
    const { error } = await supabase
        .from('item_carrito')
        .delete()
        .eq('id_item_carrito', idItem);

    if (error) {
        console.error('Error al eliminar ítem:', error.message);
        Swal.fire('Error', 'No se pudo quitar el artículo del carrito.', 'error');
        return;
    }

    await actualizarFechaCarrito();
    await cargarCarrito();
}

async function vaciarCarritoCompleto() {
    if (!carritoActualId || itemsCache.length === 0) return;

    const confirmacion = await Swal.fire({
        title: '¿Vaciar carrito?',
        text: 'Se quitarán todos los artículos de tu carrito actual.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, vaciar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const { error } = await supabase
        .from('item_carrito')
        .delete()
        .eq('id_carrito', carritoActualId);

    if (error) {
        console.error('Error al vaciar carrito:', error.message);
        Swal.fire('Error', 'No se pudo vaciar el carrito.', 'error');
        return;
    }

    await actualizarFechaCarrito();
    await cargarCarrito();
}

function cargarImagenBase64(ruta) {
    return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width;
            canvas.height = img.naturalHeight || img.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/jpeg', 0.9));
        };
        img.onerror = () => resolve(null);
        img.src = ruta;
    });
}

async function generarComprobantePdf({ idPedido, fechaIso, items = [], totalMonto = 0, notaEntrega = '', correoUsuario = '' } = {}) {
    const { jsPDF } = window.jspdf || {};
    if (!jsPDF) return;

    const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'letter'
    });

    const margenIzq = 14;
    const margenDer = 14;
    const anchoUtil = doc.internal.pageSize.getWidth() - margenIzq - margenDer;
    const limiteInferior = doc.internal.pageSize.getHeight() - 20;

    let y = 16;

    function asegurarEspacio(altoRequerido, tamFuente = 11, estilo = 'normal') {
        if (y + altoRequerido > limiteInferior) {
            doc.addPage();
            y = 20;
            doc.setFont('helvetica', estilo);
            doc.setFontSize(tamFuente);
        }
    }

    const logoBase64 = await cargarImagenBase64('logo.jpeg');
    let xTitulo = margenIzq;

    if (logoBase64) {
        const anchoLogo = 22;
        const altoLogo = 22;
        doc.addImage(logoBase64, 'JPEG', margenIzq, y, anchoLogo, altoLogo);
        xTitulo = margenIzq + anchoLogo + 6;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.text('DEY Online Store', xTitulo, y + 9);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    doc.text('Comprobante de Pedido', xTitulo, y + 16);

    y += logoBase64 ? 28 : 22;

    doc.setDrawColor(200);
    doc.line(margenIzq, y, doc.internal.pageSize.getWidth() - margenDer, y);
    y += 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.text(`Pedido #: ${idPedido}`, margenIzq, y);
    y += 7;

    doc.text(`Fecha: ${new Date(fechaIso).toLocaleString('es-CR')}`, margenIzq, y);
    y += 7;

    if (correoUsuario) {
        doc.text(`Cliente: ${correoUsuario}`, margenIzq, y);
        y += 7;
    }

    if (notaEntrega) {
        const lineasNota = doc.splitTextToSize(`Entrega / Nota: ${notaEntrega}`, anchoUtil);
        asegurarEspacio(lineasNota.length * 6, 11, 'normal');
        doc.text(lineasNota, margenIzq, y);
        y += lineasNota.length * 6 + 2;
    }

    y += 4;
    asegurarEspacio(14, 11, 'bold');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Detalle de productos:', margenIzq, y);
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);

    items.forEach(item => {
        const nombre = item.productos?.nombre || 'Producto';
        const cant = Number(item.cantidad || 1);
        const precio = Number(item.productos?.precio || 0);
        const subtotal = cant * precio;
        const lineaTexto = `- ${nombre} x${cant} (${formatearColones(precio)} c/u) = ${formatearColones(subtotal)}`;

        const lineasItem = doc.splitTextToSize(lineaTexto, anchoUtil);
        const altoItem = lineasItem.length * 5.5 + 2;

        asegurarEspacio(altoItem, 10.5, 'normal');
        doc.text(lineasItem, margenIzq, y);
        y += altoItem;
    });

    y += 4;
    asegurarEspacio(18, 13, 'bold');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`Total: ${formatearColones(totalMonto)}`, margenIzq, y);
    y += 10;

    asegurarEspacio(12, 9, 'italic');
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    const notaPie = doc.splitTextToSize(
        'Tienda sin cobro en línea. Pedido sujeto a coordinación con la tienda.',
        anchoUtil
    );
    doc.text(notaPie, margenIzq, y);

    doc.save(`comprobante_pedido_${idPedido}.pdf`);
}

async function procesarFinalizarCompra() {
    if (!carritoActualId || itemsCache.length === 0 || procesandoCompra) return;

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        window.location.href = 'login.html';
        return;
    }

    for (const item of itemsCache) {
        const cant = Number(item.cantidad || 1);
        const stockActual = Number(item.productos?.stock ?? 0);
        if (cant > stockActual) {
            Swal.fire(
                'Stock insuficiente',
                `"${item.productos?.nombre || 'Un producto'}" solo tiene ${stockActual} unidad(es) disponible(s).`,
                'warning'
            );
            return;
        }
    }

    const { value: datosEntrega } = await Swal.fire({
        title: 'Confirmar pedido',
        html: `
            <div class="text-start">
                <label class="form-label fw-semibold" for="swalNotaEntrega">Dirección o punto de entrega / observación</label>
                <input id="swalNotaEntrega" class="form-control" placeholder="Ej: Heredia centro o retiro a coordinar">
                <small class="text-muted d-block mt-2">No se realizará ningún cobro en línea.</small>
            </div>
        `,
        showCancelButton: true,
        confirmButtonColor: '#ff66c4',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Registrar y descargar PDF',
        cancelButtonText: 'Cancelar',
        preConfirm: () => ({
            notaEntrega: document.getElementById('swalNotaEntrega').value.trim()
        })
    });

    if (!datosEntrega) return;

    procesandoCompra = true;
    actualizarResumen(
        itemsCache.reduce((acc, i) => acc + Number(i.cantidad || 0), 0),
        itemsCache.reduce((acc, i) => acc + Number(i.cantidad || 0) * Number(i.productos?.precio || 0), 0),
        true
    );

    const totalMonto = itemsCache.reduce((acc, item) => {
        return acc + Number(item.cantidad || 0) * Number(item.productos?.precio || 0);
    }, 0);

    const fechaIso = new Date().toISOString();

    try {
        const { data: pedidoCreado, error: errorPedido } = await supabase
            .from('pedidos')
            .insert([{
                id_usuario: user.id,
                id_direccion: null,
                fecha: fechaIso,
                total: totalMonto,
                estado: 'Pendiente'
            }])
            .select('id_pedido')
            .single();

        if (errorPedido) throw errorPedido;

        const idPedido = pedidoCreado.id_pedido;

        for (const item of itemsCache) {
            const cant = Number(item.cantidad || 1);
            const precioUnit = Number(item.productos?.precio || 0);
            const stockActual = Number(item.productos?.stock ?? 0);
            const nuevoStock = Math.max(0, stockActual - cant);

            const { error: errorDetalle } = await supabase
                .from('detalle_pedido')
                .insert([{
                    id_pedido: idPedido,
                    id_producto: item.id_producto,
                    cantidad: cant,
                    precio_unitario: precioUnit
                }]);

            if (errorDetalle) throw errorDetalle;

            const { error: errorStock } = await supabase
                .from('productos')
                .update({ stock: nuevoStock })
                .eq('id_producto', item.id_producto);

            if (errorStock) throw errorStock;
        }

        const { error: errorBorrarItems } = await supabase
            .from('item_carrito')
            .delete()
            .eq('id_carrito', carritoActualId);

        if (errorBorrarItems) throw errorBorrarItems;

        const { error: errorCerrarCarrito } = await supabase
            .from('carrito')
            .update({ estado: 'convertido', fecha_actualizacion: fechaIso })
            .eq('id_carrito', carritoActualId);

        if (errorCerrarCarrito) throw errorCerrarCarrito;

        await generarComprobantePdf({
            idPedido,
            fechaIso,
            items: itemsCache,
            totalMonto,
            notaEntrega: datosEntrega.notaEntrega,
            correoUsuario: user.email
        });

        procesandoCompra = false;
        carritoActualId = null;
        itemsCache = [];
        renderizarCarritoVacio('¡Gracias por tu pedido! Tu comprobante PDF se descargó.');

        await Swal.fire({
            icon: 'success',
            title: `Pedido #${idPedido} registrado`,
            text: 'Se generó tu comprobante PDF y se actualizó el inventario.',
            confirmButtonColor: '#ff66c4'
        });
    } catch (error) {
        procesandoCompra = false;
        console.error('Error al finalizar compra:', error.message);
        renderizarItems();
        Swal.fire('Error', error.message || 'No se pudo completar el pedido.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    await cargarCarrito();

    const contenedor = document.getElementById('contenedorItemsCarrito');
    if (contenedor) {
        contenedor.addEventListener('click', (e) => {
            const btnCant = e.target.closest('.btn-cant-item');
            if (btnCant) {
                const idItem = Number(btnCant.dataset.id);
                const delta = Number(btnCant.dataset.delta);
                if (!Number.isNaN(idItem) && !Number.isNaN(delta)) {
                    cambiarCantidadItem(idItem, delta);
                }
                return;
            }

            const btnEliminar = e.target.closest('.btn-eliminar-item');
            if (btnEliminar) {
                const idItem = Number(btnEliminar.dataset.id);
                if (!Number.isNaN(idItem)) {
                    eliminarItemCarrito(idItem);
                }
            }
        });
    }

    const btnVaciar = document.getElementById('btnVaciarCarrito');
    if (btnVaciar) {
        btnVaciar.addEventListener('click', vaciarCarritoCompleto);
    }

    const btnFinalizar = document.getElementById('btnFinalizarCompra');
    if (btnFinalizar) {
        btnFinalizar.addEventListener('click', procesarFinalizarCompra);
    }
});