# Notes

- What: my own project — "ReachPilot AI", a static website (HTML, CSS, JavaScript) in the folder `my-project/`. This is the current project now.
- Done: Stage 1 — sign up, log in, log out, password reset, and a private workspace for each user. Stage 2 — an eight step business onboarding, saved as you type, with a finish screen and an editable business profile page. Stage 3 — a marketing strategy page that reads the business profile and writes nine parts: positioning, ideal customer, pain points, messaging, content pillars, formats, brand voice, calls to action and a 30 day plan. You can read it, edit any part by hand, regenerate one part or all of it, copy it as text, keep more than one version and delete it.
- Next: Stage 4. Not started yet.
- Careful: no server, no database and no AI service. The "generator" is the rules in `js/strategy.js`. Everything lives in this browser only (localStorage). Passwords are hashed. Profiles and strategies are linked to the workspace by its ID. Never type anything private.
- The Day 1 landing page is finished and saved in `landing-page/`, and it is still live at https://aishift-test.github.io/it2-s002/landing-page/
