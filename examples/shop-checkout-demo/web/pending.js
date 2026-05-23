const params = new URLSearchParams(window.location.search);
const paymentId = params.get("paymentId") || "-";
const amount = params.get("amount") || "-";

document.getElementById("payment-id").textContent = paymentId;
document.getElementById("amount").textContent = amount;
document.getElementById("status").textContent = "处理中/pending";

document.getElementById("simulate-pay").addEventListener("click", async () => {
  const resp = await fetch(`/api/test/simulate-callback/${paymentId}`, { method: "POST" });
  if (!resp.ok) {
    alert("模拟支付失败");
    return;
  }
  const orderId = params.get("orderId") || "";
  const next = new URLSearchParams({ paymentId, orderId });
  window.location.href = `/payment/success?${next.toString()}`;
});
