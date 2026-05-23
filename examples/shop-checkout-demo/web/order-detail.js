const API_KEY = "demo-api-key";
const orderId = window.location.pathname.split("/").pop();

async function loadOrder() {
  const resp = await fetch(`/api/orders/${orderId}`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  if (!resp.ok) {
    document.getElementById("status").textContent = "加载失败";
    return;
  }
  const order = await resp.json();
  document.getElementById("order-id").textContent = order.orderId;
  document.getElementById("status").textContent = order.status === "paid" ? "已支付" : order.status;
  document.getElementById("payment-id").textContent = order.paymentId || "-";
}

loadOrder();
