import * as DB from "./db.js";
import { toast } from "./ui.js";

export async function beginSubjectCheckout(button, subjectId, subjectName) {
  if (DB.isPreview()) {
    toast("Connect Supabase before making a payment.", "err");
    return;
  }

  if (!subjectId) {
    toast("Subject not found.", "err");
    return;
  }

  if (typeof window.Razorpay !== "function") {
    toast("Razorpay Checkout could not be loaded. Check your connection.", "err");
    return;
  }

  button.disabled = true;
  button.setAttribute("aria-busy", "true");

  let verificationStarted = false;
  let paymentFailed = false;
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    button.disabled = false;
    button.removeAttribute("aria-busy");
  };

  try {
    const order = await DB.createRazorpayOrder(subjectId);

    if (
      !order ||
      typeof order.key_id !== "string" ||
      typeof order.order_id !== "string" ||
      order.amount !== 5000 ||
      order.currency !== "INR"
    ) {
      throw new Error("The payment order response was invalid.");
    }

    const checkout = new window.Razorpay({
      key: order.key_id,
      amount: order.amount,
      currency: order.currency,
      name: "STARNOTES",
      description: subjectName || "Subject Access",
      order_id: order.order_id,

      handler: async (response) => {
        verificationStarted = true;

        try {
          await DB.verifyRazorpayPayment({
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });

          toast("Payment verified! Subject unlocked.", "ok");
location.hash = location.hash;
window.location.reload();
        } catch (error) {
          toast(error.message || "Payment verification failed.", "err");
        } finally {
          finish();
        }
      },

      modal: {
        ondismiss: () => {
          if (verificationStarted || finished) return;
          finish();
          toast(
            paymentFailed
              ? "Checkout closed. No payment was confirmed."
              : "Payment cancelled.",
            "err"
          );
        },
      },
    });

    checkout.on("payment.failed", (event) => {
      paymentFailed = true;
      toast(
        event?.error?.description || "Payment failed. Please try again.",
        "err"
      );
    });

    checkout.open();
  } catch (error) {
    finish();
    toast(error.message || "Could not start checkout.", "err");
  }
}