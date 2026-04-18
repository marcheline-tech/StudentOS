import { LegalPage } from "@/components/legal/LegalPage";

const Refund = () => (
  <LegalPage
    title="Refund Policy"
    updated="April 18, 2026"
    description="StudentOS subscriptions are billed monthly or yearly, can be canceled anytime, and are refundable within 7 days of purchase."
  >
    <p>
      We want you to feel confident trying StudentOS Premium. Here's how
      billing, cancellation and refunds work.
    </p>

    <h2>1. Billing</h2>
    <ul>
      <li>Premium is billed monthly ($4/month) or yearly ($36/year).</li>
      <li>
        Your subscription automatically renews at the end of each billing
        period until you cancel.
      </li>
      <li>
        All payments are processed securely by our payment provider.
      </li>
    </ul>

    <h2>2. Cancellation</h2>
    <p>
      You can cancel your subscription at any time from the{" "}
      <strong>Billing</strong> section of your dashboard. After cancellation,
      Premium remains active until the end of your current billing period — you
      won't be charged again.
    </p>

    <h2>3. Refunds</h2>
    <ul>
      <li>
        <strong>Within 7 days of purchase:</strong> you can request a full
        refund for any reason. Email{" "}
        <a href="mailto:studentos.feedback@gmail.com">
          studentos.feedback@gmail.com
        </a>{" "}
        from the email address on your account and we'll process it.
      </li>
      <li>
        <strong>After 7 days:</strong> we don't issue refunds for the current
        billing period, but you can cancel anytime to avoid future charges.
      </li>
      <li>
        <strong>Renewals:</strong> automatic renewal charges are non-refundable
        once they're processed. Cancel before your renewal date to avoid them.
      </li>
    </ul>

    <h2>4. Exceptions</h2>
    <p>
      If you experience a technical issue that prevents you from using
      Premium, contact us — we'll work with you to fix the issue or refund the
      affected period, even outside the 7-day window.
    </p>

    <h2>5. How to request a refund</h2>
    <p>
      Email{" "}
      <a href="mailto:studentos.feedback@gmail.com">
        studentos.feedback@gmail.com
      </a>{" "}
      from your account email with the subject "Refund request" and a brief
      reason. Refunds are credited back to the original payment method and
      typically appear within 5–10 business days.
    </p>
  </LegalPage>
);

export default Refund;
