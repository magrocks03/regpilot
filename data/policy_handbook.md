# Acme Bank Ltd - Internal Policy Handbook (v3.2, Jan 2025)

## POL-01 Information Security Policy
1.1 All systems must use role-based access control.
1.2 Passwords must be at least 8 characters and changed every 90 days.
1.3 Multi-factor authentication is required for admin users only.
1.4 Security patches must be applied within 30 days of release.
Owner: CISO

## POL-02 Cyber Incident Response Policy
2.1 All cyber incidents must be logged in the incident register.
2.2 Critical incidents must be reported to senior management within 24 hours.
2.3 Incidents must be reported to regulators within 7 days.
2.4 A root cause analysis must be completed within 30 days.
Owner: CISO

## POL-03 Data Privacy Policy
3.1 Customer personal data must be collected only for banking purposes.
3.2 Customer consent is obtained through account-opening forms.
3.3 Customers may request a copy of their data by written letter.
3.4 Personal data breaches are handled under POL-02.
Owner: Data Protection Officer

## POL-04 Data Retention Policy
4.1 Customer records are retained for a minimum of 8 years.
4.2 Records may be retained indefinitely for business analytics.
4.3 Physical records are destroyed by shredding.
Owner: Head of Operations

## POL-05 KYC & AML Policy
5.1 KYC must be completed before account opening.
5.2 Periodic KYC updates: high risk every 2 years, medium every 8 years, low every 10 years.
5.3 Video-based KYC is permitted with live agent verification.
5.4 Suspicious transactions must be reported to FIU-IND.
Owner: Chief Compliance Officer

## POL-06 IT Outsourcing Policy
6.1 Vendors must sign an NDA before onboarding.
6.2 Vendor risk assessment is done at onboarding.
6.3 Cloud vendors must be ISO 27001 certified.
Owner: CTO

## POL-07 Customer Grievance Redressal Policy
7.1 Complaints are acknowledged within 3 working days.
7.2 Complaints are resolved within 30 days.
7.3 Unresolved complaints may be escalated to the Banking Ombudsman.
Owner: Head of Customer Service

## POL-08 Data Localisation & Cloud Policy
8.1 Payment data may be stored on approved cloud providers.
8.2 Cloud region selection is decided by the IT team.
Owner: CTO

---
Notes for demo (delete before final):
- GAP: POL-02 2.3 says 7 days; CERT-In / RBI require 6 hours.
- GAP: POL-03 has no consent withdrawal, no grievance officer, no breach notification to Data Protection Board (DPDP).
- GAP: POL-04 4.2 indefinite retention conflicts with DPDP purpose limitation.
- GAP: POL-01 1.3 MFA only for admins; RBI cyber guidance expects wider MFA.
- GAP: POL-06 no periodic vendor review, no audit rights clause.
- GAP: POL-08 payment data must be stored only in India (RBI).