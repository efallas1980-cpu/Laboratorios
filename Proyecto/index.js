import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let categoriasCache = [];
let productosCache = [];
let categoriaSeleccionada = 'all';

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

async function actualizarContadorCarrito() {
    const badge = document.getElementById('contadorCarrito');
    if (!badge) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
        badge.textContent = '0';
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

    if (errorCarrito || !carritoActivo) {
        badge.textContent = '0';
        return;
    }

    const { data: items, error: errorItems } = await supabase
        .from('item_carrito')
        .select('cantidad')
        .eq('id_carrito', carritoActivo.id_carrito);

    if (errorItems) {
        badge.textContent = '0';
        return;
    }

    const totalUnidades = (items || []).reduce((acc, item) => acc + Number(item.cantidad || 0), 0);
    badge.textContent = String(totalUnidades);
}

function renderizarBarraCategorias() {
    const barra = document.getElementById('barraCategorias');
    if (!barra) return;

    if (!categoriasCache || categoriasCache.length === 0) {
        barra.innerHTML = '<div class="col-12"><p class="text-muted small py-2 mb-0">No hay categorías activas.</p></div>';
        return;
    }

    barra.innerHTML = categoriasCache.map((cat, idx) => {
        const esUltimaImpar = (categoriasCache.length % 2 !== 0) && (idx === categoriasCache.length - 1);
        const colClass = esUltimaImpar ? 'col-12 col-md' : 'col-6 col-md';
        const activa = String(categoriaSeleccionada) === String(cat.id_categoria);

        return `
            <div class="${colClass}">
                <button type="button" class="btn ${activa ? 'btn-dark active' : 'btn-outline-dark'} w-100 py-3 btn-filtro-cat" data-categoria="${escapeHtml(cat.id_categoria)}">
                    ${escapeHtml(cat.nombre)}
                </button>
            </div>
        `;
    }).join('');
}

async function cargarCategoriasDesdeSupabase() {
    const { data, error } = await supabase
        .from('categorias')
        .select('id_categoria, nombre, descripcion, activo')
        .eq('activo', true)
        .order('id_categoria', { ascending: true });

    if (error) {
        console.error('Error al cargar categorías:', error.message);
        categoriasCache = [];
    } else {
        categoriasCache = data || [];
    }

    renderizarBarraCategorias();
}

function renderizarTarjetaProducto(prod) {
    const imgUrl = prod.imagen_url || 'logo.jpeg';
    const precioFmt = formatearColones(prod.precio);
    const stockCant = Number(prod.stock ?? 0);
    const sinStock = stockCant <= 0;

    return `
        <div class="col-12 col-sm-6 col-md-4 col-lg-3">
            <div class="card h-100 shadow-sm border-0">
                <img src="${escapeHtml(imgUrl)}" class="card-img-top object-fit-cover" alt="${escapeHtml(prod.nombre)}" style="height: 200px;">
                <div class="card-body d-flex flex-column">
                    <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <h5 class="card-title fw-bold mb-0">${escapeHtml(prod.nombre)}</h5>
                        <span class="badge ${sinStock ? 'bg-secondary' : 'bg-success'}">
                            ${sinStock ? 'Agotado' : `${stockCant} disp.`}
                        </span>
                    </div>
                    <p class="card-text text-muted small flex-grow-1">${escapeHtml(prod.descripcion || 'Sin descripción adicional.')}</p>
                    <div class="fw-bold fs-5 text-dey-blue mb-3">${precioFmt}</div>
                    <button type="button" class="btn btn-dey-pink w-100 fw-bold btn-agregar-carrito" data-id="${prod.id_producto}" ${sinStock ? 'disabled' : ''}>
                        <i class="bi bi-cart-plus me-1"></i> ${sinStock ? 'Agotado' : 'Agregar al Carrito'}
                    </button>
                </div>
            </div>
        </div>
    `;
}

function renderizarCatalogo() {
    const contenedor = document.getElementById('catalogoProductos');
    const titulo = document.getElementById('tituloCatalogo');
    if (!contenedor) return;

    if (!productosCache || productosCache.length === 0) {
        contenedor.innerHTML = '<div class="col-12"><p class="text-center text-muted py-4">No hay productos disponibles en este momento.</p></div>';
        return;
    }

    let htmlFinal = '';

    if (categoriaSeleccionada === 'all') {
        if (titulo) titulo.textContent = 'Catálogo Disponible';

        categoriasCache.forEach(cat => {
            const items = productosCache.filter(p => Number(p.id_categoria) === Number(cat.id_categoria));
            if (items.length > 0) {
                htmlFinal += `
                    <div class="col-12 mt-4">
                        <h4 class="fw-bold text-dey-blue border-bottom pb-2 mb-3">${escapeHtml(cat.nombre)}</h4>
                    </div>
                    ${items.map(renderizarTarjetaProducto).join('')}
                `;
            }
        });

        const idsConocidos = new Set(categoriasCache.map(c => Number(c.id_categoria)));
        const sinCategoria = productosCache.filter(p => !p.id_categoria || !idsConocidos.has(Number(p.id_categoria)));
        if (sinCategoria.length > 0) {
            htmlFinal += `
                <div class="col-12 mt-4">
                    <h4 class="fw-bold text-dey-blue border-bottom pb-2 mb-3">Otros Productos</h4>
                </div>
                ${sinCategoria.map(renderizarTarjetaProducto).join('')}
            `;
        }
    } else {
        const idCatNum = Number(categoriaSeleccionada);
        const infoCat = categoriasCache.find(c => Number(c.id_categoria) === idCatNum);
        const nombreCat = infoCat ? infoCat.nombre : 'Categoría';

        if (titulo) titulo.textContent = `Categoría: ${nombreCat}`;

        const filtrados = productosCache.filter(p => Number(p.id_categoria) === idCatNum);

        if (filtrados.length === 0) {
            htmlFinal = `<div class="col-12"><p class="text-center text-muted py-4">Aún no hay productos publicados en <strong>${escapeHtml(nombreCat)}</strong>.</p></div>`;
        } else {
            htmlFinal = filtrados.map(renderizarTarjetaProducto).join('');
        }
    }

    contenedor.innerHTML = htmlFinal;
}

async function cargarProductosDesdeSupabase() {
    const contenedor = document.getElementById('catalogoProductos');
    if (contenedor) {
        contenedor.innerHTML = '<div class="col-12"><p class="text-center text-muted py-4">Cargando productos...</p></div>';
    }

    const { data, error } = await supabase
        .from('productos')
        .select('*')
        .eq('activo', true)
        .order('id_producto', { ascending: false });

    if (error) {
        console.error('Error al cargar catálogo:', error.message);
        if (contenedor) {
            contenedor.innerHTML = '<div class="col-12"><p class="text-center text-danger py-4">Error al conectar con la tienda.</p></div>';
        }
        return;
    }

    productosCache = data || [];
    renderizarCatalogo();
}

function sincronizarEstadoBotonesFiltro(valorActivo) {
    const botones = document.querySelectorAll('.btn-filtro-cat');
    botones.forEach(btn => {
        const esActivo = String(btn.dataset.categoria) === String(valorActivo);
        btn.classList.toggle('btn-dark', esActivo);
        btn.classList.toggle('active', esActivo);
        btn.classList.toggle('btn-outline-dark', !esActivo);
    });
}

function inicializarFiltrosCategoria() {
    document.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-filtro-cat');
        if (!btn) return;

        categoriaSeleccionada = btn.dataset.categoria || 'all';
        sincronizarEstadoBotonesFiltro(categoriaSeleccionada);
        renderizarCatalogo();
    });
}

async function obtenerOCrearCarritoActivo(idUsuario) {
    const { data: carritoExistente, error: errorBusqueda } = await supabase
        .from('carrito')
        .select('id_carrito')
        .eq('id_usuario', idUsuario)
        .eq('estado', 'activo')
        .order('id_carrito', { ascending: false })
        .limit(1)
        .maybeSingle();

    if (errorBusqueda) {
        throw errorBusqueda;
    }

    if (carritoExistente) {
        return carritoExistente.id_carrito;
    }

    const { data: carritoCreado, error: errorCrear } = await supabase
        .from('carrito')
        .insert([{
            id_usuario: idUsuario,
            estado: 'activo',
            fecha_creacion: new Date().toISOString(),
            fecha_actualizacion: new Date().toISOString()
        }])
        .select('id_carrito')
        .single();

    if (errorCrear) {
        throw errorCrear;
    }

    return carritoCreado.id_carrito;
}

async function manejarAgregarAlCarrito(idProducto) {
    const prod = productosCache.find(p => Number(p.id_producto) === idProducto);
    if (!prod) return;

    const stockDisponible = Number(prod.stock ?? 0);
    if (stockDisponible <= 0) {
        Swal.fire('Agotado', 'Este producto no tiene stock disponible.', 'info');
        return;
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
        const irLogin = await Swal.fire({
            icon: 'info',
            title: 'Inicia sesión',
            text: 'Necesitas iniciar sesión para guardar productos en tu carrito.',
            showCancelButton: true,
            confirmButtonColor: '#ff66c4',
            cancelButtonColor: '#6c757d',
            confirmButtonText: 'Ir a Iniciar Sesión',
            cancelButtonText: 'Cancelar'
        });

        if (irLogin.isConfirmed) {
            window.location.href = 'login.html';
        }
        return;
    }

    try {
        const idCarrito = await obtenerOCrearCarritoActivo(user.id);

        const { data: itemExistente, error: errorItem } = await supabase
            .from('item_carrito')
            .select('id_item_carrito, cantidad')
            .eq('id_carrito', idCarrito)
            .eq('id_producto', idProducto)
            .maybeSingle();

        if (errorItem) {
            throw errorItem;
        }

        if (itemExistente) {
            const nuevaCantidad = Number(itemExistente.cantidad || 0) + 1;

            if (nuevaCantidad > stockDisponible) {
                Swal.fire(
                    'Límite de stock',
                    `Solo hay ${stockDisponible} unidad(es) disponible(s) de "${prod.nombre}".`,
                    'warning'
                );
                return;
            }

            const { error: errorUpdate } = await supabase
                .from('item_carrito')
                .update({ cantidad: nuevaCantidad })
                .eq('id_item_carrito', itemExistente.id_item_carrito);

            if (errorUpdate) {
                throw errorUpdate;
            }
        } else {
            const { error: errorInsert } = await supabase
                .from('item_carrito')
                .insert([{
                    id_carrito: idCarrito,
                    id_producto: idProducto,
                    cantidad: 1
                }]);

            if (errorInsert) {
                throw errorInsert;
            }
        }

        await supabase
            .from('carrito')
            .update({ fecha_actualizacion: new Date().toISOString() })
            .eq('id_carrito', idCarrito);

        await actualizarContadorCarrito();

        Swal.fire({
            icon: 'success',
            title: 'Agregado al carrito',
            text: `"${prod.nombre}" se guardó en tu carrito.`,
            confirmButtonColor: '#ff66c4',
            timer: 1500,
            showConfirmButton: false
        });
    } catch (error) {
        console.error('Error al agregar al carrito:', error.message);
        Swal.fire('Error', error.message || 'No se pudo agregar el producto al carrito.', 'error');
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    inicializarFiltrosCategoria();
    await actualizarContadorCarrito();
    await cargarCategoriasDesdeSupabase();
    await cargarProductosDesdeSupabase();

    const contenedor = document.getElementById('catalogoProductos');
    if (contenedor) {
        contenedor.addEventListener('click', (e) => {
            const btnCarrito = e.target.closest('.btn-agregar-carrito');
            if (!btnCarrito) return;

            const idProd = Number(btnCarrito.dataset.id);
            if (!Number.isNaN(idProd)) {
                manejarAgregarAlCarrito(idProd);
            }
        });
    }
});