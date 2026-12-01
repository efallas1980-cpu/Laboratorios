import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const CATEGORIAS = {
    1: 'Deportes 🎾',
    2: 'Calzado 👟',
    3: 'Accesorios 🕶️',
    4: 'Regalos 🎁',
    5: 'Maquillaje 💄'
};

const BUCKET_PRODUCTOS = 'productos';
let inventarioCache = [];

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

function obtenerNombreCategoria(idCategoria) {
    const numId = Number(idCategoria);
    return CATEGORIAS[numId] || 'Sin categoría';
}

async function verificarAccesoAdmin() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        window.location.href = 'login.html';
        return false;
    }

    const { data: perfil, error } = await supabase
        .from('usuarios')
        .select('rol')
        .eq('id_usuario', user.id)
        .maybeSingle();

    if (error || !perfil || perfil.rol !== 'admin') {
        await Swal.fire({
            title: 'Acceso Denegado',
            text: 'No tienes permisos de administrador para acceder a este panel.',
            icon: 'error',
            confirmButtonColor: '#ff66c4'
        });
        window.location.href = 'index.html';
        return false;
    }

    return true;
}

async function cargarProductos() {
    const tbody = document.getElementById('tablaProductosBody');
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">Cargando inventario...</td></tr>`;

    const { data: productos, error } = await supabase
        .from('productos')
        .select('*')
        .order('id_producto', { ascending: false });

    if (error) {
        console.error('Error al cargar productos:', error.message);
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-danger">Error al cargar los productos.</td></tr>`;
        return;
    }

    inventarioCache = productos || [];

    if (inventarioCache.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-muted">No hay productos registrados todavía.</td></tr>`;
        return;
    }

    tbody.innerHTML = '';
    inventarioCache.forEach(prod => {
        const idProd = prod.id_producto;
        const imgUrl = prod.imagen_url || 'logo.jpeg';
        const precioFormateado = formatearColones(prod.precio);
        const stockCant = Number(prod.stock ?? 0);
        const badgeStock = stockCant > 0 ? 'bg-success' : 'bg-secondary';
        const nombreCategoria = obtenerNombreCategoria(prod.id_categoria);

        tbody.innerHTML += `
            <tr>
                <td>
                    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(prod.nombre)}" width="50" height="50" class="object-fit-cover rounded">
                </td>
                <td>
                    <div class="fw-semibold">${escapeHtml(prod.nombre)}</div>
                    <span class="badge bg-light text-dark border mt-1">${escapeHtml(nombreCategoria)}</span>
                    ${prod.descripcion ? `<small class="text-muted d-block text-truncate mt-1" style="max-width: 240px;">${escapeHtml(prod.descripcion)}</small>` : ''}
                </td>
                <td>${precioFormateado}</td>
                <td>
                    <span class="badge ${badgeStock}">${stockCant} uds.</span>
                </td>
                <td>
                    <div class="btn-group btn-group-sm" role="group" aria-label="Acciones del producto">
                        <button type="button" class="btn btn-outline-secondary btn-stock-delta" data-id="${idProd}" data-delta="-1" ${stockCant <= 0 ? 'disabled' : ''} title="Restar 1 unidad">
                            <i class="bi bi-dash"></i>
                        </button>
                        <button type="button" class="btn btn-outline-success btn-stock-delta" data-id="${idProd}" data-delta="1" title="Sumar 1 unidad">
                            <i class="bi bi-plus"></i>
                        </button>
                        <button type="button" class="btn btn-outline-primary btn-editar-prod" data-id="${idProd}" title="Editar producto">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button type="button" class="btn btn-outline-danger btn-eliminar-prod" data-id="${idProd}" title="Eliminar producto">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    });
}

async function ajustarStockProducto(idProducto, delta) {
    const { data: actual, error: readError } = await supabase
        .from('productos')
        .select('stock')
        .eq('id_producto', idProducto)
        .single();

    if (readError || !actual) {
        console.error('Error al consultar stock actual:', readError?.message);
        Swal.fire('Error', 'No se pudo consultar el stock actual.', 'error');
        return;
    }

    const stockActual = Number(actual.stock ?? 0);
    const nuevoStock = Math.max(0, stockActual + delta);

    if (nuevoStock === stockActual) return;

    const { error: updateError } = await supabase
        .from('productos')
        .update({ stock: nuevoStock })
        .eq('id_producto', idProducto);

    if (updateError) {
        console.error('Error al actualizar stock:', updateError.message);
        Swal.fire('Error', 'No se pudo actualizar el stock en la base de datos.', 'error');
        return;
    }

    await cargarProductos();
}

async function editarProductoModal(idProducto) {
    const prod = inventarioCache.find(item => Number(item.id_producto) === idProducto);
    if (!prod) return;

    const catActual = prod.id_categoria ? Number(prod.id_categoria) : '';

    const { value: formValues } = await Swal.fire({
        title: 'Editar Producto',
        html: `
            <div class="text-start">
                <label class="form-label fw-semibold mb-1" for="swalNombre">Nombre</label>
                <input id="swalNombre" class="form-control mb-3" value="${escapeHtml(prod.nombre)}">

                <div class="row g-2 mb-3">
                    <div class="col-6">
                        <label class="form-label fw-semibold mb-1" for="swalPrecio">Precio (₡)</label>
                        <input id="swalPrecio" type="number" step="0.01" min="0" class="form-control" value="${Number(prod.precio) || 0}">
                    </div>
                    <div class="col-6">
                        <label class="form-label fw-semibold mb-1" for="swalStock">Stock exacto</label>
                        <input id="swalStock" type="number" min="0" step="1" class="form-control" value="${Number(prod.stock) || 0}">
                    </div>
                </div>

                <label class="form-label fw-semibold mb-1" for="swalCategoria">Categoría</label>
                <select id="swalCategoria" class="form-select mb-3">
                    <option value="">Sin categoría</option>
                    <option value="1" ${catActual === 1 ? 'selected' : ''}>Deportes 🎾</option>
                    <option value="2" ${catActual === 2 ? 'selected' : ''}>Calzado 👟</option>
                    <option value="3" ${catActual === 3 ? 'selected' : ''}>Accesorios 🕶️</option>
                    <option value="4" ${catActual === 4 ? 'selected' : ''}>Regalos 🎁</option>
                    <option value="5" ${catActual === 5 ? 'selected' : ''}>Maquillaje 💄</option>
                </select>

                <label class="form-label fw-semibold mb-1" for="swalDescripcion">Descripción</label>
                <textarea id="swalDescripcion" class="form-control" rows="3">${escapeHtml(prod.descripcion || '')}</textarea>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonColor: '#ff66c4',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Guardar cambios',
        cancelButtonText: 'Cancelar',
        preConfirm: () => {
            const nombre = document.getElementById('swalNombre').value.trim();
            const precio = parseFloat(document.getElementById('swalPrecio').value);
            const stock = parseInt(document.getElementById('swalStock').value, 10);
            const catVal = document.getElementById('swalCategoria').value;
            const id_categoria = catVal ? parseInt(catVal, 10) : null;
            const descripcion = document.getElementById('swalDescripcion').value.trim();

            if (!nombre) {
                Swal.showValidationMessage('El nombre no puede quedar vacío.');
                return false;
            }
            if (Number.isNaN(precio) || precio < 0) {
                Swal.showValidationMessage('Ingresa un precio válido.');
                return false;
            }
            if (Number.isNaN(stock) || stock < 0) {
                Swal.showValidationMessage('El stock debe ser 0 o mayor.');
                return false;
            }

            return {
                nombre,
                precio,
                stock,
                id_categoria,
                descripcion: descripcion || null
            };
        }
    });

    if (!formValues) return;

    const { error } = await supabase
        .from('productos')
        .update(formValues)
        .eq('id_producto', idProducto);

    if (error) {
        console.error('Error al editar producto:', error.message);
        Swal.fire('Error', 'No se pudieron guardar los cambios.', 'error');
        return;
    }

    await Swal.fire({
        icon: 'success',
        title: 'Actualizado',
        text: 'Los cambios del producto se guardaron correctamente.',
        timer: 1400,
        showConfirmButton: false
    });

    await cargarProductos();
}

async function subirImagenProducto(archivo) {
    const extension = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
    const nombreArchivo = `prod_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${extension}`;

    const { error: uploadError } = await supabase.storage
        .from(BUCKET_PRODUCTOS)
        .upload(nombreArchivo, archivo, {
            cacheControl: '3600',
            upsert: false
        });

    if (uploadError) {
        throw uploadError;
    }

    const { data: urlData } = supabase.storage
        .from(BUCKET_PRODUCTOS)
        .getPublicUrl(nombreArchivo);

    return urlData.publicUrl;
}

async function eliminarProducto(idProducto) {
    const confirmacion = await Swal.fire({
        title: '¿Eliminar producto?',
        text: 'Esta acción quitará el producto del inventario.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const { error } = await supabase
        .from('productos')
        .delete()
        .eq('id_producto', idProducto);

    if (error) {
        console.error('Error al eliminar producto:', error.message);
        Swal.fire('Error', 'No se pudo eliminar el producto.', 'error');
        return;
    }

    await Swal.fire('Eliminado', 'El producto fue eliminado del inventario.', 'success');
    await cargarProductos();
}

document.addEventListener('DOMContentLoaded', async () => {
    const autorizado = await verificarAccesoAdmin();
    if (!autorizado) return;

    await cargarProductos();

    const form = document.getElementById('productoForm');
    if (form) {
        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            const nombre = document.getElementById('nombreProd').value.trim();
            const precio = parseFloat(document.getElementById('precioProd').value);
            const stock = parseInt(document.getElementById('stockProd').value, 10);
            const catSelect = document.getElementById('categoriaProd');
            const id_categoria = catSelect && catSelect.value ? parseInt(catSelect.value, 10) : null;
            const archivo = document.getElementById('imagenProd').files[0];
            const descripcion = document.getElementById('descripcionProd').value.trim();

            if (!nombre || Number.isNaN(precio) || precio < 0 || Number.isNaN(stock) || stock < 0 || !archivo) {
                Swal.fire('Datos incompletos', 'Revisa el nombre, precio, stock e imagen del producto.', 'warning');
                return;
            }

            if (!id_categoria) {
                Swal.fire('Categoría requerida', 'Selecciona una categoría para el producto.', 'warning');
                return;
            }

            const btnSubmit = form.querySelector('button[type="submit"]');
            if (btnSubmit) btnSubmit.disabled = true;

            try {
                Swal.fire({
                    title: 'Guardando producto...',
                    text: 'Subiendo imagen y registrando en la base de datos.',
                    allowOutsideClick: false,
                    didOpen: () => Swal.showLoading()
                });

                const imagen_url = await subirImagenProducto(archivo);

                const { error: dbError } = await supabase
                    .from('productos')
                    .insert([{
                        nombre,
                        precio,
                        stock,
                        id_categoria,
                        imagen_url,
                        descripcion: descripcion || null,
                        activo: true
                    }]);

                if (dbError) throw dbError;

                form.reset();
                document.getElementById('stockProd').value = '1';

                await Swal.fire('¡Listo!', 'El producto se guardó correctamente.', 'success');
                await cargarProductos();
            } catch (error) {
                console.error('Error al guardar producto:', error.message);
                Swal.fire('Error', error.message || 'No se pudo guardar el producto.', 'error');
            } finally {
                if (btnSubmit) btnSubmit.disabled = false;
            }
        });
    }

    const tbody = document.getElementById('tablaProductosBody');
    if (tbody) {
        tbody.addEventListener('click', (e) => {
            const btnDelta = e.target.closest('.btn-stock-delta');
            if (btnDelta) {
                const idProd = Number(btnDelta.dataset.id);
                const delta = Number(btnDelta.dataset.delta);
                if (!Number.isNaN(idProd) && !Number.isNaN(delta)) {
                    ajustarStockProducto(idProd, delta);
                }
                return;
            }

            const btnEditar = e.target.closest('.btn-editar-prod');
            if (btnEditar) {
                const idProd = Number(btnEditar.dataset.id);
                if (!Number.isNaN(idProd)) {
                    editarProductoModal(idProd);
                }
                return;
            }

            const btnEliminar = e.target.closest('.btn-eliminar-prod');
            if (btnEliminar) {
                const idProd = Number(btnEliminar.dataset.id);
                if (!Number.isNaN(idProd)) {
                    eliminarProducto(idProd);
                }
            }
        });
    }
});