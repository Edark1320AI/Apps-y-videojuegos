// Aviso visible si la app no arranca.
(function () {
  var errors = [];
  window.addEventListener('error', function (e) { errors.push(e.message || 'error al cargar un archivo'); }, true);
  window.addEventListener('unhandledrejection', function (e) { errors.push(String(e.reason)); });
  setTimeout(function () {
    if (window.__ready) return;
    var v = (navigator.userAgent.match(/Chrome\/([\d.]+)/) || [])[1] || 'desconocida';
    var box = document.createElement('pre');
    box.id = 'bootError';
    box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;padding:12px;background:#400;color:#fff;white-space:pre-wrap;font-size:13px;user-select:text';
    box.textContent = 'LaTeX Local no pudo arrancar.\nVersión de WebView: ' + v + '\n' + (errors.join('\n') || 'Sin detalle: sigue cargando o se detuvo.');
    document.body.appendChild(box);
  }, 8000);
})();
