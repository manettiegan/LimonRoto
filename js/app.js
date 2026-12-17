// LimonRoto · lógica de la app
import * as db from './db.js';

// ── Estado ────────────────────────────────────────────────────
const S = {
  tab: 'pedidos',
  filtro: 'proximos',
  pedidos: [],
  gastos: [],
  aj: { ...db.DEFAULTS },
  anio: new Date().getFullYear(),
  mes: new Date().getMonth(),           // mes seleccionado en Resumen (0-11)
};

const CATEGORIAS = ['Ingredientes', 'Envases', 'Transporte', 'Otros'];
const ESTADOS = { pendiente: 'Pendiente', listo: 'Listo', entregado: 'Entregado', cancelado: 'Cancelado' };
const MESES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

// ── Utilidades ────────────────────────────────────────────────
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const eurFmt = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });
const eur = n => eurFmt.format(Number(n) || 0);
const num = v => Number(String(v ?? '').replace(',', '.')) || 0;
const hoyISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fechaBonita = iso => {
  if (!iso) return 'sin fecha';
  const d = new Date(iso + 'T12:00:00');
  const hoy = hoyISO();
  const man = new Date(); man.setDate(man.getDate() + 1); man.setMinutes(man.getMinutes() - man.getTimezoneOffset());
  if (iso === hoy) return 'Hoy';
  if (iso === man.toISOString().slice(0, 10)) return 'Mañana';
  return d.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
};
const socio = n => n === 1 ? S.aj.socio1 : n === 2 ? S.aj.socio2 : '—';
const yoSoy = () => Number(localStorage.getItem('limonroto_yo')) || 1;
const totalPedido = p => num(p.cantidad) * num(p.precio_unitario);
const fechaClave = p => p.fecha_entrega || p.fecha_pedido;     // mes al que cuenta el pedido

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('ver');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('ver'), 2200);
}

function telWhatsApp(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9) d = '34' + d;          // número español sin prefijo
  return d;
}
function linkWhatsApp(p, texto) {
  const d = telWhatsApp(p.telefono);
  if (!d) return '';
  return `https://wa.me/${d}${texto ? '?text=' + encodeURIComponent(texto) : ''}`;
}

// ── Carga de datos ────────────────────────────────────────────
async function cargar() {
  try {
    const [p, g, a] = await Promise.all([db.list('pedidos'), db.list('gastos'), db.getAjustes()]);
    S.pedidos = p; S.gastos = g; S.aj = a;
  } catch (e) {
    console.error(e); toast('No se pudieron cargar los datos');
  }
  render();
}

// ── Navegación ────────────────────────────────────────────────
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('activo', b.dataset.tab === S.tab));
  $('#fab').hidden = !(S.tab === 'pedidos' || S.tab === 'gastos');
  const v = $('#view');
  if (S.tab === 'pedidos') v.innerHTML = vistaPedidos();
  if (S.tab === 'gastos') v.innerHTML = vistaGastos();
  if (S.tab === 'resumen') v.innerHTML = vistaResumen();
  if (S.tab === 'ajustes') v.innerHTML = vistaAjustes();
}

// ── PEDIDOS ───────────────────────────────────────────────────
function vistaPedidos() {
  const activos = S.pedidos.filter(p => p.estado !== 'cancelado');
  const porEntregar = activos.filter(p => p.estado === 'pendiente' || p.estado === 'listo');
  const sinPagar = activos.filter(p => !p.pagado);
  let lista;
  if (S.filtro === 'proximos') {
    lista = porEntregar.sort((a, b) => (a.fecha_entrega || '9999').localeCompare(b.fecha_entrega || '9999'));
  } else if (S.filtro === 'sinpagar') {
    lista = sinPagar.sort((a, b) => (a.fecha_entrega || '').localeCompare(b.fecha_entrega || ''));
  } else {
    lista = [...S.pedidos].sort((a, b) => (fechaClave(b) || '').localeCompare(fechaClave(a) || ''));
  }
  const piesPend = porEntregar.reduce((s, p) => s + num(p.cantidad), 0);
  const chip = (id, txt) => `<button class="chip ${S.filtro === id ? 'activo' : ''}" data-filtro="${id}">${txt}</button>`;

  return `
    <div class="resumen-corto">
      <div class="card"><div class="num">${piesPend}</div><div class="lbl">pies por entregar</div></div>
      <div class="card"><div class="num ${sinPagar.length ? 'neg' : ''}">${sinPagar.length}</div><div class="lbl">sin pagar</div></div>
    </div>
    <div class="chips">
      ${chip('proximos', 'Próximos')}${chip('sinpagar', 'Sin pagar')}${chip('todos', 'Todos')}
    </div>
    ${lista.length ? lista.map(tarjetaPedido).join('') :
      `<div class="vacio">${S.filtro === 'proximos' ? 'No hay pedidos por entregar 🍋<br>Toca <b>+</b> para anotar uno.' : 'No hay pedidos aquí.'}</div>`}
  `;
}

function tarjetaPedido(p) {
  const msg = S.aj.mensaje_listo.replace('{nombre}', (p.cliente || '').split(' ')[0]);
  const wa = linkWhatsApp(p, p.estado === 'listo' ? msg : '');
  const siguiente = p.estado === 'pendiente' ? ['listo', 'Marcar listo'] : p.estado === 'listo' ? ['entregado', 'Entregado ✓'] : null;
  return `
  <div class="card pedido" data-pedido="${p.id}">
    <div class="fila">
      <div>
        <div class="cliente">${esc(p.cliente)}</div>
        <div class="detalle">${num(p.cantidad)} pie${num(p.cantidad) === 1 ? '' : 's'} · ${p.entrega === 'domicilio' ? '🚗 Domicilio' : '🏠 Retiro'} · ${fechaBonita(p.fecha_entrega)}</div>
        ${p.entrega === 'domicilio' && p.direccion ? `<div class="detalle">📍 ${esc(p.direccion)}</div>` : ''}
      </div>
      <div class="total">${eur(totalPedido(p))}</div>
    </div>
    <div class="etiquetas">
      <span class="tag ${p.estado}">${ESTADOS[p.estado] || p.estado}</span>
      ${p.pagado ? `<span class="tag ok">Pagado · ${esc(socio(p.recibio))}</span>` : `<span class="tag no">Sin pagar</span>`}
    </div>
    ${p.notas ? `<div class="notas">📝 ${esc(p.notas)}</div>` : ''}
    ${(siguiente || wa) ? `<div class="acciones">
      ${siguiente ? `<button class="btn sec" data-avanzar="${p.id}" data-estado="${siguiente[0]}">${siguiente[1]}</button>` : ''}
      ${wa ? `<a class="btn wa" href="${wa}" target="_blank" rel="noopener" data-stop>WhatsApp${p.estado === 'listo' ? ' · avisar' : ''}</a>` : ''}
    </div>` : ''}
  </div>`;
}

function formPedido(p) {
  const nuevo = !p;
  p = p || {
    cantidad: 1, entrega: 'retiro', precio_unitario: S.aj.precio_retiro, pagado: true, recibio: yoSoy(),
    fecha_pedido: hoyISO(), fecha_entrega: '', estado: 'pendiente',
  };
  const clientes = [...new Set(S.pedidos.map(x => x.cliente).filter(Boolean))].sort();
  const seg = (name, val, opts) => `<div class="seg">${opts.map(([v, t]) =>
    `<label><input type="radio" name="${name}" value="${v}" ${String(val) === String(v) ? 'checked' : ''}>${t}</label>`).join('')}</div>`;

  abrirHoja(`
    <h2>${nuevo ? 'Nuevo pedido' : 'Editar pedido'}</h2>
    <input type="hidden" name="id" value="${esc(p.id || '')}">
    <div class="campo"><label>Cliente</label>
      <input name="cliente" list="lista-clientes" required autocomplete="off" value="${esc(p.cliente || '')}" placeholder="Nombre">
      <datalist id="lista-clientes">${clientes.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    </div>
    <div class="campo"><label>Teléfono (WhatsApp)</label>
      <input name="telefono" type="tel" inputmode="tel" value="${esc(p.telefono || '')}" placeholder="600 123 456"></div>
    <div class="campo"><span class="lbl-campo">Cantidad de pies</span>
      <div class="stepper"><button type="button" data-paso="-1">−</button>
        <input name="cantidad" type="number" min="1" inputmode="numeric" value="${num(p.cantidad) || 1}">
        <button type="button" data-paso="1">+</button></div></div>
    <div class="campo"><span class="lbl-campo">Entrega</span>
      ${seg('entrega', p.entrega, [['retiro', `🏠 Retiro · ${eur(S.aj.precio_retiro)}`], ['domicilio', `🚗 Domicilio · ${eur(S.aj.precio_domicilio)}`]])}</div>
    <div class="campo" id="campo-direccion" ${p.entrega === 'domicilio' ? '' : 'hidden'}><label>Dirección</label>
      <input name="direccion" value="${esc(p.direccion || '')}" placeholder="Calle, número, piso"></div>
    <div class="campo"><label>Precio por pie (€)</label>
      <input name="precio_unitario" type="number" step="0.01" min="0" inputmode="decimal" value="${num(p.precio_unitario)}">
      <div class="ayuda">Se rellena solo; cámbialo si haces un descuento.</div></div>
    <div class="total-form"><span>Total</span><b id="total-pedido">${eur(totalPedido(p))}</b></div>
    <div class="dos">
      <div class="campo"><label>Fecha pedido</label><input name="fecha_pedido" type="date" value="${esc(p.fecha_pedido || '')}" required></div>
      <div class="campo"><label>Fecha entrega</label><input name="fecha_entrega" type="date" value="${esc(p.fecha_entrega || '')}"></div>
    </div>
    <div class="campo switch"><span>Pagado (Bizum)</span><input name="pagado" type="checkbox" ${p.pagado ? 'checked' : ''}></div>
    <div class="campo" id="campo-recibio" ${p.pagado ? '' : 'hidden'}><span class="lbl-campo">¿Quién recibió el Bizum?</span>
      ${seg('recibio', p.recibio || yoSoy(), [[1, esc(S.aj.socio1)], [2, esc(S.aj.socio2)]])}</div>
    <div class="campo"><label>Estado</label>
      <select name="estado">${Object.entries(ESTADOS).map(([v, t]) => `<option value="${v}" ${p.estado === v ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
    <div class="campo"><label>Notas</label><textarea name="notas" rows="2" placeholder="Ej: con dedicatoria">${esc(p.notas || '')}</textarea></div>
    <div class="botones-form">
      <button type="button" class="btn sec" data-cerrar>Cancelar</button>
      <button type="submit" class="btn">Guardar</button>
    </div>
    ${nuevo ? '' : `<button type="button" class="btn peligro grande" data-borrar="pedidos">Eliminar pedido</button>`}
  `, async fd => {
    const pagado = fd.get('pagado') === 'on';
    await db.save('pedidos', {
      id: fd.get('id') || undefined,
      cliente: fd.get('cliente').trim(),
      telefono: fd.get('telefono').trim(),
      cantidad: Math.max(1, parseInt(fd.get('cantidad')) || 1),
      entrega: fd.get('entrega'),
      direccion: fd.get('entrega') === 'domicilio' ? fd.get('direccion').trim() : '',
      precio_unitario: num(fd.get('precio_unitario')),
      pagado,
      recibio: pagado ? Number(fd.get('recibio')) : null,
      fecha_pedido: fd.get('fecha_pedido'),
      fecha_entrega: fd.get('fecha_entrega'),
      estado: fd.get('estado'),
      notas: fd.get('notas').trim(),
    });
  });

  // comportamiento del formulario
  const f = $('#sheetForm');
  const actualizarTotal = () => { $('#total-pedido').textContent = eur(num(f.cantidad.value) * num(f.precio_unitario.value)); };
  f.addEventListener('input', e => {
    if (e.target.name === 'entrega') {
      f.precio_unitario.value = e.target.value === 'domicilio' ? S.aj.precio_domicilio : S.aj.precio_retiro;
      $('#campo-direccion').hidden = e.target.value !== 'domicilio';
    }
    if (e.target.name === 'pagado') $('#campo-recibio').hidden = !e.target.checked;
    if (e.target.name === 'cliente') {           // autocompletar datos de un cliente que ya compró
      const prev = [...S.pedidos].filter(x => x.cliente === e.target.value).sort((a, b) => (b.fecha_pedido || '').localeCompare(a.fecha_pedido || ''))[0];
      if (prev) {
        if (!f.telefono.value) f.telefono.value = prev.telefono || '';
        if (!f.direccion.value) f.direccion.value = prev.direccion || '';
      }
    }
    actualizarTotal();
  });
  f.querySelectorAll('[data-paso]').forEach(b => b.onclick = () => {
    f.cantidad.value = Math.max(1, (parseInt(f.cantidad.value) || 1) + Number(b.dataset.paso)); actualizarTotal();
  });
}

// ── GASTOS ────────────────────────────────────────────────────
function vistaGastos() {
  if (!S.gastos.length) return `<h2>Gastos</h2><div class="vacio">Aún no hay gastos.<br>Toca <b>+</b> para anotar una compra de ingredientes.</div>`;
  const grupos = {};
  [...S.gastos].sort((a, b) => b.fecha.localeCompare(a.fecha)).forEach(g => {
    const k = g.fecha.slice(0, 7); (grupos[k] = grupos[k] || []).push(g);
  });
  return `<h2>Gastos</h2>` + Object.entries(grupos).map(([k, gs]) => {
    const [a, m] = k.split('-');
    return `<h3>${MESES[Number(m) - 1]} ${a} · ${eur(gs.reduce((s, g) => s + num(g.monto), 0))}</h3>` +
      gs.map(g => `
        <div class="card pedido" data-gasto="${g.id}">
          <div class="fila">
            <div><div class="cliente">${esc(g.descripcion || g.categoria)}</div>
              <div class="detalle">${fechaBonita(g.fecha)} · ${esc(g.categoria)} · pagó ${esc(socio(g.pago))}</div></div>
            <div class="total">${eur(g.monto)}</div>
          </div>
        </div>`).join('');
  }).join('');
}

function formGasto(g) {
  const nuevo = !g;
  g = g || { fecha: hoyISO(), categoria: 'Ingredientes', pago: yoSoy() };
  abrirHoja(`
    <h2>${nuevo ? 'Nuevo gasto' : 'Editar gasto'}</h2>
    <input type="hidden" name="id" value="${esc(g.id || '')}">
    <div class="dos">
      <div class="campo"><label>Monto (€)</label><input name="monto" type="number" step="0.01" min="0" inputmode="decimal" required value="${g.monto ?? ''}" placeholder="0,00"></div>
      <div class="campo"><label>Fecha</label><input name="fecha" type="date" required value="${esc(g.fecha)}"></div>
    </div>
    <div class="campo"><label>Descripción</label><input name="descripcion" value="${esc(g.descripcion || '')}" placeholder="Ej: limones, huevos, mantequilla"></div>
    <div class="campo"><label>Categoría</label><select name="categoria">${CATEGORIAS.map(c => `<option ${g.categoria === c ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
    <div class="campo"><span class="lbl-campo">¿Quién pagó?</span>
      <div class="seg">${[[1, S.aj.socio1], [2, S.aj.socio2]].map(([v, t]) =>
        `<label><input type="radio" name="pago" value="${v}" ${Number(g.pago) === v ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div></div>
    <div class="botones-form">
      <button type="button" class="btn sec" data-cerrar>Cancelar</button>
      <button type="submit" class="btn">Guardar</button>
    </div>
    ${nuevo ? '' : `<button type="button" class="btn peligro grande" data-borrar="gastos">Eliminar gasto</button>`}
  `, async fd => {
    await db.save('gastos', {
      id: fd.get('id') || undefined,
      monto: num(fd.get('monto')),
      fecha: fd.get('fecha'),
      descripcion: fd.get('descripcion').trim(),
      categoria: fd.get('categoria'),
      pago: Number(fd.get('pago')) || null,
    });
  });
}

// ── RESUMEN ───────────────────────────────────────────────────
function calcularMes(anio, mes) {
  const k = `${anio}-${String(mes + 1).padStart(2, '0')}`;
  const peds = S.pedidos.filter(p => p.estado !== 'cancelado' && (fechaClave(p) || '').startsWith(k));
  const gas = S.gastos.filter(g => (g.fecha || '').startsWith(k));
  const pagados = peds.filter(p => p.pagado);
  const r = {
    pies: peds.reduce((s, p) => s + num(p.cantidad), 0),
    ingresos: pagados.reduce((s, p) => s + totalPedido(p), 0),
    porCobrar: peds.filter(p => !p.pagado).reduce((s, p) => s + totalPedido(p), 0),
    gastos: gas.reduce((s, g) => s + num(g.monto), 0),
    recibio: { 1: 0, 2: 0, 0: 0 },
    pago: { 1: 0, 2: 0, 0: 0 },
  };
  pagados.forEach(p => r.recibio[p.recibio === 1 || p.recibio === 2 ? p.recibio : 0] += totalPedido(p));
  gas.forEach(g => r.pago[g.pago === 1 || g.pago === 2 ? g.pago : 0] += num(g.monto));
  r.ganancia = r.ingresos - r.gastos;
  r.estimado = r.pies * num(S.aj.costo_estimado);
  return r;
}

function textoBalance(r) {
  const pct1 = num(S.aj.pct_socio1) / 100;
  // lo que tiene cada uno en la mano vs. lo que le corresponde
  const tiene1 = r.recibio[1] - r.pago[1];
  const diff = tiene1 - r.ganancia * pct1;
  if (Math.abs(diff) < 0.01) return 'Están a mano ✓';
  return diff > 0
    ? `${esc(S.aj.socio1)} le pasa <u>${eur(diff)}</u> a ${esc(S.aj.socio2)}`
    : `${esc(S.aj.socio2)} le pasa <u>${eur(-diff)}</u> a ${esc(S.aj.socio1)}`;
}

function barras({ datos, series, alto = 190, fmt = v => v }) {
  const W = 340, H = alto, izq = 38, der = 4, arr = 8, abj = 20;
  const pw = W - izq - der, ph = H - arr - abj;
  const vals = datos.flatMap(d => series.map(s => d[s.key]));
  let max = Math.max(0, ...vals), min = Math.min(0, ...vals);
  if (max === min) max = 1;
  const paso = pasoBonito((max - min) / 4);
  max = Math.ceil(max / paso) * paso; min = Math.floor(min / paso) * paso;
  const y = v => arr + ph - ((v - min) / (max - min)) * ph;
  const gw = pw / datos.length, n = series.length;
  const bw = Math.max(2, Math.min(14, (gw - 6) / n - 2));
  let svg = '';
  for (let t = min; t <= max + 1e-9; t += paso) {
    svg += `<line class="${Math.abs(t) < 1e-9 ? 'cero' : 'grid'}" x1="${izq}" x2="${W - der}" y1="${y(t)}" y2="${y(t)}"/>`;
    svg += `<text class="eje" x="${izq - 4}" y="${y(t) + 3}" text-anchor="end">${fmt(t)}</text>`;
  }
  datos.forEach((d, i) => {
    const x0 = izq + i * gw;
    svg += `<rect class="hit ${i === S.mes ? 'sel' : ''}" data-mes="${i}" x="${x0 + 1}" y="${arr}" width="${gw - 2}" height="${ph + abj}" rx="6">
      <title>${MESES[i]}: ${series.map(s => `${s.nombre} ${s.fmtTip(d[s.key])}`).join(' · ')}</title></rect>`;
    const grupoW = n * bw + (n - 1) * 2;
    series.forEach((s, j) => {
      const v = d[s.key]; if (!v) return;
      const bx = x0 + (gw - grupoW) / 2 + j * (bw + 2);
      const y1 = y(Math.max(0, v)), y2 = y(Math.min(0, v));
      svg += `<rect x="${bx}" y="${y1}" width="${bw}" height="${Math.max(1, y2 - y1)}" rx="1.5" fill="${s.color}" pointer-events="none"/>`;
    });
    svg += `<text class="eje" x="${x0 + gw / 2}" y="${H - 5}" text-anchor="middle" pointer-events="none"
      ${i === S.mes ? 'font-weight="800" fill="#111"' : ''}>${MESES[i][0]}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img">${svg}</svg>`;
}
function pasoBonito(x) {
  const e = Math.pow(10, Math.floor(Math.log10(x || 1))), f = x / e;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * e;
}
const corto = v => Math.abs(v) >= 1000 ? (v / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + 'k' : Math.round(v).toLocaleString('es-ES');

function vistaResumen() {
  const meses = MESES.map((_, i) => calcularMes(S.anio, i));
  const r = meses[S.mes];
  const tot = meses.reduce((a, m) => ({ pies: a.pies + m.pies, ingresos: a.ingresos + m.ingresos, gastos: a.gastos + m.gastos, ganancia: a.ganancia + m.ganancia }),
    { pies: 0, ingresos: 0, gastos: 0, ganancia: 0 });
  const pct1 = num(S.aj.pct_socio1), pct2 = 100 - pct1;
  const sinQuien = r.recibio[0] + r.pago[0];
  const C = getComputedStyle(document.documentElement);
  const col = n => C.getPropertyValue(n).trim();
  const serieEur = [
    { key: 'ingresos', nombre: 'Ingresos', color: col('--serie-ingresos'), fmtTip: eur },
    { key: 'gastos', nombre: 'Gastos', color: col('--serie-gastos'), fmtTip: eur },
    { key: 'ganancia', nombre: 'Ganancia', color: col('--serie-ganancia'), fmtTip: eur },
  ];

  return `
    <div class="anio"><button data-anio="-1" aria-label="Año anterior">‹</button><b>${S.anio}</b><button data-anio="1" aria-label="Año siguiente">›</button></div>

    <div class="card grafico">
      <h3 style="margin-top:4px">Dinero por mes</h3>
      <div class="leyenda">${serieEur.map(s => `<span><i style="background:${s.color}"></i>${s.nombre}</span>`).join('')}</div>
      ${barras({ datos: meses, series: serieEur, fmt: corto })}
      <h3>Pies por mes</h3>
      ${barras({ datos: meses, series: [{ key: 'pies', nombre: 'Pies', color: '#111111', fmtTip: v => v }], alto: 120, fmt: v => Math.round(v) })}
      <div class="ayuda" style="text-align:center">Toca un mes para ver el detalle</div>
    </div>

    <h3>${MESES[S.mes]} ${S.anio}</h3>
    <div class="kpis">
      <div class="card"><div class="lbl">Pies</div><div class="num">${r.pies}</div></div>
      <div class="card"><div class="lbl">Cobrado</div><div class="num">${eur(r.ingresos)}</div></div>
      <div class="card"><div class="lbl">Gastos</div><div class="num">${eur(r.gastos)}</div>
        <div class="ayuda">Estimado: ${eur(r.estimado)} (${eur(S.aj.costo_estimado)}/pie)</div></div>
      <div class="card"><div class="lbl">Ganancia</div><div class="num ${r.ganancia < 0 ? 'neg' : ''}">${eur(r.ganancia)}</div></div>
    </div>
    ${r.porCobrar ? `<div class="card" style="margin-top:10px">⚠️ Quedan <b>${eur(r.porCobrar)}</b> por cobrar este mes.</div>` : ''}

    <div class="card balance" style="margin-top:10px">
      <div class="lbl">REPARTO ${pct1}/${pct2}</div>
      <div class="dos" style="margin-top:6px">
        <div><div class="lbl">${esc(S.aj.socio1)}</div><div class="num">${eur(r.ganancia * pct1 / 100)}</div></div>
        <div><div class="lbl">${esc(S.aj.socio2)}</div><div class="num">${eur(r.ganancia * pct2 / 100)}</div></div>
      </div>
      <div class="lineas">
        ${esc(S.aj.socio1)}: recibió ${eur(r.recibio[1])} · pagó ${eur(r.pago[1])}<br>
        ${esc(S.aj.socio2)}: recibió ${eur(r.recibio[2])} · pagó ${eur(r.pago[2])}
      </div>
      <div class="resultado">${textoBalance(r)}</div>
      ${sinQuien ? `<div class="ayuda" style="color:#d9c77a">Hay ${eur(sinQuien)} sin indicar quién recibió o pagó.</div>` : ''}
    </div>

    <h3>Números por mes</h3>
    <div class="card" style="padding:8px 10px">
      <table class="tabla">
        <thead><tr><th>Mes</th><th>Pies</th><th>Cobrado</th><th>Gastos</th><th>Ganancia</th></tr></thead>
        <tbody>${meses.map((m, i) => `
          <tr data-mes="${i}" class="${i === S.mes ? 'sel' : ''}">
            <td>${MESES[i].slice(0, 3)}</td><td>${m.pies}</td><td>${eur(m.ingresos)}</td><td>${eur(m.gastos)}</td>
            <td class="${m.ganancia < 0 ? 'neg' : ''}">${eur(m.ganancia)}</td></tr>`).join('')}
        </tbody>
        <tfoot><tr><td>Total</td><td>${tot.pies}</td><td>${eur(tot.ingresos)}</td><td>${eur(tot.gastos)}</td>
          <td class="${tot.ganancia < 0 ? 'neg' : ''}">${eur(tot.ganancia)}</td></tr></tfoot>
      </table>
    </div>
    <div class="ayuda" style="margin:8px 4px">Cada pedido cuenta en el mes de su fecha de entrega. Los cancelados no cuentan.</div>
  `;
}

// ── AJUSTES ───────────────────────────────────────────────────
function vistaAjustes() {
  const a = S.aj;
  return `
    <h2>Ajustes</h2>
    <form id="formAjustes" class="card">
      <h3 style="margin-top:0">Socios</h3>
      <div class="dos">
        <div class="campo"><label>Nombre socio 1</label><input name="socio1" value="${esc(a.socio1)}"></div>
        <div class="campo"><label>Nombre socio 2</label><input name="socio2" value="${esc(a.socio2)}"></div>
      </div>
      <div class="campo"><label>% de ganancia para socio 1</label>
        <input name="pct_socio1" type="number" min="0" max="100" value="${num(a.pct_socio1)}">
        <div class="ayuda">El socio 2 recibe el resto.</div></div>
      <h3>Precios</h3>
      <div class="dos">
        <div class="campo"><label>Retiro (€)</label><input name="precio_retiro" type="number" step="0.01" inputmode="decimal" value="${num(a.precio_retiro)}"></div>
        <div class="campo"><label>Domicilio (€)</label><input name="precio_domicilio" type="number" step="0.01" inputmode="decimal" value="${num(a.precio_domicilio)}"></div>
      </div>
      <div class="campo"><label>Costo estimado por pie (€)</label><input name="costo_estimado" type="number" step="0.01" inputmode="decimal" value="${num(a.costo_estimado)}">
        <div class="ayuda">Solo como referencia en el resumen; la ganancia usa los gastos reales.</div></div>
      <h3>WhatsApp</h3>
      <div class="campo"><label>Mensaje "pedido listo"</label><textarea name="mensaje_listo" rows="2">${esc(a.mensaje_listo)}</textarea>
        <div class="ayuda">{nombre} se cambia por el nombre del cliente.</div></div>
      <button class="btn grande" type="submit">Guardar ajustes</button>
      <div class="ayuda">Los cambios de precio solo afectan a los pedidos nuevos.</div>
    </form>

    <div class="card">
      <h3 style="margin-top:0">En este teléfono soy…</h3>
      <div class="seg">${[[1, a.socio1], [2, a.socio2]].map(([v, t]) =>
        `<label><input type="radio" name="yo" value="${v}" ${yoSoy() === v ? 'checked' : ''}>${esc(t)}</label>`).join('')}</div>
      <div class="ayuda">Se usa para rellenar "quién recibió / quién pagó" automáticamente.</div>
    </div>

    <div class="card">
      <h3 style="margin-top:0">Copia de seguridad</h3>
      <div class="acciones">
        <button class="btn sec" data-exportar="pedidos">Descargar pedidos (Excel)</button>
        <button class="btn sec" data-exportar="gastos">Descargar gastos (Excel)</button>
      </div>
    </div>
    ${db.demo ? '' : `<button class="btn peligro grande" id="salir">Cerrar sesión</button>`}
  `;
}

function exportarCSV(tabla) {
  const filas = tabla === 'pedidos'
    ? [['Cliente','Teléfono','Cantidad','Entrega','Dirección','Precio','Total','Pagado','Recibió','Fecha pedido','Fecha entrega','Estado','Notas'],
       ...S.pedidos.map(p => [p.cliente, p.telefono, p.cantidad, p.entrega, p.direccion, p.precio_unitario, totalPedido(p),
         p.pagado ? 'Sí' : 'No', p.pagado ? socio(p.recibio) : '', p.fecha_pedido, p.fecha_entrega, ESTADOS[p.estado], p.notas])]
    : [['Fecha','Monto','Descripción','Categoría','Pagó'],
       ...S.gastos.map(g => [g.fecha, g.monto, g.descripcion, g.categoria, socio(g.pago)])];
  const csv = '\ufeff' + filas.map(f => f.map(v => `"${String(v ?? '').replace(/"/g, '""').replace(/\./g, m => typeof v === 'number' ? ',' : m)}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `limonroto-${tabla}-${hoyISO()}.csv`; a.click();
}

// ── Hoja (formulario emergente) ───────────────────────────────
let alGuardar = null;
function abrirHoja(html, onSave) {
  const f = $('#sheetForm');
  f.innerHTML = html; alGuardar = onSave;
  const d = $('#sheet'); d.showModal(); d.scrollTop = 0;
}
$('#sheetForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, btn = f.querySelector('[type=submit]');
  btn.disabled = true;
  try { await alGuardar(new FormData(f)); $('#sheet').close(); toast('Guardado ✓'); await cargar(); }
  catch (err) { console.error(err); toast('Error al guardar'); }
  finally { btn.disabled = false; }
});
$('#sheetForm').addEventListener('click', async e => {
  if (e.target.closest('[data-cerrar]')) $('#sheet').close();
  const b = e.target.closest('[data-borrar]');
  if (b && confirm('¿Seguro que quieres eliminarlo?')) {
    try { await db.remove(b.dataset.borrar, $('#sheetForm').elements.id.value); $('#sheet').close(); toast('Eliminado'); await cargar(); }
    catch (err) { console.error(err); toast('Error al eliminar'); }
  }
});
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') e.target.close(); });   // tocar fuera cierra

// ── Eventos generales ─────────────────────────────────────────
$('#tabs').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  S.tab = b.dataset.tab; render(); window.scrollTo(0, 0);
});
$('#fab').addEventListener('click', () => S.tab === 'gastos' ? formGasto() : formPedido());

$('#view').addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-stop]')) return;
  const av = t.closest('[data-avanzar]');
  if (av) {
    const p = S.pedidos.find(x => x.id === av.dataset.avanzar);
    try { await db.save('pedidos', { ...p, estado: av.dataset.estado }); toast(ESTADOS[av.dataset.estado] + ' ✓'); await cargar(); }
    catch (err) { console.error(err); toast('Error al guardar'); }
    return;
  }
  const fl = t.closest('[data-filtro]'); if (fl) { S.filtro = fl.dataset.filtro; render(); return; }
  const pe = t.closest('[data-pedido]'); if (pe) { formPedido(S.pedidos.find(x => x.id === pe.dataset.pedido)); return; }
  const ga = t.closest('[data-gasto]'); if (ga) { formGasto(S.gastos.find(x => x.id === ga.dataset.gasto)); return; }
  const an = t.closest('[data-anio]'); if (an) { S.anio += Number(an.dataset.anio); render(); return; }
  const me = t.closest('[data-mes]'); if (me) { S.mes = Number(me.dataset.mes); render(); return; }
  const ex = t.closest('[data-exportar]'); if (ex) { exportarCSV(ex.dataset.exportar); return; }
  if (t.closest('#salir')) { await db.logout(); location.reload(); }
});
$('#view').addEventListener('change', e => {
  if (e.target.name === 'yo') { localStorage.setItem('limonroto_yo', e.target.value); toast('Listo ✓'); }
});
$('#view').addEventListener('submit', async e => {
  if (e.target.id === 'formAjustes') {
    e.preventDefault();
    const fd = new FormData(e.target);
    const datos = { ...S.aj };
    for (const [k, v] of fd) datos[k] = ['socio1', 'socio2', 'mensaje_listo'].includes(k) ? v.trim() : num(v);
    datos.pct_socio1 = Math.min(100, Math.max(0, datos.pct_socio1));
    try { await db.saveAjustes(datos); toast('Ajustes guardados ✓'); await cargar(); }
    catch (err) { console.error(err); toast('Error al guardar'); }
  }
  if (e.target.id === 'formLogin') {
    e.preventDefault();
    const fd = new FormData(e.target);
    try { await db.login(fd.get('email').trim(), fd.get('password')); iniciarApp(); }
    catch (err) { toast(err.message); }
  }
});

// al volver a la app, recarga para ver lo que anotó el otro
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !$('#tabs').hidden && !$('#sheet').open) cargar();
});

// ── Inicio ────────────────────────────────────────────────────
function pantallaLogin() {
  $('#view').innerHTML = `
    <form id="formLogin" class="login"><div class="card">
      <h2 style="margin-top:0">Entrar</h2>
      <div class="campo"><label>Email</label><input name="email" type="email" autocomplete="username" required></div>
      <div class="campo"><label>Contraseña</label><input name="password" type="password" autocomplete="current-password" required></div>
      <button class="btn grande" type="submit">Entrar</button>
    </div></form>`;
}

function iniciarApp() {
  $('#tabs').hidden = false;
  if (db.demo) $('#banner').innerHTML = `<div class="aviso">Modo prueba · los datos se guardan solo en este dispositivo</div>`;
  cargar();
}

(async () => {
  try {
    await db.init();
    (await db.session()) ? iniciarApp() : pantallaLogin();
  } catch (e) {
    console.error(e);
    $('#view').innerHTML = `<div class="vacio">No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.</div>`;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();
