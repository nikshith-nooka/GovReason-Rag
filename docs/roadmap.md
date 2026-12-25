# Roadmap and future scope

Phase 1 is built and live. Phases 2 and 3 are plans: none of it is built yet. Items moved into Phase 1 in December 2026
are marked (new).

## Phase 1: built and live

- A catalogue of 4,986 Central and State schemes, searched with BM25 and filtered by your state.
- Written rules check your details and give one of four verdicts, naming each rule that passed or failed.
- When a detail is missing, the app asks for it instead of guessing.
- Every answer shows its stored source and says which part (retrieval, rules or templates) produced it.
- A three-step eligibility check, 23 popular schemes, and the version, compare and sources pages.
- Pages work offline after a visit, and the Your data page exports or deletes what the browser keeps.
- No accounts and no language model.
- (new) **Life events**: say what happened in English, Hindi or Telugu; our classifier guesses the event in the browser
  and shows how sure it is; rules pick the schemes and check your details.
- (new) **One document plan** across the matched schemes (which document unlocks the most, certificates first) and a
  **can-these-be-combined table** where each row quotes its source or says "Not verified".
- (new) **What if**: change one detail and see which schemes open or close.
- (new) **When the answer is no**: the failed rule in plain words, grievance and RTI drafts from fixed templates, and
  links to CPGRAMS and RTI Online (State schemes may need the state's own RTI portal; the page says so).
- (new) **Hindi and Telugu**: menus and main screens in Hindi and Telugu (machine-written, not reviewed), typed questions
  through a word list, and voice typing in the browser in English only (Hindi and Telugu speech failed our test).

## Phase 2: next (fits the current free setup)

- **Better Hindi and Telugu.** A reviewed word list and translations, and a speech model that works for Hindi and
  Telugu (tested on real voices, not synthetic clips).
- **Combine table from source clauses.** Most pairs are still "Not verified"; link each to the scheme's own guideline.
- **Rule change tracking.** Fetch myScheme on a schedule, store real version dates in place of the 2023-01-01
  placeholder, and tell a returning user that a rule changed since they last checked.
- **Rules as open data.** Publish the rules as a versioned, machine-readable file with the source of each rule, so
  other tools and researchers can reuse and correct them.
- Carried over:
  - Your review of the 44 evaluation questions, then a second set written by someone else.
  - Verdict correctness measured on hand-checked cases.
  - Occupation words ("farmer", "street vendor") read into the rules.
  - Scheme documents in place of the National Portal home-page citations.

## Phase 3: future scope

- **A mode for people who apply on behalf of others.** Common Service Centre operators, ASHA workers and NGO
  volunteers help many families. They would keep a case list on one device that works offline and sends nothing to a
  server.
- **Reminders.** What-if is built; an opt-in reminder ("tell me when I turn 60") is not.
- **Verified documents, with consent.** Read certificates from DigiLocker through API Setu instead of typing details.
  This needs government onboarding.
- **Coverage gaps for policy makers.** Anonymous, opt-in counts, by state, of the details that most often block
  people and of the schemes nobody matches. This would show where welfare rules leave people out.
- **More Indian languages** beyond Hindi and Telugu.

[Back to the README](../README.md)
