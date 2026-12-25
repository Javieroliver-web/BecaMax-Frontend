// ============================================================
//  NUEVA-CONTRASENA.JS – cambiar la contraseña con el enlace del correo.
//  El token lo deja js/enlace-recuperacion.js en window.BecaMaxRecuperacion.
// ============================================================
(function () {
  const form = document.getElementById('formNueva');
  const boton = document.getElementById('btnNueva');
  const error = document.getElementById('nuevaError');

  function terminar(titulo, texto, enlace, destino) {
    form.hidden = true;
    document.getElementById('nuevaTitulo').textContent = titulo;
    document.getElementById('nuevaTexto').textContent = texto;
    const seguir = document.getElementById('nuevaSeguir');
    seguir.textContent = enlace;
    seguir.href = destino;
    seguir.hidden = false;
  }

  function avisar(texto) {
    error.textContent = texto;
    error.classList.add('visible');
  }

  const enlace = window.BecaMaxRecuperacion;
  if (!enlace) {
    terminar('Este enlace ya no vale',
      'Los enlaces para cambiar la contraseña caducan y solo se pueden usar una vez. Escribe tu correo en la página de acceso y pulsa «¿Olvidaste tu contraseña?» para recibir otro.',
      'Pedir otro enlace', '/pages/auth');
    return;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    error.classList.remove('visible');
    const password = document.getElementById('nuevaPassword').value;
    if (password.length < 8) return avisar('La contraseña debe tener al menos 8 caracteres.');
    if (password !== document.getElementById('nuevaPasswordRepetida').value) return avisar('Las dos contraseñas no coinciden.');

    boton.disabled = true;
    boton.textContent = 'Guardando…';
    const { data, error: fallo } = await AuthAPI.nuevaContrasena({ ...enlace, password });
    boton.disabled = false;
    boton.textContent = 'Guardar contraseña';
    if (fallo) return avisar(tradError(fallo.message));

    form.reset();
    if (data.sesion) terminar('Contraseña cambiada', 'Ya has entrado en tu cuenta.', 'Ir a mi panel', '/pages/dashboard');
    else terminar('Contraseña cambiada', 'Entra ahora con tu contraseña nueva.', 'Iniciar sesión', '/pages/auth');
  });
})();
