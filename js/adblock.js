/**
 * BecaMax — Detector de AdBlock
 * Técnica: elemento "cebo" con nombres de clase típicos de anuncios.
 * Los adblockers lo ocultan; si detectamos que tiene altura 0, mostramos el aviso.
 */
(function () {
  'use strict';

  // --- Crear elemento cebo ---
  var bait = document.createElement('div');
  bait.setAttribute('class', 'ad-banner ads advertisement pub_300x250 adsbox doubleclick ad-placeholder');
  bait.setAttribute('id', 'adblock-bait');
  bait.style.cssText = [
    'width:1px',
    'height:1px',
    'position:absolute',
    'top:-9999px',
    'left:-9999px',
    'pointer-events:none',
  ].join(';');
  document.body ? document.body.appendChild(bait) : document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(bait); });

  // Los huecos van con aria-hidden hasta que haya anuncios (README). Mientras
  // tanto no se le pide a nadie que quite su bloqueador.
  function hayAnuncios() {
    return Array.prototype.some.call(document.querySelectorAll('.adsbygoogle'), function (hueco) {
      return !hueco.closest('[aria-hidden="true"]');
    });
  }

  // --- Comprobar tras un pequeño delay (los adblockers necesitan un tick) ---
  function checkAdBlock() {
    if (!hayAnuncios()) {
      if (bait.parentNode) bait.parentNode.removeChild(bait);
      return;
    }
    var detected = false;

    if (!bait || !document.body.contains(bait)) {
      // El nodo fue eliminado del DOM por el bloqueador
      detected = true;
    } else {
      var style = window.getComputedStyle(bait);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseInt(style.maxHeight) === 0
      ) {
        detected = true;
      }
    }

    // Limpiar el cebo
    if (bait && bait.parentNode) bait.parentNode.removeChild(bait);

    if (detected) {
      showAdBlockWarning();
    }
  }

  // --- Mostrar overlay de aviso ---
  function showAdBlockWarning() {
    // Evitar duplicados
    if (document.getElementById('adblock-overlay')) return;

    var overlay = document.createElement('div');
    overlay.id = 'adblock-overlay';
    overlay.innerHTML = [
      '<div class="adblock-modal">',
      '  <div class="adblock-icon"></div>',
      '  <h2 class="adblock-title">Hemos detectado un bloqueador de anuncios</h2>',
      '  <p class="adblock-text">',
      '    BecaMax es un proyecto gratuito. Los anuncios son la única forma de mantener el servicio',
      '    activo. Por favor, desactiva tu adblocker para esta página y recarga.',
      '  </p>',
      '  <div class="adblock-steps">',
      '    <div class="adblock-step"><span class="adblock-step-num">1</span> Haz clic en el icono de tu adblocker (ej. uBlock, AdBlock Plus)</div>',
      '    <div class="adblock-step"><span class="adblock-step-num">2</span> Selecciona "Desactivar en este sitio" o "Pausar"</div>',
      '    <div class="adblock-step"><span class="adblock-step-num">3</span> Recarga la página</div>',
      '  </div>',
      '  <button class="adblock-btn" onclick="window.location.reload()">Ya lo desactivé — Recargar</button>',
      '  <button class="btn btn-secondary btn-sm" id="adblock-dismiss" style="width:100%">Seguir sin desactivarlo</button>',
      '</div>',
    ].join('');

    document.body.appendChild(overlay);

    document.getElementById('adblock-dismiss').addEventListener('click', function () {
      overlay.classList.add('adblock-hiding');
      setTimeout(function () { overlay.remove(); }, 350);
    });
  }

  // Esperar 300 ms para que los bloqueadores hayan actuado
  setTimeout(checkAdBlock, 300);
})();
