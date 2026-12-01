import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = "https://ypnkyhjuiaubmpfzprlh.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlwbmt5aGp1aWF1Ym1wZnpwcmxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI2MjA4OTEsImV4cCI6MjEwODE5Njg5MX0.YpZABNNXWf700SVkaeeVaXw8pf-giw9ZV4sIjmgZB3A";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function verificarAccesoAdmin() {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        window.location.href = 'login.html';
        return false;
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
        return false;
    }

    return true;
}

function formatearFechaCR(valorFecha) {
    if (!valorFecha) return 'Fecha no disponible';

    const normalizada = typeof valorFecha === 'string' && !/([zZ]|[+-]\d{2}:?\d{2})$/.test(valorFecha)
        ? valorFecha.replace(' ', 'T') + 'Z'
        : valorFecha;

    const fechaObj = new Date(normalizada);
    if (Number.isNaN(fechaObj.getTime())) return 'Fecha inválida';

    return new Intl.DateTimeFormat('es-CR', {
        timeZone: 'America/Costa_Rica',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    }).format(fechaObj);
}

async function obtenerMensajes() {
    const tbody = document.getElementById('tbodyMensajes');
    if (!tbody) return;

    tbody.innerHTML = `<tr><td colspan="4" class="text-center py-4 text-muted">Cargando mensajes...</td></tr>`;

    try {
        const { data, error } = await supabase
            .from('mensaje_contacto')
            .select('*')
            .order('fecha_envio', { ascending: false });

        if (error) throw error;

        if (!data || data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center py-4 text-muted">No hay mensajes registrados todavía.</td></tr>`;
            return;
        }

        tbody.innerHTML = '';
        data.forEach(msg => {
            const fechaFormateada = formatearFechaCR(msg.fecha_envio);
            const fila = `
                <tr>
                    <td class="ps-3 fw-semibold">${escapeHtml(msg.nombre)}</td>
                    <td><a href="mailto:${escapeHtml(msg.correo)}" class="text-decoration-none">${escapeHtml(msg.correo)}</a></td>
                    <td>${escapeHtml(msg.mensaje)}</td>
                    <td class="text-muted small">${fechaFormateada}</td>
                </tr>
            `;
            tbody.innerHTML += fila;
        });
    } catch (error) {
        console.error('Error al cargar mensajes:', error.message);
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-4 text-danger">Error al cargar los mensajes desde la base de datos.</td></tr>`;
        Swal.fire('Error', 'No se pudieron cargar los mensajes.', 'error');
    }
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

document.addEventListener('DOMContentLoaded', async () => {
    const autorizado = await verificarAccesoAdmin();
    if (autorizado) {
        await obtenerMensajes();
    }

    const btnActualizar = document.getElementById('btnActualizar');
    if (btnActualizar) {
        btnActualizar.addEventListener('click', obtenerMensajes);
    }
});