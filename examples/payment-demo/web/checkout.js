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
  document.getElementById("pay-btn").disabled = false;
});

document.getElementById("checkout-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  setError("");
  if (!loggedIn) {
    setError("请先登录");
    return;
  }

  const orderId = document.getElementById("order-id").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const payerId = document.getElementById("payer-id").value.trim();

  const orderResp = await fetch("/api/orders", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ orderId, amount, payerId }),
  });
  if (!orderResp.ok) {
    setError("创建订单失败");
    return;
  }

  const payResp = await fetch("/api/payments", {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ orderId, amount, payerId }),
  });
  if (!payResp.ok) {
    setError("创建支付单失败");
    return;
  }

  const payment = await payResp.json();
  const params = new URLSearchParams({
    paymentId: payment.paymentId,
    orderId,
    amount: String(amount),
  });
  window.location.href = `/payment/pending?${params.toString()}`;
});
