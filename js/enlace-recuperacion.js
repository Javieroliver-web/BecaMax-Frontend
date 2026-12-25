// ============================================================
//  ENLACE-RECUPERACION.JS – el enlace de «He olvidado mi contraseña».
//
//  Supabase manda a la persona de vuelta con un token detrás de la «#»:
//    #access_token=…&refresh_token=…&type=recovery
//  Quien tenga ese token puede cambiar la contraseña, así que este script va el
//  PRIMERO del <head>, antes que error-reporter.js (que manda la dirección de
//  la página a Discord), y lo quita de la dirección en cuanto lo lee.
//
//  Se carga en la página de la contraseña nueva y también en la portada: si la
//  dirección de esa página no está en las Redirect URLs de Supabase, el enlace
//  acaba en la portada.
// ============================================================
(function () {
  var PAGINA = '/pages/nueva-contrasena';
  var datos = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
  var enLaPagina = window.location.pathname.replace(/\.html$/, '') === PAGINA;

  if (!enLaPagina) {
    if (datos.get('type') === 'recovery' && datos.get('access_token')) {
      window.location.replace(PAGINA + window.location.hash);
    } else if (datos.get('error_code')) {
      // Enlace de un correo (recuperar o confirmar la cuenta) caducado o usado.
      window.location.replace('/pages/auth?error=enlace');
    }
    return;
  }

  if (datos.get('access_token')) {
    window.BecaMaxRecuperacion = { accessToken: datos.get('access_token'), refreshToken: datos.get('refresh_token') };
  }
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
})();
