/**
 * Opens Razorpay Checkout for an order created by the backend.
 * Resolves with the payment details to send back for verification; rejects with
 * { dismissed: true } when the user closes the window, or { message } when the payment fails.
 */
export interface RazorpayResult {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayOrder {
  order_id: string;
  amount: number;      // paise
  currency: string;
  key_id: string;
}

declare global {
  interface Window { Razorpay?: any; }
}

const SCRIPT_URL = 'https://checkout.razorpay.com/v1/checkout.js';
let scriptPromise: Promise<void> | null = null;

export function loadRazorpay(): Promise<void> {
  if (typeof window !== 'undefined' && window.Razorpay) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      script.remove();
      reject({ message: 'Could not load the payment window. Check your internet connection and try again.' });
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

export async function openRazorpayCheckout(
  order: RazorpayOrder,
  opts: { description: string; prefill?: { name?: string; email?: string; contact?: string } }
): Promise<RazorpayResult> {
  await loadRazorpay();
  return new Promise<RazorpayResult>((resolve, reject) => {
    let settled = false;
    let lastError = '';
    const rzp = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency || 'INR',
      order_id: order.order_id,
      name: 'Bhagona',
      description: opts.description,
      image: 'logoimage.png',
      prefill: opts.prefill || {},
      theme: { color: '#ea580c' },
      handler: (response: RazorpayResult) => {
        settled = true;
        resolve(response);
      },
      modal: {
        ondismiss: () => {
          if (settled) return;
          settled = true;
          // Closed after a failed attempt: report the failure; otherwise the user just cancelled.
          reject(lastError ? { message: lastError } : { dismissed: true });
        }
      }
    });
    // Razorpay keeps its window open after a failure so the user can retry; remember the reason.
    rzp.on('payment.failed', (resp: any) => {
      lastError = resp?.error?.description || 'Payment failed. No money was taken; please try again.';
    });
    rzp.open();
  });
}
