// Funciones que faltan en WebView antiguos. Se usa en la página y en el worker de PDF.js.
(function () {
  function def(o, name, fn) {
    if (o && !o[name]) Object.defineProperty(o, name, { value: fn, configurable: true, writable: true });
  }
  function at(i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return i >= 0 && i < this.length ? this[i] : undefined; }
  def(Array.prototype, 'at', at);
  def(String.prototype, 'at', at);
  def(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
  def(Object, 'hasOwn', function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  def(Array.prototype, 'findLastIndex', function (f, t) {
    for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return i;
    return -1;
  });
  def(Array.prototype, 'findLast', function (f, t) { var i = this.findLastIndex(f, t); return i < 0 ? undefined : this[i]; });
  def(Array.prototype, 'toSorted', function (f) { return Array.from(this).sort(f); });
  def(Promise, 'withResolvers', function () {
    var r = {};
    r.promise = new this(function (ok, no) { r.resolve = ok; r.reject = no; });
    return r;
  });
  def(Promise, 'try', function (f) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new this(function (ok) { ok(f.apply(undefined, args)); });
  });
  [Map.prototype, WeakMap.prototype].forEach(function (p) {
    def(p, 'getOrInsert', function (k, v) { if (!this.has(k)) this.set(k, v); return this.get(k); });
    def(p, 'getOrInsertComputed', function (k, f) { if (!this.has(k)) this.set(k, f(k)); return this.get(k); });
  });
  def(Math, 'sumPrecise', function (xs) {
    var sum = 0, c = 0;
    for (var x of xs) { var t = sum + x; c += Math.abs(sum) >= Math.abs(x) ? (sum - t) + x : (x - t) + sum; sum = t; }
    return sum + c;
  });
  def(URL, 'parse', function (u, base) { try { return new URL(u, base); } catch (e) { return null; } });
  def(AbortSignal, 'any', function (signals) {
    var c = new AbortController();
    for (var s of signals) {
      if (s.aborted) { c.abort(s.reason); break; }
      s.addEventListener('abort', function () { c.abort(this.reason); }, { once: true, signal: c.signal });
    }
    return c.signal;
  });
  def(Uint8Array.prototype, 'toHex', function () {
    return Array.from(this, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  });
  def(Uint8Array.prototype, 'toBase64', function () {
    var s = '';
    for (var i = 0; i < this.length; i += 32768) s += String.fromCharCode.apply(null, this.subarray(i, i + 32768));
    return btoa(s);
  });
  def(Uint8Array, 'fromBase64', function (b) { return Uint8Array.from(atob(b), function (ch) { return ch.charCodeAt(0); }); });
})();
