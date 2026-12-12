import { api } from "@/client/api";

interface Order { orderId: string; keyId: string; amount: number; currency: string; label: string }
interface Paid { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
interface RazorpayWindow { Razorpay?: new (options: Record<string, unknown>) => { open: () => void } }

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadScript(): Promise<void> {
  if ((window as RazorpayWindow).Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("The payment window could not be opened. Check your connection."));
    document.head.append(script);
  });
}

/** Opens Razorpay's own window. Card details never touch this site. */
export async function pay(sku: string, person: { name: string; email: string }): Promise<"paid" | "pending" | "closed"> {
  const order = await api<Order>("/billing/checkout", { json: { sku } });
  await loadScript();
  const paid = await new Promise<Paid | null>((resolve) => {
    const Razorpay = (window as RazorpayWindow).Razorpay!;
    new Razorpay({ key: order.keyId, order_id: order.orderId, amount: order.amount, currency: order.currency, name: "ToffeePix", description: order.label, prefill: person, theme: { color: "#2563EB" }, handler: resolve, modal: { ondismiss: () => resolve(null) } }).open();
  });
  if (!paid) return "closed";
  return (await api<{ status: "paid" | "pending" }>("/billing/confirm", { json: { orderId: paid.razorpay_order_id, paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature } })).status;
}
