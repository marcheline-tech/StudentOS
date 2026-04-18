import { LegalPage } from "@/components/legal/LegalPage";

const Terms = () => (
  <LegalPage
    title="Terms and Conditions"
    updated="April 18, 2026"
    description="StudentOS Terms of Service: account responsibilities, acceptable use, subscriptions, and limitation of liability."
  >
    <p>
      Welcome to StudentOS. By creating an account or using the service, you
      agree to these Terms. Please read them carefully — if you don't agree, you
      shouldn't use the app.
    </p>

    <h2>1. Your account</h2>
    <p>
      You're responsible for everything that happens on your account, including
      keeping your login credentials secure. You must be at least 13 years old
      (or the minimum age in your country) to use StudentOS. If we discover the
      account was created with false information, we may suspend it.
    </p>

    <h2>2. Educational use only</h2>
    <p>
      StudentOS is built to help students study. AI-generated summaries,
      quizzes, flashcards and answers are study aids, not professional advice.
      Always double-check important information against your course materials.
      Don't rely on StudentOS for medical, legal, financial, or other
      high-stakes decisions.
    </p>

    <h2>3. Acceptable use</h2>
    <p>You agree not to:</p>
    <ul>
      <li>Use the service for spam, harassment, or illegal activity</li>
      <li>Upload content you don't have the right to use</li>
      <li>Try to break, scrape, reverse-engineer, or overload the service</li>
      <li>
        Use StudentOS to cheat in ways that violate your school or institution's
        academic integrity policies
      </li>
      <li>Resell, sublicense, or share your account with others</li>
    </ul>

    <h2>4. Suspension and termination</h2>
    <p>
      We may suspend or terminate accounts that break these rules, abuse the
      service, or pose a risk to other users. Where reasonable, we'll let you
      know why. You can close your account at any time from your profile.
    </p>

    <h2>5. Subscriptions and billing</h2>
    <p>
      Premium plans are billed monthly or yearly through our payment processor.
      Subscriptions automatically renew at the end of each billing period unless
      you cancel before the renewal date. You can cancel anytime from the
      billing portal. Refunds are governed by our{" "}
      <a href="/refund-policy">Refund Policy</a>.
    </p>

    <h2>6. Your content</h2>
    <p>
      You keep ownership of the notes, files, and other content you upload. You
      grant us a limited license to store and process that content solely so we
      can provide the service to you (e.g. generating summaries or quizzes).
    </p>

    <h2>7. Limitation of liability</h2>
    <p>
      StudentOS is provided "as is" without warranties of any kind. To the
      maximum extent permitted by law, we're not liable for indirect or
      consequential damages, lost profits, or lost study time arising from your
      use of the service. Our total liability is capped at the amount you paid
      us in the previous 12 months.
    </p>

    <h2>8. Changes to these terms</h2>
    <p>
      We may update these Terms over time. If we make material changes, we'll
      notify you in-app or by email. Continuing to use StudentOS after the
      changes take effect means you accept the updated Terms.
    </p>

    <h2>9. Contact</h2>
    <p>
      Questions about these Terms? Email us at{" "}
      <a href="mailto:studentos.feedback@gmail.com">
        studentos.feedback@gmail.com
      </a>
      .
    </p>
  </LegalPage>
);

export default Terms;
