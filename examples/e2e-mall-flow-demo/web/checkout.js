const API_KEY = "demo-api-key";
const authHeaders = () => ({ Authorization: `Bearer ${API_KEY}`, "Content-Type": "application/json" });

const params = new URLSearchParams(window.location.search);
const productId = params.get("productId") || "PROD-001";

let loggedIn = false;
let product = null;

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

async function loadProduct() {
  const resp = await fetch(`/api/products/${productId}`, { headers: authHeaders() });
  if (!resp.ok) {
    setError("商品不存在");
    return;
  }
  product = await resp.json();
  document.getElementById("product-id").value = product.productId;
  document.getElementById("amount").value = String(product.price);
  document.getElementById("product-summary").textContent =
    `已选商品：${product.name}，金额 ¥${product.price}`;
}

document.getElementById("login-btn").addEventListener("click", async () => {
  loggedIn = true;
  document.getElementById("login-status").textContent = "已登录 USER-01";
  document.getElementById("pay-btn").disabled = false;
  await loadProduct();
});

document.getElementById("checkout-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  setError("");
  if (!loggedIn || !product) {
    setError("请先登录并加载商品");
    return;
  }

  const payerId = document.getElementById("payer-id").value.trim();
  const orderResp = await fetch("/api/orders", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ productId: product.productId, payerId }),
  });
  if (!orderResp.ok) {
    setError("创建订单失败");
    return;
  }
  const order = await orderResp.json();

  const payResp = await fetch("/api/payments", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      orderId: order.orderId,
      amount: order.amount,
      payerId,
    }),
  });
  if (!payResp.ok) {
    setError("创建支付单失败");
    return;
  }

  const payment = await payResp.json();
  const next = new URLSearchParams({
    paymentId: payment.paymentId,
    orderId: order.orderId,
    amount: String(order.amount),
  });
  window.location.href = `/payment/pending?${next.toString()}`;
});

loadProduct();
