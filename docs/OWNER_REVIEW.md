# Founder and specialist review packet

**Internal draft. No policy has been approved for publication.** These proposals support review by the founder, commercial counsel, privacy and security specialists, the finance or tax adviser and support lead. No legal compliance determination has been made.

## Proposed commercial terms

| Topic | Draft position | Owner decision needed before release |
|---|---|---|
| Parties and scope | Name the contracting entities, authorized acceptor, plan, modules, limits, exclusions, milestones, acceptance criteria and quote version in a signed schedule. Demos, estimates and personal tools can precede purchase. | Approve contract form, quote validity, currency, taxes, jurisdiction and dispute channel. |
| Customization | Begin implementation only after scope agreement and verified annual payment. No separate development fee for work inside the accepted scope. Requests beyond scope require an impact assessment and a separately agreed change before work. | Specify included revisions, integrations, training hours, dependencies, delay handling, IP and licensing. No unlimited customization promise. |
| Term | Proposed annual service start is the agreed, owner-approved go-live. Keep acceptance evidence separate from implementation payment. | Confirm start, anniversary calculation, launch delay remedy, rejection process and receipts for advance payments. |
| Renewal | Disabling renewal preserves paid access to term end. A preference never authorizes a debit. Send disclosed reminders only through approved channels. | Approve notice timing, affirmative renewal and pricing changes. Live recurring billing is disabled. |
| End of term | Pilot permits seven days of read-only grace, then 30 days for export only. After day 37 paid module access stops for that tenant. There is no automatic erasure. | Decide notice, exceptions, assisted export, retention, return and deletion timing. |
| Refunds and cancellation | Log the request and preserve the signed version. Finance reviews delivery status, applicable rights and provider records. A verified refund suspends the test entitlement for review. | Agree statutory exceptions, eligibility, deductions, partial refunds, disputes, response windows, who approves and when access changes. Do not publish a blanket refusal. |
| Service risk | Document third-party dependencies, security responsibilities, continuity, incident communication, warranties, liability and termination assistance. | Counsel to review enforceability, mandatory protections, conflicts across existing pages and signed schedules. |

## Support scope

Offer the verified workspace queue for product issues, access problems, configuration questions and data requests. The requester sees the current response. Business cases are visible to every current owner of that business. Avoid confidential personal material. Agree an independent recovery and security channel for lockouts or total outages before onboarding. Document staffed days, time zone, holidays, languages, after-hours arrangements and escalation contacts.

Proposed targets for costing only. Critical isolation, payment or data-integrity incidents escalate immediately when identified. Major outages should receive human acknowledgement within four staffed hours. Standard questions should receive a first response within two staffed business days. Define who covers critical reports outside staffed hours before promising a response time. Resolution time depends on investigation. Exclude unapproved integrations, third-party outages beyond our control, custom code outside scope and financial or legal advice. Track time to first human response, resolution, reopen requests, missed targets and satisfaction. The app does not guarantee a staffed service or automated SLA reminders.

## Privacy and security review

| Data | Purpose and access | Retention decision |
|---|---|---|
| Identity, grants and sessions | Account security and authorization. Limit operational access and review role changes. Separate account recovery from business workspace authority. | Session access expires after 30 minutes idle or 12 hours absolute. Verify enforcement of expiry, proof TTL and backups. Decide closure and dormant-account handling. |
| Personal notes and files | Owner controlled. A business administrator cannot inspect personal material. Resume Studio can store user content in the browser. | Define deletion, device cleanup, export format and recovery exceptions. |
| Business and customer relationships | Invoicing, inventory, service, appointment and support actions under verified roles and customer grants. | Establish controller and processor responsibilities, customer corrections, contract exit, staff revocation and industry-specific obligations. |
| Support cases | Requester, current business owners for business cases and verified platform staff. Only voluntarily supplied case content is shared. | Test rule previews after 90 days resolved with no hold. Production clearing disabled. Define minimal metadata lifetime, hold authority, proof of processing and backup expiry. |
| Payment evidence, invoice and audit records | Reconciliation, dispute handling and controlled audit. No card data, browser payment proof or secrets in case text. | Finance and counsel set retention by document class and jurisdiction. Financial correction requires auditable reversal. |
| Logs, storage and backups | Diagnostics, investigation and recovery. Review provider access, IP collection at infrastructure layers, legacy consents, subprocessors and encryption. | Define short log retention, incident preservation, immutable backup expiry, geographic location, deletion propagation and restore checks. |

Before collecting real records, document processing purposes and lawful grounds, consent and withdrawal, notices, rights verification, handling of minors and sensitive sectors, processor contracts, cross-border transfers, breach reporting and complaint routes. Review existing legal pages, cookies, analytics and any applicable Indian data protection or consumer requirements with qualified specialists. Record approval, effective date and policy version before publication.

## Finance controls and economics

Reconcile every accepted quote to payment, fee, settlement, tax breakdown, invoice or receipt and refund or credit using tenant, immutable reference and integer paise. Separate collection from revenue earned. Verify seller identity, GST registration and place of supply, tax-inclusive pricing, invoice numbering and dates, treatment of advances, revenue recognition across go-live, chargebacks, withholding and credit notes with the finance adviser. Require separate reviewers for refunds and settlement discrepancies. Test records must never enter real reporting.

The pilot sample must contain **3–5 distinct founder-supervised businesses**. Keep names, acceptance proof and raw financial records in the approved private register. For each business record consent and supervision, configuration, quote version, planned versus actual launch, observed tasks, incidents, defects, training and implementation minutes, support minutes, invoice and settlement evidence, outcomes and signed acceptance. Include at least one authorization denial, recovery and export walkthrough. Record the observation window and avoid treating partial-period results as annual outcomes.

For a private calculation, pipe an array of 3–5 objects from a restricted file outside the repository into `node scripts/pilot-economics.js` via stdin. Each entry must contain only the following keys. Use distinct pseudonyms P1 through P5. Every amount and minute count is a measured, nonnegative safe integer. Delivery minutes and loaded hourly cost must be positive. Enter zero only for a confirmed zero. Leave the calculation unrun when evidence is missing.

| Key | Observed input |
|---|---|
| code | Pilot pseudonym |
| earnedPaise, refundPaise | Earned fees before refunds excluding tax, and attributable refunds excluding tax over the same window |
| deliveryMinutes, supportMinutes | Logged configuration, implementation and training minutes, and separately logged support time |
| loadedHourlyPaise | Finance-approved blended full labor cost per hour |
| gatewayPaise, hostingPaise, otherDirectPaise | Actual provider fees, allocated infrastructure cost and other direct delivery costs without overlaps |

The calculator sums net earned fees less labor rounded half-up per business, gateway, hosting and other direct costs. It returns aggregate time, cost, contribution and contribution margin in basis points truncated toward zero. A nonpositive net earned amount yields no percentage. The calculation excludes overhead unless explicitly allocated and documented. It cannot verify pilots or authorize production. Review each business and the cohort for margin, time to launch, rework, support load, capacity and outliers before setting prices or support commitments.

## Decision register

| Reviewer | Required evidence | State |
|---|---|---|
| Founder | Signed scope and pricing policy, supervised pilot evidence, delivery economics, explicit release authorization for reviewed revision | Pending |
| Commercial counsel | Terms, refunds, disclosures, service and IP schedule | Pending |
| Privacy and security | Data flow, rights and holds, hosting and object policy, breach escalation, independent security review | Pending |
| Finance and tax | Approved tax logic, sample document review, settlements, reconciliation and margin assumptions | Pending |
| Operations and support | Named responders, tested alerts, hosted recovery results, capacity evidence, rollback and staffed commitments | Pending |

Store dated approvals with reviewer identity, exact revision, scope, exclusions, decision, evidence reference and expiry in the private register. Keep production closed while evidence is incomplete.
