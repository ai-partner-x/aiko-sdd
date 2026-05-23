const API_KEY = "demo-api-key";
const authHeaders = () => ({ Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" });

let loggedIn = false;

function setError(message) {
  const el = document.getElementById("error");
  if (!message) {
    el.hidden = true;
    el.textContent = "";
    return;
  }
  el.hidden = false;
  el.textContent = message;
}

document.getElementById("login-btn").addEventListener("click", () => {
  loggedIn = true;
  document.getElementById("login-status").textContent = "已登录 USER-01";
  loadProducts();
});

async function loadProducts() {
  if (!loggedIn) return;
  setError("");
  const resp = await fetch("/api/products", { headers: authHeaders() });
  if (!resp.ok) {
    setError("加载商品失败");
    return;
  }
  const data = await resp.json();
  const list = document.getElementById("product-list");
  list.innerHTML = "";
  for (const item of data.items) {
    const li = document.createElement("li");
    li.className = "product-item";
    li.innerHTML = `<strong>${item.name}</strong> — ¥${item.price}
      <button type="button" data-id="${item.productId}">立即购买</button>`;
    li.querySelector("button").addEventListener("click", () => {
      if (!loggedIn) {
        setError("请先登录");
        return;
      }
      window.location.href = `/checkout?productId=${encodeURIComponent(item.productId)}`;
    });
    list.appendChild(li);
  }
}

loadProducts();
