/**
 * BecaMax - Configuración
 * Gestión de accesibilidad, seguridad y eliminación de cuentas.
 */

document.addEventListener('DOMContentLoaded', async () => {
    const session = await requireAuth();
    if (session) {
      cargarPreferencias();
    }
  
    const deleteInput = document.getElementById('inputEliminarConfirm');
    if(deleteInput) {
      deleteInput.addEventListener('input', (e) => {
        const btn = document.getElementById('btnConfirmarEliminar');
        if (e.target.value === 'BORRAR') {
          btn.disabled = false;
        } else {
          btn.disabled = true;
        }
      });
    }
  });
  
  // ==========================================
  // APARIENCIA E INICIALIZACIÓN
  // ==========================================
  function cargarPreferencias() {
    // Revisar local storage para el tema unificado
    const useLightMode = localStorage.getItem('theme') === 'light';
    const toggle = document.getElementById('toggleTheme');
    
    if (useLightMode) {
      document.body.classList.add('light-mode');
      if (toggle) toggle.checked = true;
    } else {
      document.body.classList.remove('light-mode');
      if (toggle) toggle.checked = false;
    }
    
    // Los ajustes de correo que había aquí solo se guardaban en este navegador y
    // nadie los leía. A quien había dicho que no, se le cuenta.
    if (localStorage.getItem('becamax_correos') === 'false' || localStorage.getItem('becamax_frecuencia') === 'nunca') {
      document.getElementById('avisoAjusteAntiguo').hidden = false;
    }
  }

  // ==========================================
  // ALERTAS
  // ==========================================
  // Es lo único que mira el envío de alertas: filtros_guardados.activo.
  async function pausarAlertas() {
    const btn = document.getElementById('btnPausarAlertas');
    btn.disabled = true;
    const { data: { session } } = await AuthAPI.getSession();
    const { error } = session
      ? await supabaseClient.from('filtros_guardados').update({ activo: false }).eq('user_id', session.user.id)
      : { error: { message: 'sin sesión' } };
    btn.disabled = false;

    if (error) {
      console.error('Error al pausar las alertas:', error);
      showToast('No se han podido pausar. Inténtalo de nuevo o páusalas en tu panel.', 'error');
      return;
    }
    localStorage.removeItem('becamax_correos');
    localStorage.removeItem('becamax_frecuencia');
    document.getElementById('avisoAjusteAntiguo').hidden = true;
    showToast('Todas tus alertas están pausadas. Puedes volver a activarlas en tu panel.', 'success');
  }
  
  function alternarTema() {
    const toggle = document.getElementById('toggleTheme');
    // Actualizar también el botón del header de auth.js si está visible
    const headerToggle = document.getElementById('themeToggle');

    if (toggle.checked) {
      document.body.classList.add('light-mode');
      localStorage.setItem('theme', 'light');
      if (headerToggle) headerToggle.innerHTML = ICON_MOON;
    } else {
      document.body.classList.remove('light-mode');
      localStorage.setItem('theme', 'dark');
      if (headerToggle) headerToggle.innerHTML = ICON_SUN;
    }
  }
  
  // ==========================================
  // SEGURIDAD
  // ==========================================
  async function actualizarContrasena(e) {
    e.preventDefault();
    
    const password = document.getElementById('confPassword').value;
    const passwordConfirm = document.getElementById('confPasswordConfirm').value;
    const btn = document.getElementById('btnGuardarSeguridad');
  
    if (password !== passwordConfirm) {
      showToast('Las contraseñas no coinciden.', 'error');
      return;
    }
  
    if (password.length < 8) {
      showToast('La contraseña debe tener al menos 8 caracteres.', 'error');
      return;
    }
  
    btn.disabled = true;
    btn.textContent = 'Actualizando...';
  
    const { data, error } = await AuthAPI.updateUser({
      password: password
    });
  
    btn.disabled = false;
    btn.textContent = 'Actualizar Contraseña';
  
    if (error) {
      console.error('Error al cambiar contraseña:', error);
      showToast('Error al cambiar la contraseña. ' + error.message, 'error');
    } else {
      showToast('Contraseña actualizada correctamente.', 'success');
      document.getElementById('confPassword').value = '';
      document.getElementById('confPasswordConfirm').value = '';
    }
  }
  
  // ==========================================
  // DESCARGAR MIS DATOS (arts. 15 y 20 RGPD)
  // ==========================================
  // El backend decide de quién son los datos a partir de la cookie de sesión
  // (nunca de algo que mande esta página), así que aquí solo se pide y se
  // guarda el archivo.
  async function descargarMisDatos() {
    const btn = document.getElementById('btnDescargarDatos');
    const estado = document.getElementById('estadoDescargaDatos');
    btn.disabled = true;
    estado.textContent = 'Preparando tu archivo...';
    try {
      const res = await fetch(CONFIG.API_URL + '/auth/mis-datos', { credentials: 'include' });
      if (res.status === 401) throw new Error('Tu sesión ha caducado. Vuelve a iniciar sesión.');
      if (res.status === 429) throw new Error('Has pedido tus datos varias veces seguidas. Espera unos minutos.');
      if (!res.ok) throw new Error('No se han podido preparar tus datos. Inténtalo de nuevo más tarde.');

      const archivo = await res.blob();
      const nombre = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1]
        || 'becamax-mis-datos.json';
      const enlace = document.createElement('a');
      enlace.href = URL.createObjectURL(archivo);
      enlace.download = nombre;
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(enlace.href), 10000);
      estado.textContent = `Descargado: ${nombre}`;
    } catch (err) {
      estado.textContent = err.message;
      showToast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  // ==========================================
  // ELIMINAR CUENTA (ZONA DE PELIGRO)
  // ==========================================
  function procesoEliminarCuenta() {
    document.getElementById('inputEliminarConfirm').value = '';
    document.getElementById('btnConfirmarEliminar').disabled = true;
    document.getElementById('modalEliminar').classList.add('active');
  }
  
  async function ejecutarEliminacionCuenta() {
    const btn = document.getElementById('btnConfirmarEliminar');
    btn.disabled = true;
    btn.textContent = 'Borrando tus datos…';
  
    try {
      // El backend borra la cuenta y lo que no cae con ella: la foto, las
      // incidencias y el boletín. También cierra la sesión.
      const { error } = await AuthAPI.borrarCuenta();
      if (error?.status === 404) {
        // API anterior a esa ruta: lo de siempre, que al menos borra la cuenta.
        const { error: errorRpc } = await supabaseClient.rpc('delete_my_account');
        if (errorRpc) throw errorRpc;
        await AuthAPI.signOut();
      } else if (error) {
        throw error;
      }
      localStorage.removeItem('becamax_favorites');
      
      showToast('Tu cuenta ha sido eliminada por completo. ¡Buena suerte!', 'success');
      
      // Esperamos 3 segundos antes de redirigir para que el usuario pueda leer el mensaje
      setTimeout(() => {
        window.location.href = '../index.html';
      }, 3000);
  
    } catch (err) {
      console.error('Error purgueando cuenta:', err);
      showToast('Hubo un problema. Por favor intentalo de nuevo o contacta soporte.', 'error');
      btn.disabled = false;
      btn.textContent = 'Eliminar Ahora';
      document.getElementById('modalEliminar').classList.remove('active');
    }
  }
  
