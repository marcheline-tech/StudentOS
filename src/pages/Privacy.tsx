import { LegalPage } from "@/components/legal/LegalPage";

const Privacy = () => (
  <LegalPage
    title="Privacy Policy"
    updated="April 18, 2026"
    description="How StudentOS collects, uses and protects your data. We don't sell your data and you can request deletion at any time."
  >
    <p>
      Your privacy matters. This policy explains what data StudentOS collects,
      how we use it, and the choices you have.
    </p>

    <h2>1. Information we collect</h2>
    <ul>
      <li>
        <strong>Account info:</strong> your email address, display name and (if
        you sign in with Google) your avatar.
      </li>
      <li>
        <strong>Study content:</strong> notes, files (PDFs, images, audio),
        chat messages and quiz attempts you create in the app.
      </li>
      <li>
        <strong>Usage data:</strong> basic information about how you use
        StudentOS — pages visited, features used, error logs — to keep the app
        running and improve it.
      </li>
      <li>
        <strong>Billing info:</strong> if you subscribe to Premium, our payment
        processor handles your card details. We only receive subscription
        status and a customer reference — never your full card number.
      </li>
    </ul>

    <h2>2. How we use your data</h2>
    <ul>
      <li>To provide AI features such as summaries, quizzes and chat</li>
      <li>To save your study progress, streaks and XP</li>
      <li>To improve the app, fix bugs and add new features</li>
      <li>To send important account or billing notifications</li>
      <li>To prevent abuse and keep the service secure</li>
    </ul>

    <h2>3. AI processing</h2>
    <p>
      To generate summaries, quizzes and answers, the relevant content you
      provide is sent to trusted AI model providers (e.g. Google, OpenAI)
      strictly to produce a response. We do not use your content to train
      third-party models.
    </p>

    <h2>4. We never sell your data</h2>
    <p>
      We do not sell, rent, or trade your personal information to advertisers
      or data brokers. Period.
    </p>

    <h2>5. Sharing</h2>
    <p>We only share data with:</p>
    <ul>
      <li>
        <strong>Infrastructure providers</strong> (hosting, database, email)
        needed to run the service
      </li>
      <li>
        <strong>Payment processors</strong> to handle subscriptions
      </li>
      <li>
        <strong>Authorities</strong> if required by law or to protect users
      </li>
    </ul>

    <h2>6. Storage and security</h2>
    <p>
      Your data is stored on secure cloud infrastructure with encryption in
      transit and at rest. Access is limited to authenticated requests, and we
      use row-level security so your study content is only visible to you.
    </p>

    <h2>7. Your rights</h2>
    <p>You can at any time:</p>
    <ul>
      <li>Access and download your notes and study content</li>
      <li>Update your profile information</li>
      <li>
        Request deletion of your account and associated data by emailing{" "}
        <a href="mailto:studentos.feedback@gmail.com">
          studentos.feedback@gmail.com
        </a>
      </li>
    </ul>
    <p>
      We'll respond to deletion requests within 30 days. Some records (e.g.
      billing receipts) may be retained where required by law.
    </p>

    <h2>8. Children</h2>
    <p>
      StudentOS isn't directed at children under 13. If you believe a child
      under 13 has created an account, contact us and we'll remove it.
    </p>

    <h2>9. Cookies</h2>
    <p>
      We use a small number of essential cookies and local storage entries
      needed for sign-in, theming and the checkout overlay. We don't use
      tracking cookies for advertising.
    </p>

    <h2>10. Changes to this policy</h2>
    <p>
      We'll post any updates to this page and, for material changes, notify you
      in-app or by email.
    </p>

    <h2>11. Contact</h2>
    <p>
      Questions about your data? Reach us at{" "}
      <a href="mailto:studentos.feedback@gmail.com">
        studentos.feedback@gmail.com
      </a>
      .
    </p>
  </LegalPage>
);

export default Privacy;
