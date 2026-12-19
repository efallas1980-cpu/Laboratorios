import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let categoriasCache = [];
let productosCache = [];
let categoriaActiva = 'all';

function escapeHtml(text) {
    if (!text) return '';
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatearColones(monto) {
    return new Intl.NumberFormat('es-CR', {
        style: 'currency',
        currency: 'CRC',
        minimumFractionDigits: 0
    }).format(Number(monto) || 0);
}

function actualizarContadorCarrito() {
    const badge = document.getElementById('contadorCarrito');
    if (!badge) return;

    try {
        const carrito = JSON.parse(localStorage.getItem('carritoDEY') || '[]');
        const total = carrito.reduce((acc, item) => acc + (Number(item.cantidad) || 1), 0);
        badge.textContent = String(total);
    } catch {
        badge.textContent = '0';
    }
}

async function cargarCategorias() {
    const contenedor = document.getElementById('barraCategorias');
    if (!contenedor) return;

    const { data, error } = await supabase
        .from('categorias')
        .select('id_categoria, nombre, imagen_url, activo')
        .neq('activo', false)
        .order('id_categoria', { ascending: true });

    if (error) {
        console.error('Error cargando categorías:', error.message);
        contenedor.innerHTML = '<div class="col-12"><p class="text-danger small py-2 mb-0">Error al cargar categorías.</p></div>';
        return;
    }

    categoriasCache = data || [];
    renderizarBarraCategorias();
}

function renderizarBarraCategorias() {
    const contenedor = document.getElementById('barraCategorias');
    if (!contenedor) return;

    const btnTodas = document.querySelector('.btn-filtro-cat[data-categoria="all"]');
    if (btnTodas) {
        const esTodas = categoriaActiva === 'all';
        btnTodas.classList.toggle('active', esTodas);
        btnTodas.classList.toggle('btn-dark', esTodas);
        btnTodas.classList.toggle('btn-outline-dark', !esTodas);
    }

    if (!categoriasCache.length) {
        contenedor.innerHTML = '<div class="col-12"><p class="text-muted small py-2 mb-0">Sin categorías disponibles.</p></div>';
        return;
    }

    contenedor.innerHTML = categoriasCache.map(cat => {
        const idCat = String(cat.id_categoria);
        const imgUrl = cat.imagen_url || 'logo.jpeg';
        const activa = String(categoriaActiva) === idCat;

        return `
            <div class="col-6 col-md-4 col-lg-2">
                <button type="button"
                        class="card border-0 shadow-sm w-100 overflow-hidden position-relative p-0 btn-filtro-cat ${activa ? 'border border-3 border-danger' : ''}"
                        data-categoria="${escapeHtml(idCat)}"
                        style="height: 120px;">
                    <img src="${escapeHtml(imgUrl)}"
                         alt="${escapeHtml(cat.nombre)}"
                         class="w-100 h-100 object-fit-cover">
                    <div class="position-absolute top-0 start-0 w-100 h-100 d-flex align-items-end p-2"
                         style="background: linear-gradient(to top, rgba(0,0,0,0.78), rgba(0,0,0,0.12));">
                        <span class="text-white fw-bold small text-truncate">${escapeHtml(cat.nombre)}</span>
                    </div>
                </button>
            </div>
        `;
    }).join('');
}

async function cargarProductos() {
    const contenedor = document.getElementById('catalogoProductos');
    if (!contenedor) return;

    const { data, error } = await supabase
        .from('productos')
        .select('*')
        .neq('activo', false)
        .order('id_producto', { ascending: false });

    if (error) {
        console.error('Error cargando productos:', error.message);
        contenedor.innerHTML = '<p class="text-center text-danger py-4">Error al cargar productos.</p>';
        return;
    }

    productosCache = data || [];
    renderizarCatalogo();
}

function renderizarCatalogo() {
    const contenedor = document.getElementById('catalogoProductos');
    const titulo = document.getElementById('tituloCatalogo');
    if (!contenedor) return;

    let lista = productosCache;
    if (categoriaActiva !== 'all') {
        const idNum = Number(categoriaActiva);
        lista = productosCache.filter(p => Number(p.id_categoria) === idNum);
        const cat = categoriasCache.find(c => Number(c.id_categoria) === idNum);
        if (titulo) titulo.textContent = cat ? `Categoría: ${cat.nombre}` : 'Catálogo Filtrado';
    } else if (titulo) {
        titulo.textContent = 'Catálogo Disponible';
    }

    if (!lista.length) {
        contenedor.innerHTML = '<p class="text-center text-muted py-4">No hay productos en esta categoría.</p>';
        return;
    }

    contenedor.innerHTML = lista.map(prod => {
        const imgUrl = prod.imagen_url || 'logo.jpeg';
        const stock = Number(prod.stock ?? 0);

        return `
            <div class="col-6 col-md-4 col-lg-3">
                <div class="card h-100 border-0 shadow-sm">
                    <img src="${escapeHtml(imgUrl)}"
                         alt="${escapeHtml(prod.nombre)}"
                         class="card-img-top object-fit-cover"
                         style="height: 190px;">
                    <div class="card-body d-flex flex-column">
                        <h6 class="card-title fw-bold text-dey-blue mb-1">${escapeHtml(prod.nombre)}</h6>
                        ${prod.descripcion ? `<p class="card-text text-muted small text-truncate mb-2">${escapeHtml(prod.descripcion)}</p>` : ''}
                        <div class="mt-auto">
                            <div class="fw-bold fs-6 mb-2">${formatearColones(prod.precio)}</div>
                            <button type="button"
                                    class="btn btn-sm btn-dey-pink w-100 fw-bold btn-agregar-carrito"
                                    data-id="${prod.id_producto}"
                                    ${stock <= 0 ? 'disabled' : ''}>
                                ${stock > 0 ? '<i class="bi bi-cart-plus me-1"></i>Agregar' : 'Agotado'}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

function agregarAlCarrito(idProducto) {
    const prod = productosCache.find(p => Number(p.id_producto) === Number(idProducto));
    if (!prod) return;

    const carrito = JSON.parse(localStorage.getItem('carritoDEY') || '[]');
    const existente = carrito.find(item => Number(item.id_producto) === Number(idProducto));

    if (existente) {
        existente.cantidad = (Number(existente.cantidad) || 1) + 1;
    } else {
        carrito.push({
            id_producto: prod.id_producto,
            nombre: prod.nombre,
            precio: Number(prod.precio) || 0,
            imagen_url: prod.imagen_url || 'logo.jpeg',
            cantidad: 1
        });
    }

    localStorage.setItem('carritoDEY', JSON.stringify(carrito));
    actualizarContadorCarrito();

    if (window.Swal) {
        Swal.fire({
            icon: 'success',
            title: 'Agregado',
            text: `${prod.nombre} se añadió al carrito.`,
            timer: 1100,
            showConfirmButton: false
        });
    }
}

document.addEventListener('DOMContentLoaded', async () => {
    actualizarContadorCarrito();
    await cargarCategorias();
    await cargarProductos();

    document.addEventListener('click', (e) => {
        const btnFiltro = e.target.closest('.btn-filtro-cat');
        if (btnFiltro) {
            categoriaActiva = btnFiltro.dataset.categoria || 'all';
            renderizarBarraCategorias();
            renderizarCatalogo();
            return;
        }

        const btnAgregar = e.target.closest('.btn-agregar-carrito');
        if (btnAgregar) {
            const idProd = Number(btnAgregar.dataset.id);
            if (!Number.isNaN(idProd)) agregarAlCarrito(idProd);
        }
    });
});