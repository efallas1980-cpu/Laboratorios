import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://ypnkyhjuiaubmpfzprlh.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A';
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const BUCKET_PRODUCTOS = 'productos';

async function verificarAccesoAdmin() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        window.location.href = 'login.html';
        return;
    }

    const { data: perfil } = await supabase
        .from('usuarios')
        .select('rol')
        .eq('id_usuario', user.id)
        .maybeSingle();

    if (!perfil || perfil.rol !== 'admin') {
        await Swal.fire({
            title: 'Acceso Denegado',
            text: 'No tienes permisos de administrador para ver esta página.',
            icon: 'error',
            confirmButtonColor: '#ff66c4'
        });
        window.location.href = 'index.html';
        return;
    }

    cargarProductos();
}

async function cargarProductos() {
    const tbody = document.getElementById('tablaProductosBody');
    if (!tbody) return;

    tbody.innerHTML = '<tr><td colspan="4" class="text-center py-3">Cargando productos...</td></tr>';

    const { data: productos, error } = await supabase
        .from('productos')
        .select('*')
        .order('id_producto', { ascending: false });

    if (error) {
        console.error('Error al cargar productos:', error.message);
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-danger">Error al cargar el inventario.</td></tr>';
        return;
    }

    if (!productos || productos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">No hay productos registrados todavía.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    productos.forEach(prod => {
        const idProd = prod.id_producto;
        const imgUrl = prod.imagen_url || 'logo.jpeg';
        const precioFormateado = new Intl.NumberFormat('es-CR', {
            style: 'currency',
            currency: 'CRC',
            minimumFractionDigits: 0
        }).format(Number(prod.precio));

        tbody.innerHTML += `
            <tr>
                <td><img src="${imgUrl}" alt="${prod.nombre}" width="50" height="50" class="object-fit-cover rounded"></td>
                <td class="fw-semibold">${prod.nombre}</td>
                <td>${precioFormateado}</td>
                <td>
                    <button class="btn btn-sm btn-outline-danger" onclick="eliminarProducto(${idProd})">
                        <i class="bi bi-trash"></i>
                    </button>
                </td>
            </tr>
        `;
    });
}

document.getElementById('productoForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const nombre = document.getElementById('nombreProd').value.trim();
    const precio = parseFloat(document.getElementById('precioProd').value);
    const archivoInput = document.getElementById('imagenProd');
    const descripcion = document.getElementById('descripcionProd').value.trim();
    const archivo = archivoInput.files[0];

    if (!archivo) {
        Swal.fire({
            title: 'Falta la imagen',
            text: 'Selecciona un archivo de imagen para el producto.',
            icon: 'warning',
            confirmButtonColor: '#ff66c4'
        });
        return;
    }

    const extension = archivo.name.split('.').pop();
    const nombreArchivo = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;

    const { error: uploadError } = await supabase.storage
        .from(BUCKET_PRODUCTOS)
        .upload(nombreArchivo, archivo, { contentType: archivo.type, upsert: false });

    if (uploadError) {
        Swal.fire({
            title: 'Error al subir imagen',
            text: uploadError.message,
            icon: 'error',
            confirmButtonColor: '#ff66c4'
        });
        return;
    }

    const { data: urlData } = supabase.storage
        .from(BUCKET_PRODUCTOS)
        .getPublicUrl(nombreArchivo);

    const imagen_url = urlData.publicUrl;

    const { error: dbError } = await supabase
        .from('productos')
        .insert([{
            nombre,
            precio,
            imagen_url,
            descripcion: descripcion || null,
            stock: 0,
            activo: true
        }]);

    if (dbError) {
        Swal.fire({
            title: 'Error',
            text: 'No se pudo guardar el producto: ' + dbError.message,
            icon: 'error',
            confirmButtonColor: '#ff66c4'
        });
        return;
    }

    Swal.fire({
        title: '¡Producto Agregado!',
        text: 'La imagen se subió a Storage y el producto se guardó en la tienda.',
        icon: 'success',
        confirmButtonColor: '#ff66c4',
        timer: 2000,
        showConfirmButton: false
    });

    document.getElementById('productoForm').reset();
    cargarProductos();
});

window.eliminarProducto = async function(idProducto) {
    const confirmacion = await Swal.fire({
        title: '¿Estás seguro?',
        text: 'Esta acción eliminará el producto de la tienda.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#d33',
        cancelButtonColor: '#6c757d',
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar'
    });

    if (confirmacion.isConfirmed) {
        const { error } = await supabase
            .from('productos')
            .delete()
            .eq('id_producto', idProducto);

        if (error) {
            Swal.fire({
                title: 'Error al eliminar',
                text: error.message,
                icon: 'error',
                confirmButtonColor: '#ff66c4'
            });
            return;
        }

        Swal.fire({
            title: 'Eliminado',
            text: 'El producto ha sido borrado.',
            icon: 'success',
            confirmButtonColor: '#ff66c4',
            timer: 1500,
            showConfirmButton: false
        });

        cargarProductos();
    }
};

verificarAccesoAdmin();