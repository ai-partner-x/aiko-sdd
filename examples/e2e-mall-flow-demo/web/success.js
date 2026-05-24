const params = new URLSearchParams(window.location.search);
const paymentId = params.get("paymentId") || "-";
const orderId = params.get("orderId") || "-";

document.getElementById("payment-id").textContent = paymentId;
document.getElementById("order-id").textContent = orderId;
document.getElementById("order-link").href = `/order/${orderId}`;
