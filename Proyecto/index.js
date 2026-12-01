import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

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
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

async function cargarCatalogo() {
    const contenedor = document.getElementById('catalogoProductos');
    if (!contenedor) return;

    const { data: productos, error } = await supabase
        .from('productos')
        .select('*')
        .eq('activo', true)
        .order('id_producto', { ascending: false });

    if (error) {
        console.error('Error al cargar productos en index:', error.message);
        contenedor.innerHTML = '<p class="text-center text-danger py-4">No se pudieron cargar los productos.</p>';
        return;
    }

    if (!productos || productos.length === 0) {
        contenedor.innerHTML = '<p class="text-center text-muted py-4">No hay productos registrados todavía.</p>';
        return;
    }

    contenedor.innerHTML = productos.map(prod => {
        const imgUrl = prod.imagen_url || 'logo.jpeg';
        const precioFmt = formatearColones(prod.precio);

        return `
            <div class="col-12 col-sm-6 col-md-4 col-lg-3">
                <div class="card h-100 shadow-sm border-0">
                    <img src="${escapeHtml(imgUrl)}" class="card-img-top object-fit-cover" alt="${escapeHtml(prod.nombre)}" style="height: 200px;">
                    <div class="card-body d-flex flex-column">
                        <h5 class="card-title fw-bold mb-1">${escapeHtml(prod.nombre)}</h5>
                        <p class="card-text text-muted small flex-grow-1">${escapeHtml(prod.descripcion || '')}</p>
                        <div class="fw-bold fs-5 mb-2">${precioFmt}</div>
                        <button type="button" class="btn btn-dey-pink w-100 fw-bold">Ver Detalle</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

document.addEventListener('DOMContentLoaded', cargarCatalogo);