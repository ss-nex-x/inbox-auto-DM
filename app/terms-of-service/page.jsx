"use client";
import React from "react";
import Link from "next/link";

export default function TermsOfService() {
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
          <h1 className="legal-title">Terms of Service</h1>
          <div className="legal-date">Last updated: June 3, 2026</div>

          <div className="legal-body">
            <p>
              Welcome to <strong>Inbox Automation DM</strong>. These Terms of Service ("Terms") govern your access to and use of the Inbox Automation DM website, applications, and automation services (collectively, the "Service").
            </p>
            <p>
              Please read these Terms carefully before using the Service. By accessing or using the Service, you agree to be bound by these Terms and our Privacy Policy.
            </p>

            <h2>1. Acceptance of Terms</h2>
            <p>
              By accessing or using our Service, you confirm that you are at least 18 years of age and possess the legal authority to enter into these Terms. If you are using the Service on behalf of an entity, company, or organization, you represent and warrant that you have the authority to bind such entity to these Terms.
            </p>

            <h2>2. Description of Service</h2>
            <p>
              Inbox Automation DM provides a keyword-triggered Instagram direct message (DM) automation platform, lead tracking customer relationship management (CRM) boards, and persistent menu builders. The Service utilizes official Meta APIs to interface with your connected Instagram accounts.
            </p>

            <h2>3. Account Registration & Security</h2>
            <p>
              To access the Service, you must register for an account using a Google identity provider. You are solely responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You agree to notify us immediately of any unauthorized use or security breach.
            </p>

            <h2>4. Compliance with Meta & Instagram Policies</h2>
            <p>
              Because Inbox Automation DM integrates directly with Instagram via official Meta APIs, you must strictly comply with all Instagram and Meta Developer Policies, Community Guidelines, and Terms of Use.
            </p>
            <ul>
              <li>You agree not to use the Service to send unsolicited spam, promotional links, or harmful content.</li>
              <li>You agree to respect user preferences and immediately halt DMs if a user opts out or requests to stop.</li>
              <li>Violation of Meta policies may result in immediate suspension or termination of your Inbox Automation DM account.</li>
            </ul>

            <h2>5. Intellectual Property Rights</h2>
            <p>
              All software, layout designs, trademarks, logos, and materials provided as part of the Service are the exclusive property of Inbox Automation DM or its licensors. You are granted a limited, non-exclusive, non-transferable, revocable license to access and use the Service for your business operations.
            </p>

            <h2>6. Limitation of Liability</h2>
            <p>
              IN NO EVENT SHALL Inbox Automation DM, ITS DIRECTORS, EMPLOYEES, OR PARTNERS BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING WITHOUT LIMITATION, LOSS OF PROFITS, DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES, RESULTING FROM (I) YOUR ACCESS TO OR USE OF THE SERVICE; (II) ANY CONDUCT OR CONTENT OF ANY THIRD PARTY ON THE SERVICE; OR (III) UNAUTHORIZED ACCESS, USE, OR ALTERATION OF YOUR TRANSMISSIONS.
            </p>

            <h2>7. Termination</h2>
            <p>
              We reserve the right to suspend or terminate your account and access to the Service at our sole discretion, without notice or liability, for conduct that we believe violates these Terms or is harmful to other users of the Service, us, third parties, or in violation of law.
            </p>

            <h2>8. Changes to Terms</h2>
            <p>
              We reserve the right to modify or replace these Terms at any time. We will notify you of any material changes by posting the updated Terms on this page. Your continued use of the Service after any changes constitute acceptance of the new Terms.
            </p>

            <h2>9. Contact Us</h2>
            <p>
              If you have any questions about these Terms, please contact us at support@inboxautomationdm.com.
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
