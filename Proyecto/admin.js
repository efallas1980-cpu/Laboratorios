import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const BUCKET_PRODUCTOS = 'productos';
let inventarioCache = [];
let categoriasCache = [];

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
    if (!idCategoria) return 'Sin categoría';
    const cat = categoriasCache.find(c => Number(c.id_categoria) === Number(idCategoria));
    if (!cat) return `Categoría #${idCategoria}`;
    return cat.activo === false ? `${cat.nombre} (Inactiva)` : cat.nombre;
}

async function subirArchivoStorage(archivo, carpeta = 'productos') {
    const extension = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
    const prefijo = carpeta === 'categorias' ? 'cat' : 'prod';
    const rutaArchivo = `${carpeta}/${prefijo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${extension}`;

    const { error: uploadError } = await supabase.storage
        .from(BUCKET_PRODUCTOS)
        .upload(rutaArchivo, archivo, {
            cacheControl: '3600',
            upsert: false
        });

    if (uploadError) {
        throw uploadError;
    }

    const { data: urlData } = supabase.storage
        .from(BUCKET_PRODUCTOS)
        .getPublicUrl(rutaArchivo);

    return urlData.publicUrl;
}

function setPreviewCategoria(url) {
    const preview = document.getElementById('previewImagenCat');
    if (!preview) return;
    if (url) {
        preview.src = url;
        preview.classList.remove('d-none');
    } else {
        preview.removeAttribute('src');
        preview.classList.add('d-none');
    }
}

function poblarSelectCategorias(idSeleccionado = '') {
    const select = document.getElementById('categoriaProd');
    if (!select) return;

    const activas = categoriasCache.filter(c => c.activo !== false);

    if (activas.length === 0) {
        select.innerHTML = '<option value="" selected disabled>No hay categorías activas</option>';
        return;
    }

    select.innerHTML = '<option value="" selected disabled>Selecciona una categoría...</option>';
    activas.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = String(cat.id_categoria);
        opt.textContent = cat.nombre;
        if (idSeleccionado && Number(idSeleccionado) === Number(cat.id_categoria)) {
            opt.selected = true;
        }
        select.appendChild(opt);
    });
}

function renderizarTablaCategorias() {
    const tbody = document.getElementById('tablaCategoriasBody');
    if (!tbody) return;

    if (!categoriasCache || categoriasCache.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">No hay categorías registradas.</td></tr>';
        return;
    }

    tbody.innerHTML = categoriasCache.map(cat => {
        const estaActiva = cat.activo !== false;
        const imgUrl = cat.imagen_url || 'logo.jpeg';
        return `
            <tr>
                <td class="fw-semibold">#${escapeHtml(cat.id_categoria)}</td>
                <td>
                    <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(cat.nombre)}" width="44" height="44" class="object-fit-cover rounded border">
                </td>
                <td class="fw-semibold">${escapeHtml(cat.nombre)}</td>
                <td>
                    <span class="badge ${estaActiva ? 'bg-success' : 'bg-secondary'}">
                        ${estaActiva ? 'Activa' : 'Inactiva'}
                    </span>
                </td>
                <td>
                    <div class="btn-group btn-group-sm" role="group" aria-label="Acciones de categoría">
                        <button type="button" class="btn btn-outline-primary btn-editar-cat" data-id="${cat.id_categoria}" title="Editar categoría">
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button type="button" class="btn ${estaActiva ? 'btn-outline-warning' : 'btn-outline-success'} btn-toggle-cat" data-id="${cat.id_categoria}" title="${estaActiva ? 'Desactivar categoría' : 'Activar categoría'}">
                            <i class="bi ${estaActiva ? 'bi-eye-slash' : 'bi-eye'}"></i>
                        </button>
                        <button type="button" class="btn btn-outline-danger btn-eliminar-cat" data-id="${cat.id_categoria}" title="Eliminar categoría">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

async function cargarCategorias(idSeleccionado = '') {
    const tbody = document.getElementById('tablaCategoriasBody');
    const { data, error } = await supabase
        .from('categorias')
        .select('id_categoria, nombre, activo, imagen_url')
        .order('id_categoria', { ascending: true });

    if (error) {
        console.error('Error al cargar categorías:', error.message);
        categoriasCache = [];
        poblarSelectCategorias(idSeleccionado);
        if (tbody) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-danger py-3">Error al cargar categorías.</td></tr>';
        }
        return;
    }

    categoriasCache = data || [];
    poblarSelectCategorias(idSeleccionado);
    renderizarTablaCategorias();
}

function abrirModalCategoria(cat = null) {
    const modalEl = document.getElementById('modalNuevaCategoria');
    const tituloEl = document.getElementById('tituloModalCategoria');
    const idInput = document.getElementById('idCategoriaEdit');
    const nombreInput = document.getElementById('nombreCategoria');
    const activaInput = document.getElementById('activaCategoria');
    const imagenInput = document.getElementById('imagenCategoria');
    const imagenActualInput = document.getElementById('imagenCategoriaActual');

    if (imagenInput) imagenInput.value = '';

    if (cat) {
        if (tituloEl) tituloEl.textContent = 'Editar Categoría';
        if (idInput) idInput.value = String(cat.id_categoria);
        if (nombreInput) nombreInput.value = cat.nombre || '';
        if (activaInput) activaInput.checked = cat.activo !== false;
        if (imagenActualInput) imagenActualInput.value = cat.imagen_url || '';
        setPreviewCategoria(cat.imagen_url || 'logo.jpeg');
    } else {
        if (tituloEl) tituloEl.textContent = 'Nueva Categoría';
        if (idInput) idInput.value = '';
        if (nombreInput) nombreInput.value = '';
        if (activaInput) activaInput.checked = true;
        if (imagenActualInput) imagenActualInput.value = '';
        setPreviewCategoria('');
    }

    if (modalEl && window.bootstrap) {
        const instancia = window.bootstrap.Modal.getOrCreateInstance(modalEl);
        instancia.show();
    }
}

async function editarCategoriaModal(idCategoria) {
    const cat = categoriasCache.find(item => Number(item.id_categoria) === Number(idCategoria));
    if (!cat) return;

    const imgActual = cat.imagen_url || 'logo.jpeg';

    const { value: formValues } = await Swal.fire({
        title: 'Editar Categoría',
        html: `
            <div class="text-start">
                <div class="d-flex align-items-center gap-3 mb-3">
                    <img id="swalCatPreviewImg" src="${escapeHtml(imgActual)}" alt="${escapeHtml(cat.nombre)}" width="64" height="64" class="object-fit-cover rounded border">
                    <div class="flex-grow-1">
                        <label class="form-label fw-semibold mb-1" for="swalCatImagen">Cambiar imagen (opcional)</label>
                        <input id="swalCatImagen" type="file" accept="image/*" class="form-control form-control-sm">
                    </div>
                </div>

                <label class="form-label fw-semibold mb-1" for="swalCatNombre">Nombre</label>
                <input id="swalCatNombre" class="form-control mb-3" value="${escapeHtml(cat.nombre || '')}">

                <div class="form-check">
                    <input id="swalCatActiva" type="checkbox" class="form-check-input" ${cat.activo !== false ? 'checked' : ''}>
                    <label class="form-check-label" for="swalCatActiva">Categoría activa</label>
                </div>
            </div>
        `,
        focusConfirm: false,
        showCancelButton: true,
        confirmButtonColor: '#ff66c4',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Guardar cambios',
        cancelButtonText: 'Cancelar',
        didOpen: () => {
            const inputImg = document.getElementById('swalCatImagen');
            const previewImg = document.getElementById('swalCatPreviewImg');
            if (inputImg && previewImg) {
                inputImg.addEventListener('change', () => {
                    const file = inputImg.files?.[0];
                    previewImg.src = file ? URL.createObjectURL(file) : imgActual;
                });
            }
        },
        preConfirm: () => {
            const nombre = document.getElementById('swalCatNombre').value.trim();
            const activo = Boolean(document.getElementById('swalCatActiva').checked);
            const archivoNuevaImg = document.getElementById('swalCatImagen')?.files?.[0] || null;

            if (!nombre) {
                Swal.showValidationMessage('El nombre no puede quedar vacío.');
                return false;
            }

            return { nombre, activo, archivoNuevaImg };
        }
    });

    if (!formValues) return;

    try {
        Swal.fire({
            title: 'Guardando cambios...',
            text: formValues.archivoNuevaImg ? 'Subiendo nueva imagen y actualizando categoría.' : 'Actualizando categoría.',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        let imagen_url = cat.imagen_url || null;
        if (formValues.archivoNuevaImg) {
            imagen_url = await subirArchivoStorage(formValues.archivoNuevaImg, 'categorias');
        }

        const { error } = await supabase
            .from('categorias')
            .update({
                nombre: formValues.nombre,
                activo: formValues.activo,
                imagen_url
            })
            .eq('id_categoria', idCategoria);

        if (error) throw error;

        const selectActual = document.getElementById('categoriaProd')?.value || '';
        const nuevoSeleccionado = formValues.activo
            ? idCategoria
            : (Number(selectActual) === Number(idCategoria) ? '' : selectActual);

        await cargarCategorias(nuevoSeleccionado);
        await cargarProductos();

        await Swal.fire({
            icon: 'success',
            title: 'Actualizada',
            text: 'La categoría se guardó correctamente.',
            timer: 1400,
            showConfirmButton: false
        });
    } catch (error) {
        console.error('Error al editar categoría:', error.message);
        Swal.fire('Error', error.message || 'No se pudieron guardar los cambios.', 'error');
    }
}

async function guardarCategoria(e) {
    e.preventDefault();

    const idEdit = document.getElementById('idCategoriaEdit').value.trim();
    const nombre = document.getElementById('nombreCategoria').value.trim();
    const activo = Boolean(document.getElementById('activaCategoria').checked);
    const archivoCat = document.getElementById('imagenCategoria')?.files?.[0] || null;
    const imagenActual = document.getElementById('imagenCategoriaActual')?.value.trim() || null;

    if (!nombre) {
        Swal.fire('Nombre requerido', 'Ingresa un nombre para la categoría.', 'warning');
        return;
    }

    const btnSubmit = e.target.querySelector('button[type="submit"]');
    if (btnSubmit) btnSubmit.disabled = true;

    try {
        Swal.fire({
            title: 'Guardando categoría...',
            text: archivoCat ? 'Subiendo imagen y guardando cambios.' : 'Guardando en la base de datos.',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        let imagen_url = imagenActual;
        if (archivoCat) {
            imagen_url = await subirArchivoStorage(archivoCat, 'categorias');
        }

        const payload = {
            nombre,
            activo,
            imagen_url
        };

        let idGuardado = idEdit ? Number(idEdit) : null;

        if (idGuardado) {
            const { error } = await supabase
                .from('categorias')
                .update(payload)
                .eq('id_categoria', idGuardado);

            if (error) throw error;
        } else {
            const { data: creada, error } = await supabase
                .from('categorias')
                .insert([payload])
                .select('id_categoria')
                .single();

            if (error) throw error;
            idGuardado = creada?.id_categoria || '';
        }

        const modalEl = document.getElementById('modalNuevaCategoria');
        if (modalEl && window.bootstrap) {
            const instancia = window.bootstrap.Modal.getInstance(modalEl);
            if (instancia) instancia.hide();
        }

        await cargarCategorias(activo ? idGuardado : '');
        await cargarProductos();

        await Swal.fire({
            icon: 'success',
            title: 'Guardado',
            text: idEdit ? 'Categoría actualizada correctamente.' : 'Categoría creada correctamente.',
            timer: 1400,
            showConfirmButton: false
        });
    } catch (error) {
        console.error('Error al guardar categoría:', error.message);
        Swal.fire('Error', error.message || 'No se pudo guardar la categoría.', 'error');
    } finally {
        if (btnSubmit) btnSubmit.disabled = false;
    }
}

async function alternarEstadoCategoria(idCategoria) {
    const cat = categoriasCache.find(c => Number(c.id_categoria) === Number(idCategoria));
    if (!cat) return;

    const nuevoEstado = !(cat.activo !== false);

    const { error } = await supabase
        .from('categorias')
        .update({ activo: nuevoEstado })
        .eq('id_categoria', idCategoria);

    if (error) {
        console.error('Error al cambiar estado de categoría:', error.message);
        Swal.fire('Error', 'No se pudo cambiar el estado de la categoría.', 'error');
        return;
    }

    const selectActual = document.getElementById('categoriaProd')?.value || '';
    await cargarCategorias(selectActual);
    await cargarProductos();
}

async function eliminarCategoria(idCategoria) {
    const cat = categoriasCache.find(c => Number(c.id_categoria) === Number(idCategoria));
    if (!cat) return;

    const { count, error: countError } = await supabase
        .from('productos')
        .select('id_producto', { count: 'exact', head: true })
        .eq('id_categoria', idCategoria);

    if (countError) {
        console.error('Error al verificar productos de la categoría:', countError.message);
        Swal.fire('Error', 'No se pudo verificar si la categoría tiene productos asociados.', 'error');
        return;
    }

    if ((count || 0) > 0) {
        await Swal.fire({
            icon: 'warning',
            title: 'Categoría en uso',
            text: `Esta categoría tiene ${count} producto(s) asignado(s). Desactívala o cambia la categoría de esos productos antes de eliminarla.`,
            confirmButtonColor: '#ff66c4'
        });
        return;
    }

    const confirmacion = await Swal.fire({
        title: '¿Eliminar categoría?',
        text: `Se eliminará "${cat.nombre}" de forma permanente.`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc3545',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    });

    if (!confirmacion.isConfirmed) return;

    const { error } = await supabase
        .from('categorias')
        .delete()
        .eq('id_categoria', idCategoria);

    if (error) {
        console.error('Error al eliminar categoría:', error.message);
        Swal.fire('Error', 'No se pudo eliminar la categoría.', 'error');
        return;
    }

    const selectActual = document.getElementById('categoriaProd')?.value || '';
    const nuevoSeleccionado = Number(selectActual) === Number(idCategoria) ? '' : selectActual;

    await cargarCategorias(nuevoSeleccionado);
    await cargarProductos();

    await Swal.fire('Eliminada', 'La categoría fue eliminada correctamente.', 'success');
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
    const imgActual = prod.imagen_url || 'logo.jpeg';
    const opcionesCat = categoriasCache
        .map(cat => `<option value="${cat.id_categoria}" ${Number(catActual) === Number(cat.id_categoria) ? 'selected' : ''}>${escapeHtml(cat.nombre)}${cat.activo === false ? ' (Inactiva)' : ''}</option>`)
        .join('');

    const { value: formValues } = await Swal.fire({
        title: 'Editar Producto',
        html: `
            <div class="text-start">
                <div class="d-flex align-items-center gap-3 mb-3">
                    <img id="swalPreviewImg" src="${escapeHtml(imgActual)}" alt="${escapeHtml(prod.nombre)}" width="64" height="64" class="object-fit-cover rounded border">
                    <div class="flex-grow-1">
                        <label class="form-label fw-semibold mb-1" for="swalImagen">Cambiar imagen (opcional)</label>
                        <input id="swalImagen" type="file" accept="image/*" class="form-control form-control-sm">
                    </div>
                </div>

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
                    ${opcionesCat}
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
        didOpen: () => {
            const inputImg = document.getElementById('swalImagen');
            const previewImg = document.getElementById('swalPreviewImg');
            if (inputImg && previewImg) {
                inputImg.addEventListener('change', () => {
                    const file = inputImg.files?.[0];
                    previewImg.src = file ? URL.createObjectURL(file) : imgActual;
                });
            }
        },
        preConfirm: () => {
            const nombre = document.getElementById('swalNombre').value.trim();
            const precio = parseFloat(document.getElementById('swalPrecio').value);
            const stock = parseInt(document.getElementById('swalStock').value, 10);
            const catVal = document.getElementById('swalCategoria').value;
            const id_categoria = catVal ? parseInt(catVal, 10) : null;
            const descripcion = document.getElementById('swalDescripcion').value.trim();
            const archivoNuevaImg = document.getElementById('swalImagen')?.files?.[0] || null;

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
                descripcion: descripcion || null,
                archivoNuevaImg
            };
        }
    });

    if (!formValues) return;

    try {
        Swal.fire({
            title: 'Guardando cambios...',
            text: formValues.archivoNuevaImg ? 'Subiendo nueva imagen y actualizando producto.' : 'Actualizando producto.',
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading()
        });

        let imagen_url = prod.imagen_url || null;
        if (formValues.archivoNuevaImg) {
            imagen_url = await subirArchivoStorage(formValues.archivoNuevaImg, 'productos');
        }

        const { error } = await supabase
            .from('productos')
            .update({
                nombre: formValues.nombre,
                precio: formValues.precio,
                stock: formValues.stock,
                id_categoria: formValues.id_categoria,
                descripcion: formValues.descripcion,
                imagen_url
            })
            .eq('id_producto', idProducto);

        if (error) throw error;

        await Swal.fire({
            icon: 'success',
            title: 'Actualizado',
            text: 'Los cambios del producto se guardaron correctamente.',
            timer: 1400,
            showConfirmButton: false
        });

        await cargarProductos();
    } catch (error) {
        console.error('Error al editar producto:', error.message);
        Swal.fire('Error', error.message || 'No se pudieron guardar los cambios.', 'error');
    }
}

async function subirImagenProducto(archivo) {
    return subirArchivoStorage(archivo, 'productos');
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

    await cargarCategorias();
    await cargarProductos();

    const modalCatEl = document.getElementById('modalNuevaCategoria');
    if (modalCatEl) {
        modalCatEl.addEventListener('show.bs.modal', (e) => {
            const trigger = e.relatedTarget;
            if (trigger && trigger.closest('#tablaCategoriasBody')) return;
            abrirModalCategoria(null);
        });
    }

    const inputImgCat = document.getElementById('imagenCategoria');
    if (inputImgCat) {
        inputImgCat.addEventListener('change', () => {
            const file = inputImgCat.files?.[0];
            const actual = document.getElementById('imagenCategoriaActual')?.value || '';
            setPreviewCategoria(file ? URL.createObjectURL(file) : actual);
        });
    }

    const categoriaForm = document.getElementById('categoriaForm');
    if (categoriaForm) {
        categoriaForm.addEventListener('submit', guardarCategoria);
    }

    const tbodyCategorias = document.getElementById('tablaCategoriasBody');
    if (tbodyCategorias) {
        tbodyCategorias.addEventListener('click', (e) => {
            const btnEditar = e.target.closest('.btn-editar-cat');
            if (btnEditar) {
                e.preventDefault();
                e.stopPropagation();
                const idCat = Number(btnEditar.dataset.id);
                if (!Number.isNaN(idCat)) {
                    editarCategoriaModal(idCat);
                }
                return;
            }

            const btnToggle = e.target.closest('.btn-toggle-cat');
            if (btnToggle) {
                const idCat = Number(btnToggle.dataset.id);
                if (!Number.isNaN(idCat)) {
                    alternarEstadoCategoria(idCat);
                }
                return;
            }

            const btnEliminar = e.target.closest('.btn-eliminar-cat');
            if (btnEliminar) {
                const idCat = Number(btnEliminar.dataset.id);
                if (!Number.isNaN(idCat)) {
                    eliminarCategoria(idCat);
                }
            }
        });
    }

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

                const catGuardada = String(id_categoria);
                form.reset();
                document.getElementById('stockProd').value = '1';
                poblarSelectCategorias(catGuardada);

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