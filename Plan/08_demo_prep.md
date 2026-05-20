# Step 8 — Demo Prep & Final Checks

## What you're doing
Verifying the full end-to-end flow works cleanly, hardening against obvious
failures, and preparing to present confidently.

This isn't about adding features — it's about making sure what you've built
actually demonstrates the judging criteria.

---

## Judging criteria reminder (and how your app covers them)

| Criterion | Weight | Where it shows in your app |
|---|---|---|
| Risk-Role-Competency Link & Explainability | 25% | Module cards showing rationale + AMLR article + risk dimension |
| Regulatory Relevance | 20% | AMLR article mapping (call 1), articles on every module |
| Automation Degree | 15% | Three-call AI pipeline runs fully automatically |
| Proprietary / Unique | 15% | Chained prompts + human review loop + rationale per module |
| Ease of Use | 10% | Clean UI, one-click assessment + plan generation |
| LMS Functionality | 10% | Assign + complete tracking |
| Business Relevance | 5% | Real AMLR articles, realistic roles |

---

## The demo script (practice this)

Run through this exact sequence. Time yourself — aim for under 5 minutes.

**Step 1: Role exists in the system**
"Here's a KYC Analyst role. Notice it already has tasks defined —
enhanced due diligence, source of wealth assessment, escalation.
This is the kind of role that carries serious regulatory responsibility."

**Step 2: AI risk assessment**
"I click Run Assessment. The AI reads the role's tasks and scores each
risk dimension with a written rationale. Watch — AML risk comes back as 5/5
because this person handles the bank's highest-risk customers."
→ Click Run Assessment, wait for it, point to the rationale paragraph.

**Step 3: Training plan generation**
"Now I generate the training plan. The system makes three separate AI calls.
First it maps which AMLR articles apply. Then it generates a quarterly plan.
Then it writes a rationale for every single module explaining WHY this specific
role needs it."
→ Click Generate Plan (have one pre-generated as backup in case it's slow)

**Step 4: Human review**
"This is the human-in-the-loop step. A compliance officer reviews each module.
They can see exactly why it was assigned — not just what it is.
Art. 20 on enhanced due diligence is here because this analyst handles
high-risk customers. That's the regulatory link made visible."
→ Point to a module card. Read the rationale out loud.

**Step 5: Approve and assign**
"Once satisfied, the officer approves the plan. It moves to the LMS.
We can assign it to an employee, set a due date, and track completion."
→ Approve the plan, go to LMS, assign one module.

---

## Prompt for Claude (final hardening)

```
Review the application and make these improvements:

1. Loading states
   Every button that triggers an API call (Run Assessment, Generate Plan, 
   Assign, Mark Complete) must show a loading indicator while the request 
   is in flight and disable the button to prevent double-clicks.

2. Error display
   If any API call fails, show the error message visibly in the UI near 
   the button that triggered it — not just a console.log.

3. Empty states
   - Roles list with no roles: show "No roles yet" message
   - Plans page with no plans: show "No plans generated yet" with a Generate button
   - LMS with no assignments: show "No assignments yet"

4. Generate Plan button
   Add a "Generate Plan" button to the Role Plans page (not just runnable via curl).
   POST /api/roles/:id/generate-plan and refresh the plans list when done.
   This is a slow call (~20-30 seconds) — show a clear "Generating..." state.

5. Pre-run all 3 roles
   Using the app, run assessment AND generate a plan for all 3 seeded roles.
   Approve the plans so they're ready to demo without waiting.

Do not change any data model or AI logic — only UI polish and error handling.
```

---

## Questions you might be asked by judges

Prepare honest answers to these:

**"Why three API calls instead of one?"**
Each call feeds its output into the next. Call 2 knows the AMLR articles.
Call 3 knows both the articles and the modules — that's what enables specific,
traceable rationales rather than generic ones.

**"How does the system prove AMLR compliance?"**
Every training module is tagged with the AMLR article it satisfies. The rationale
explains the link. An auditor can trace: role risk → article obligation → module → assignment.

**"What makes this different from a generic training tool?"**
The rationale is role-specific, generated from the actual tasks and risk scores.
A KYC Analyst and a Front Office Advisor doing the same module get different
rationales explaining why THEY need it.

**"What would you add with more time?"**
Honest answer: document upload for AMLR PDFs (RAG), completion certificates,
scheduled re-training reminders, a dashboard with compliance coverage per role.

---

## Final checklist

- [ ] Full demo flow works without errors on all 3 roles
- [ ] Module cards clearly show: title, risk tag, AMLR article, AND rationale
- [ ] Rationales are specific to each role (not the same text for every role)
- [ ] Loading states prevent double-clicks
- [ ] Errors show in the UI, not just the console
- [ ] LMS assign + complete works end to end
- [ ] You can explain what each of the three Claude calls does and why they're separate
- [ ] You can read a rationale aloud to a judge and explain why it references that specific AMLR article
