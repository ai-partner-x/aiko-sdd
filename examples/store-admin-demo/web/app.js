const API_KEY = 'demo-api-key';
const headers = { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' };

let currentStoreId = null;

async function createStore() {
  const name = document.getElementById('store-name').value;
  const address = document.getElementById('store-address').value;
  const res = await fetch('/api/stores', {
    method: 'POST',
    headers,
    body: JSON.stringify({ name, address }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  currentStoreId = data.storeId;
  document.getElementById('store-result').textContent = `已创建 ${data.name} (${data.storeId})`;
  document.getElementById('current-store-id').textContent = currentStoreId;
  document.getElementById('add-product').hidden = false;
  document.getElementById('product-list').hidden = false;
  await refreshProducts();
}

async function addProduct() {
  const name = document.getElementById('product-name').value;
  const price = Number(document.getElementById('product-price').value);
  const stock = Number(document.getElementById('product-stock').value);
  const res = await fetch(`/api/stores/${currentStoreId}/products`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name, price, stock }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(JSON.stringify(data));
  document.getElementById('product-result').textContent = `已上架 ${data.name}`;
  await refreshProducts();
}

async function refreshProducts() {
  const res = await fetch(`/api/stores/${currentStoreId}/products`, { headers });
  const data = await res.json();
  const ul = document.getElementById('products-ul');
  ul.innerHTML = '';
  for (const item of data.items) {
    const li = document.createElement('li');
    li.textContent = `${item.name} — ¥${item.price} × ${item.stock}`;
    li.dataset.testid = 'product-row';
    ul.appendChild(li);
  }
}

document.getElementById('btn-create-store').addEventListener('click', () => {
  createStore().catch((e) => {
    document.getElementById('store-result').textContent = e.message;
  });
});

document.getElementById('btn-add-product').addEventListener('click', () => {
  addProduct().catch((e) => {
    document.getElementById('product-result').textContent = e.message;
  });
});
