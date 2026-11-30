"use client";
import React from "react";
import Link from "next/link";

export default function PrivacyPolicy() {
  return (
    <div className="legal-container">
      {/* Header */}
      <header className="lp-header">
        <Link href="/" className="lp-logo">
          <div className="lp-logo-icon">
            <img src="/assets/logo.png" alt="Inbox Automation DM" className="lp-logo-img" />
          </div>
          <span className="lp-logo-text">Inbox Automation DM</span>
        </Link>
        <Link href="/" className="lp-btn lp-btn-primary">
          Back to Home
        </Link>
      </header>

      {/* Main Content */}
      <main className="legal-content">
        <div className="legal-card">
          <h1 className="legal-title">Privacy Policy</h1>
          <div className="legal-date">Last updated: June 3, 2026</div>

          <div className="legal-body">
            <p>
              At <strong>Inbox Automation DM</strong>, we respect your privacy and are committed to protecting the personal data you share with us. This Privacy Policy describes how we collect, use, process, and disclose your information when you use our Instagram automation and lead management services.
            </p>

            <h2>1. Information We Collect</h2>
            <p>
              To provide our platform, we collect information across three categories:
            </p>
            <ul>
              <li>
                <strong>Account Information:</strong> When you register, we collect your name, email address, profile picture, and UID from Google authentication.
              </li>
              <li>
                <strong>Meta/Instagram Integration Details:</strong> To automate DMs, we store your connected Instagram Business account IDs, Page access tokens, and webhook registration states. We do NOT store your personal Instagram account password.
              </li>
              <li>
                <strong>Campaign & Lead Data:</strong> We store trigger keywords, automation flow steps, and lead details captured from user interactions (such as usernames and conversion timestamps) to render your CRM board.
              </li>
            </ul>

            <h2>2. How We Use Your Information</h2>
            <p>
              We use the collected information for the following purposes:
            </p>
            <ul>
              <li>To initialize, run, and manage your Instagram auto-DM campaigns.</li>
              <li>To retrieve and process comments on your Instagram posts to check for matching keyword triggers.</li>
              <li>To populate your Leads CRM board with details of users who have commented on your posts.</li>
              <li>To display campaigns, analytics, and settings details inside your private dashboard.</li>
              <li>To provide support and maintain system reliability.</li>
            </ul>

            <h2>3. Meta Platform Compliance & Data Sharing</h2>
            <p>
              Inbox Automation DM complies strictly with Meta API Developer policies. We access your Instagram data solely through official, secure Graph API scopes approved by you. We do not sell, rent, or trade your personal data, lead lists, or campaign details to third parties for marketing purposes.
            </p>

            <h2>4. Data Storage & Encryption</h2>
            <p>
              All customer and lead data is securely persisted inside Google Firebase database clusters. We utilize TLS/SSL encryption for all data transit and security rules to restrict read/write access to authenticated account owners.
            </p>

            <h2>5. Data Retention & Account Deletion</h2>
            <p>
              We retain your account and integration information as long as your account remains active. You can disconnect your Instagram page at any time through our Settings panel, which will immediately invalidate active access tokens. To request permanent deletion of your account and all associated campaign/lead logs, please contact us at support@inboxautomationdm.com.
            </p>

            <h2>6. Third-Party Services</h2>
            <p>
              Our Service contains links to other sites (such as Google Sign-in and Meta Partner integrations). We are not responsible for the privacy practices or content of these external services. We encourage you to read the privacy statements of any third-party website you visit.
            </p>

            <h2>7. Children's Privacy</h2>
            <p>
              Our Service is not directed to individuals under the age of 13. We do not knowingly collect personal information from children under 13. If we discover that a child under 13 has provided us with personal information, we will delete it immediately.
            </p>

            <h2>8. Changes to this Privacy Policy</h2>
            <p>
              We may update our Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date at the top.
            </p>

            <h2>9. Contact Us</h2>
            <p>
              If you have any questions or suggestions regarding our Privacy Policy, please contact us at support@inboxautomationdm.com.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="lp-footer">
        <div className="lp-footer-logo">
          <div className="lp-logo-icon">
            <img src="/assets/logo.png" alt="Inbox Automation DM" className="lp-logo-img" />
          </div>
          <span>Inbox Automation DM</span>
        </div>
        <div className="lp-footer-links">
          <Link href="/terms-of-service" className="lp-footer-link">Terms of Service</Link>
          <Link href="/privacy-policy" className="lp-footer-link">Privacy Policy</Link>
        </div>
        <div style={{ fontSize: "12px", color: "var(--text-muted)", fontWeight: 600 }}>
          &copy; {new Date().getFullYear()} Inbox Automation DM. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
