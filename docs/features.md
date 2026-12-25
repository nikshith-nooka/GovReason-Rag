# Features

![GovReason: find an Indian welfare scheme, written rules check your details](banner.svg)

> **Not an official eligibility decision.** Most rules in the catalogue were extracted by scripts and have not been
> checked by any government body. Always confirm on the official scheme portal.

| Feature | Where | Notes |
|---|---|---|
| Ask a question | `/assistant` | Answer with verdict, rules checked, missing details, documents, sources; type in English, Hindi or Telugu, or speak in English |
| Life events | `/life-events` | Say what happened ("I lost my job"); our classifier guesses the event in the browser, rules pick the schemes and check your details; one document checklist and a can-these-be-combined table |
| What if | `/what-if` | Change one detail (income, age, state...) and see which schemes open or close |
| When the answer is no | Ask, Life events | The failed rule in plain words, a grievance and an RTI draft from fixed templates, links to CPGRAMS and RTI Online (checked by fetching them) |
| Hindi and Telugu | Header menu | Life events, What if and Ask in Hindi or Telugu; machine-written translation, marked not reviewed |
| Eligibility check | `/eligibility` | Three steps; up to 8 schemes whose rules your answers meet |
| Popular schemes | `/schemes` | 23 hand-written schemes, checked in the browser |
| Versions, Compare, Sources | `/timeline`, `/compare`, `/evidence` | Recorded versions (mostly placeholder dates), side by side, citation link checks |
| Help | Header button | Questions about this site, answered offline from its own text |
| Your data | `/your-data` | Shows, exports (JSON) and deletes what the browser keeps |
| Offline | Everywhere | Pages work offline after a visit; asking needs the internet (Retry button) |

## Screenshots

| Desktop, light | Desktop, dark | Mobile, light | Mobile, dark |
|---|---|---|---|
| ![Ask screen, desktop, light](screenshots/desktop-light.png) | ![Ask screen, desktop, dark](screenshots/desktop-dark.png) | ![Ask screen, mobile, light](screenshots/mobile-light.png) | ![Ask screen, mobile, dark](screenshots/mobile-dark.png) |

[Back to the README](../README.md)
