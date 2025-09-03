const form = document.getElementById('formVinc');
const extrasWrap = document.getElementById('extras');
const btnAdd = document.getElementById('btnAddCampo');
const alerta = document.getElementById('alerta');

document.getElementById('year').textContent = new Date().getFullYear();

btnAdd?.addEventListener('click', () => {
  const id = crypto.randomUUID();
  const div = document.createElement('div');
  div.className = 'grid grid-cols-2 gap-2';
  div.innerHTML = `
    <input aria-label="Etiqueta del campo" class="rounded-2xl border px-3 py-2" placeholder="Etiqueta (ej. Empresa)" data-k="label" />
    <input aria-label="Valor del campo" class="rounded-2xl border px-3 py-2" placeholder="Valor" data-k="value" />
  `;
  extrasWrap.appendChild(div);
});

form?.addEventListener('submit', async (e) => {
  e.preventDefault();
  alerta.innerHTML = '';

  const fd = new FormData(form);
  const payload = Object.fromEntries(fd.entries());

  const adicionales = Array.from(extrasWrap.querySelectorAll('div')).map((div) => {
    const [labelEl, valueEl] = div.querySelectorAll('input');
    return { label: labelEl.value, value: valueEl.value };
  }).filter(it => it.label || it.value);

  payload.adicionales = adicionales;

  try {
    const res = await fetch('/api/generar-y-enviar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok || !data.ok) throw new Error(data.message || 'Error');

    alerta.innerHTML = `<div class="rounded-2xl border p-4 bg-green-50 text-green-800">✅ ${data.message}</div>`;
    form.reset();
    extrasWrap.innerHTML = '';
  } catch (err) {
    alerta.innerHTML = `<div class="rounded-2xl border p-4 bg-red-50 text-red-800">❌ Ocurrió un problema: ${err.message}</div>`;
  }
});
