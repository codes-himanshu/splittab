let people = [];
let items = [];
let nextPersonId = 1;
let nextItemId = 1;

const personNameInput = document.getElementById('personName');
const addPersonBtn = document.getElementById('addPersonBtn');
const peopleList = document.getElementById('peopleList');

const itemNameInput = document.getElementById('itemName');
const itemPriceInput = document.getElementById('itemPrice');
const sharedByList = document.getElementById('sharedByList');
const addItemBtn = document.getElementById('addItemBtn');
const itemList = document.getElementById('itemList');

const taxPctInput = document.getElementById('taxPct');
const tipPctInput = document.getElementById('tipPct');
const resetBtn = document.getElementById('resetBtn');

const receiptItems = document.getElementById('receiptItems');
const receiptTotals = document.getElementById('receiptTotals');
const receiptPeople = document.getElementById('receiptPeople');
const copyBtn = document.getElementById('copyBtn');

function toPaise(rupees){
  return Math.round(rupees * 100);
}
function fmt(paise){
  return '₹' + (paise / 100).toFixed(2);
}

function addPerson(){
  const name = personNameInput.value.trim();
  if(!name) return;
  people.push({ id: nextPersonId++, name });
  personNameInput.value = '';
  personNameInput.focus();
  renderPeople();
  renderSharedByOptions();
  calculate();
}

function removePerson(id){
  people = people.filter(p => p.id !== id);
  items.forEach(item => {
    item.sharedBy = item.sharedBy.filter(pid => pid !== id);
  });
  items = items.filter(item => item.sharedBy.length > 0);
  renderPeople();
  renderSharedByOptions();
  renderItems();
  calculate();
}

function renderPeople(){
  peopleList.innerHTML = '';
  people.forEach(p => {
    const li = document.createElement('li');
    li.innerHTML = `${p.name} <button aria-label="Remove ${p.name}" data-id="${p.id}">×</button>`;
    li.querySelector('button').addEventListener('click', () => removePerson(p.id));
    peopleList.appendChild(li);
  });
}

function renderSharedByOptions(){
  sharedByList.innerHTML = '';
  if(people.length === 0){
    sharedByList.innerHTML = '<span class="hint">Add people first to assign this item.</span>';
    return;
  }
  people.forEach(p => {
    const label = document.createElement('label');
    label.innerHTML = `<input type="checkbox" value="${p.id}"> ${p.name}`;
    sharedByList.appendChild(label);
  });
}

function addItem(){
  const name = itemNameInput.value.trim();
  const price = parseFloat(itemPriceInput.value);
  const checked = Array.from(sharedByList.querySelectorAll('input[type="checkbox"]:checked'))
                        .map(cb => parseInt(cb.value, 10));

  if(!name){ itemNameInput.focus(); return; }
  if(!price || price <= 0){ itemPriceInput.focus(); return; }
  if(checked.length === 0){ alert('Pick at least one person to share this item.'); return; }

  items.push({ id: nextItemId++, name, price, sharedBy: checked });
  itemNameInput.value = '';
  itemPriceInput.value = '';
  sharedByList.querySelectorAll('input[type="checkbox"]').forEach(cb => cb.checked = false);
  itemNameInput.focus();

  renderItems();
  calculate();
}

function removeItem(id){
  items = items.filter(i => i.id !== id);
  renderItems();
  calculate();
}

function renderItems(){
  itemList.innerHTML = '';
  items.forEach(item => {
    const names = item.sharedBy.map(pid => {
      const p = people.find(p => p.id === pid);
      return p ? p.name : '';
    }).filter(Boolean).join(', ');

    const li = document.createElement('li');
    li.innerHTML = `
      <span>
        ${item.name} — ${fmt(toPaise(item.price))}
        <div class="item-meta">split: ${names || '—'}</div>
      </span>
      <button data-id="${item.id}">remove</button>
    `;
    li.querySelector('button').addEventListener('click', () => removeItem(item.id));
    itemList.appendChild(li);
  });
}

function computeSplit(){
  const subtotalPaise = items.reduce((sum, item) => sum + toPaise(item.price), 0);
  const taxPct = parseFloat(taxPctInput.value) || 0;
  const tipPct = parseFloat(tipPctInput.value) || 0;
  const taxPaise = Math.round(subtotalPaise * taxPct / 100);
  const tipPaise = Math.round(subtotalPaise * tipPct / 100);
  const grandTotalPaise = subtotalPaise + taxPaise + tipPaise;

  const rawShare = {};
  people.forEach(p => rawShare[p.id] = 0);
  items.forEach(item => {
    const itemPaise = toPaise(item.price);
    const perHead = itemPaise / item.sharedBy.length;
    item.sharedBy.forEach(pid => { rawShare[pid] = (rawShare[pid] || 0) + perHead; });
  });

  const rawTotal = {};
  people.forEach(p => {
    const ratio = subtotalPaise > 0 ? (rawShare[p.id] || 0) / subtotalPaise : 0;
    rawTotal[p.id] = (rawShare[p.id] || 0) + taxPaise * ratio + tipPaise * ratio;
  });

  const floored = {};
  let flooredSum = 0;
  people.forEach(p => {
    floored[p.id] = Math.floor(rawTotal[p.id]);
    flooredSum += floored[p.id];
  });
  let leftover = grandTotalPaise - flooredSum;

  const order = [...people].sort((a, b) =>
    (rawTotal[b.id] - floored[b.id]) - (rawTotal[a.id] - floored[a.id])
  );
  const finalPaise = { ...floored };
  for(let i = 0; i < order.length && leftover > 0; i++){
    finalPaise[order[i].id] += 1;
    leftover--;
  }

  return { subtotalPaise, taxPaise, tipPaise, grandTotalPaise, finalPaise, taxPct, tipPct };
}

function calculate(){
  if(items.length === 0){
    receiptItems.innerHTML = '<p class="empty">No items yet. Add people and items on the left — your split appears here.</p>';
  } else {
    receiptItems.innerHTML = items.map(item =>
      `<div class="item-row"><span class="name">${item.name}</span><span>${fmt(toPaise(item.price))}</span></div>`
    ).join('');
  }

  const { subtotalPaise, taxPaise, tipPaise, grandTotalPaise, finalPaise, taxPct, tipPct } = computeSplit();

  receiptTotals.innerHTML = `
    <div class="t-row"><span>Subtotal</span><span>${fmt(subtotalPaise)}</span></div>
    <div class="t-row"><span>Tax (${taxPct}%)</span><span>${fmt(taxPaise)}</span></div>
    <div class="t-row"><span>Tip (${tipPct}%)</span><span>${fmt(tipPaise)}</span></div>
    <div class="t-row grand"><span>Total</span><span>${fmt(grandTotalPaise)}</span></div>
  `;

  receiptPeople.innerHTML = people.map(p =>
    `<div class="p-row"><span class="p-name">${p.name}</span><span>${fmt(finalPaise[p.id] || 0)}</span></div>`
  ).join('');
}

function copySummary(){
  if(items.length === 0){
    alert('Add at least one item before copying a summary.');
    return;
  }
  const { subtotalPaise, taxPaise, tipPaise, grandTotalPaise, finalPaise, taxPct, tipPct } = computeSplit();

  let text = 'SPLITTAB — bill split\n';
  text += '-------------------------\n';
  items.forEach(item => { text += `${item.name}: ${fmt(toPaise(item.price))}\n`; });
  text += '-------------------------\n';
  text += `Subtotal: ${fmt(subtotalPaise)}\nTax: ${fmt(taxPaise)}\nTip: ${fmt(tipPaise)}\nTotal: ${fmt(grandTotalPaise)}\n`;
  text += '-------------------------\n';
  people.forEach(p => {
    text += `${p.name} owes: ${fmt(finalPaise[p.id] || 0)}\n`;
  });

  navigator.clipboard.writeText(text).then(() => {
    const original = copyBtn.textContent;
    copyBtn.textContent = 'Copied!';
    setTimeout(() => { copyBtn.textContent = original; }, 1500);
  }).catch(() => {
    alert('Could not copy automatically. Select and copy the receipt manually.');
  });
}

function resetAll(){
  if(!confirm('Clear everyone and start a new bill?')) return;
  people = [];
  items = [];
  nextPersonId = 1;
  nextItemId = 1;
  taxPctInput.value = 5;
  tipPctInput.value = 0;
  renderPeople();
  renderSharedByOptions();
  renderItems();
  calculate();
}

addPersonBtn.addEventListener('click', addPerson);
personNameInput.addEventListener('keydown', e => { if(e.key === 'Enter') addPerson(); });
addItemBtn.addEventListener('click', addItem);
taxPctInput.addEventListener('input', calculate);
tipPctInput.addEventListener('input', calculate);
resetBtn.addEventListener('click', resetAll);
copyBtn.addEventListener('click', copySummary);

renderPeople();
renderSharedByOptions();
renderItems();
calculate();