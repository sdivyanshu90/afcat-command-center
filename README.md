# AFCAT Command Center

Prepare with Precision. Aim Higher.

An independent AFCAT 01/2027 preparation app. React and strict TypeScript run in the browser. Node with SQLite and a ChatGPT Sites Worker with D1 share the selection, scoring, revision, curriculum and editorial rules in `shared/`. Both deployments keep account and exam data on the server. The Indian Air Force does not endorse this project.

## Start locally

Requires Node 22.13 or newer.

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5173. Practice works with a temporary guest account, which can be upgraded from **Profile** without losing progress. The default pathway is Beginner, General Awareness, 180 minutes daily for that subject. The schedule uses 60, 45, 30, 30 and 15 minute blocks.

Copy `.env.example` to `.env` to change settings. When `AFCAT_ADMIN_PASSWORD` is set to a strong password of at least 14 characters at startup, the server creates the local editor account `admin@afcat.local`. Later startups preserve the original account password. The default database path is `var/afcat.sqlite`. Keep the file and its SQLite sidecars private.

## Getting around

**Today** opens the illustrated dashboard with your exam countdown and five study blocks. Selecting a task opens its lesson or activity. Use its checkbox to record completion or undo it. The time left in this plan is the sum of the unfinished blocks. Active study time comes from question sessions. Use **Resume session** for an unfinished attempt.

- **Study** opens the curriculum, current affairs, defence GK and mentor. **Practice** includes mocks, past papers, challenges and custom sets. **Review** brings together revision, mistakes and bookmarks. Use **Progress** for analytics. On a phone, open the menu beside the logo.
- Select the initial in the top bar to open **Profile**. The sun and moon controls switch themes. See the [artwork inventory and prompts](artwork/print-design.md) for the day and night illustrations.
- **Search** with Ctrl+K or Command+K outside a question session. Find a page, topic or subtopic. The up and down keys select a result, Enter opens it and Escape closes search.
- **My Curriculum** shows the daily schedule and the week ahead. **Browse syllabus** jumps to the subject list. A lesson’s **View syllabus** link returns to its subject.
- **Practice MCQs** shows the available bank by subject. Choose **Mixed subjects** to practise across the bank. Quick picks come from unfinished study tasks and weak topics. On a phone, **Edit** in the bottom bar jumps to the session settings. **2027 Exam-Style** excludes supporting and drill-only items. The session count reflects all current filters. Select a quick size or enter any whole number from 1 to 100.
- **Question sessions** accept 1–4 for options and left and right arrow keys to navigate. Use **Focus mode** to hide site navigation during an attempt. Escape leaves focus mode. On a phone or in focus mode, the grid button next to **Save and exit** opens the navigator. Choose a status to jump to the next matching question. A coloured corner marks a question for review while the background still shows whether it is answered. The timer continues after closing a timed attempt. The final confirmation shows how many questions are unattempted.
- **Previous-Year Papers** opens on the filterable source archive. Switch to **Paper analysis** for the official model-paper sample and the separate third-party evidence.

Guest access depends on a browser cookie for the current hostname. Create an account from **Profile** to keep a guest record across devices or before moving a deployment to another hostname. Signing into an existing account switches to that account’s records. It does not merge guest progress.

## How to study

1. **Set up a plan.** In Profile choose a level, priority subject, confidence by subject, daily time and an optional raw-score target. The default 180 minutes apply to General Awareness alone. Choose All AFCAT subjects to share the budget.
2. **Establish a baseline.** My Curriculum offers a 20-question diagnostic with five items per subject. Answer all 20 to set a baseline. A partial submission is scored and saved without replacing the last complete baseline. The seven suggested drills prioritise low-scoring subjects. New practice in a repeated topic counts toward only one drill at a time.
3. **Learn, then retrieve.** Study guides cover 56 core topics and supporting Clocks practice. Each has a prerequisite, worked example, pitfall and recall check. The syllabus map and task list lead directly to a guide or a filtered drill. A checkmark follows the assigned work for that India calendar day. Older records with only a slot name cannot reliably identify a completed topic and stay unassigned.
4. **Practise.** Filter by subject, topic, subtopic, difficulty, history or pattern. Timed practice uses the full mock pace of 72 seconds per question. In learning mode, check an answer to lock it and reveal the solution. Use 1–4 to choose an answer and the arrow keys to navigate. A failed save can be retried or reconciled with the server. The clock continues through interruptions.
5. **Take a full mock.** A 100-question session runs for 120 minutes. Both Broad coverage and Varied mix use the administrator-approved practice split, initially 30 General Awareness, 25 English, 20 Numerical and 25 Reasoning. The first spreads items across topics. The second rotates question families with a variable topic mix. The IAF notice gives no fixed subject split. Each session pins the question versions and option orders. The server applies +3, −1 and 0 for correct, incorrect and blank answers. Scores are raw.
6. **Review.** Filter submitted attempts by missed, skipped or marked items. Retries use the currently published versions of those questions. Withdrawn items remain in saved reviews. The debrief links to a specific answer, topic guide and practice set. The Mistake Notebook stores private notes and mistake reasons.
7. **Revisit.** Incorrect MCQs return after one day. Correct reattempts advance their intervals to 3, 7, 14 and 30 days. The separate card deck begins with 57 lesson prompts and 20 event prompts. Successive self-ratings schedule 1, 3, 7, 14 and 30 days. A miss resets to tomorrow. Cards can be rated once when due and browsed early. Ratings do not alter MCQ accuracy.
8. **Check progress.** Analytics includes the last seven India calendar days, a separate full-mock trend and topic progress. Core mastery requires at least three answers and 75% accuracy. Answer time covers answered items. Active time includes skipped questions in completed sessions and caps an unconfirmed interval at one minute. Charts use completion date. Historical sessions can be reopened from paginated lists.

**Study outlook** previews the next seven India calendar days up to the day before the exam. The priority-only plan preserves the entire subject budget. The all-subject plan keeps the priority subject first and rotates the other three through a second study block. The lowest confidence rating gets three blocks a week and the rest get two each. Ties use syllabus order. The preview spreads work across topics with available questions. It adapts to new answers and never awards credit ahead of time. Scheduled review counts include overdue work on the first day and exclude questions expiring before their review date.

Daily MCQ blocks switch to timed practice in the examination application and mock training stages. The last seven days use untimed drills of at most five questions. Full mocks remain optional and require a separate block when the student's subject or time budget would be exceeded.

Current Affairs offers dated notes, source links and recall prompts. This is an editor-maintained collection, with 20 initial notes and a latest event on 9 December 2026. Daily and weekly challenges resume the saved attempt within each period. Unavailable inventory is reported before starting.

The mentor uses the chosen option, saved answer key and published explanation. Next practice uses completed topic results. Set `OPENAI_API_KEY` and optionally `OPENAI_MODEL` to offer AI explanations. The student must opt in per request. Only the selected question and educational context go to the provider. Profiles, notes and other questions stay out of the request. The published key remains visible. Local guidance also works without a key or if the provider fails.

## Examination and source policy

The exam is scheduled for 31 January 2027. Section 8 of the cycle notification confirms English, 100 questions and 120 minutes. Numerical Ability is at matriculation level and other subjects at graduation level. Clocks appear in the older IAF syllabus and are tagged as supporting practice. The full mock excludes clocks.

- [AFCAT 01/2027 notice](https://careerairforce.gov.in/sites/default/files/2026-11/Notification-for-AFCAT-2027.pdf)
- [IAF syllabus page](https://www.careerairforce.gov.in/afcat-syllabus)
- [IAF model papers and answer keys](https://www.careerairforce.gov.in/afcat-model-questions)
- [IAF guidance on access to exam papers](https://www.careerairforce.gov.in/afcat-examination)
- [AFCAT 02/2026 notice documenting timed candidate access](https://www.careerairforce.gov.in/sites/default/files/inline-files/AFCAT-Cycle-02-2026-Notification.pdf)

The archive records 46 third-party references across 32 cycle labels, three official notices about historical access, and two official model papers. The earliest documented sitting is 27 March 2011. Third-party answer links reflect publisher materials. The IAF notices describe candidate access restrictions. The seed contains zero authenticated previous-year questions cleared for republication. No third-party question text was imported. The exam-analysis panel classifies all 200 numbered model items and gives separate observations from four third-party samples. These samples describe the documents inspected and cannot establish topic frequencies across actual AFCAT sittings.

The curriculum maps topics and objectives to the current syllabus. Preparation priority reflects syllabus alignment and prerequisite value. Current-affairs notes are editor-maintained. The packs pair original factual and language material with authored, repeatable methods for arithmetic and reasoning. Imported practice uses automated structure, duplicate and coverage checks. The topic guides are short introductions. Independent educator review and full lessons for each subtopic remain outstanding.

## Practice bank design

The following counts come from a fresh database seeded on 12 December 2026. The UI queries the current published inventory and excludes expired items. Distinct prompts with different inputs count as separate questions. Versions, cards, source links and unapproved drafts are excluded.

| Subject | Practice MCQs | Eligible for mocks | Groups for a new student |
| --- | ---: | ---: | ---: |
| General Awareness | 4,381 | 2,846 | 978 |
| English | 4,470 | 4,470 | 1,381 |
| Numerical Ability | 4,155 | 4,154 | 192 |
| Reasoning and Military Aptitude | 4,077 | 4,077 | 171 |
| **Total** | **17,083** | **15,547** | **2,722** |

**New facts and patterns** draws one item per unseen group. Within each subject and topic a group is an authored variant tag where available, otherwise a question family or a standalone ID. Answering an item removes that group from this filter for that learner. The tags can overlap conceptually. General Awareness includes 4,337 variants around 934 tagged lead facts plus 44 standalone questions. The published Personalities material covers 12 lead facts and Current Affairs covers 38. All 79 published English Analogies items are Medium. Use the editor's draft collections to review potential additions.

The original model documents inform practice formats. Historical paper text stays with its sources unless verified publication permission is recorded. The bank makes no frequency or prediction claim about past or upcoming AFCAT papers.

For a mixed practice session or mock the server spreads early selections across topics and question patterns. It prefers unseen questions within each pattern and spreads variants built around the same lead fact before returning to that fact. Focused drills keep the selected pattern and can exclude attempted questions. In a full mock, study-note correction and reverse fact lookup are excluded in favour of shorter General Awareness exam-style formats.

Each checked-in content pack has a stable version and imports transactionally on first startup, including into existing databases. Existing question revisions and student results remain available. A migration ledger records imported and duplicate counts. To update a shipped pack, add a new pack ID and use the editorial version workflow for corrections to published records.

## Editorial workflow

The editor can import up to 500 items and 5 MB per API request. JSON is an array of question objects. CSV uses corresponding headers, with `optionA`, `optionB`, `optionC`, `optionD` in place of the array. The correct index is zero-based.

```json
{
  "subject": "num",
  "topic": "Averages and Percentages",
  "subtopic": "Percentage Change",
  "prompt": "A tank holds 80 litres. Its contents increase by 15%. How many litres does it now hold?",
  "options": ["92", "95", "68", "104"],
  "answer": 0,
  "explanation": "Fifteen percent of 80 is 12. Adding 12 to 80 gives 92 litres.",
  "difficulty": "Easy",
  "source": "https://www.careerairforce.gov.in/afcat-syllabus",
  "classification": "ORIGINAL_AFCAT_STYLE"
}
```

The six supported source classifications are `OFFICIAL_PREVIOUS_YEAR`, `OFFICIAL_MODEL`, `LICENSED_PREVIOUS_YEAR`, `MEMORY_BASED_RECONSTRUCTION`, `ORIGINAL_AFCAT_STYLE`, and `TREND_INFORMED_PRACTICE`. Historical imports require `year`, `cycle` and a documented `permission` entry. For a historical paper use the same canonical source reference across its rows, and supply `number` for order. Models also require permission. Use `reviewBy` to automatically retire time-sensitive questions from eligible pools and `verifiedOn` to record the most recent check.

Move drafts through **validated → review → verified → published**. A verification rationale is mandatory. A rejected question can be returned to draft. Editing a published question creates a draft while the approved revision remains eligible for practice. Editors can withdraw the live revision immediately. Approval switches new sessions to the replacement. Existing sessions keep their original revision. Normalized duplicate prompts are rejected. The Similar action gives a lexical comparison within the topic for editorial triage. The editor includes an answer inspector, form, JSON view, subject and topic inventory, reports and audit history. Review requests from the editor include the version and state seen by the reviewer. A stale selection fails as a unit.

**Import & generate** offers nine objectives. The six arithmetic and reasoning methods have 883 parameter combinations. The source files under `data/drafts/` hold 12 Personalities, 17 Current Affairs and 16 English Analogies prompts. All 928 are candidates for editorial review. Generating a batch saves drafts, skips exhausted prompts and requires the same review process as imports. The source-linked examples serve as format references. Check facts, dates, rights, distractors and the answer before approval. Semantic duplicate detection, a licensed historical feed and longitudinal topic frequencies remain open work.

## Verify and deploy

```sh
npm run typecheck
npm test
npm run test:content
npm run build
npm start
```

Optional Chromium flow tests use Python Playwright. Install the `playwright` Python package and run `playwright install chromium`. With the application running, run `python3 tests/browser.py`. Browser and server must use the same origin. Tests use a new student account and write sample progress, so run against a test database. `python3 tests/admin_browser.py` starts its own disposable server and editor account. For the student test, set `AFCAT_TEST_URL` to the test origin and optionally set `AFCAT_AXE_PATH` to a local axe-core script. The optional automated accessibility scan covers 27 states. It does not cover every assistive technology.

Run `python3 tests/layout.py` against the same test origin to check navigation overlap, clipped controls and page overflow. This includes 320–2,200 pixel viewports, root text sizes from 100% to 200% and a temporary mock session.

Run production with a persistent local volume and an HTTPS reverse proxy. Set `APP_ORIGIN` to the exact public origin, including its scheme, and only forward traffic for that host. Cookies are marked Secure under an HTTPS origin. The Dockerfile builds a single Node service that serves browser files from `dist/client`. The Sites Worker bundle is built separately at `dist/server/index.js`.

```sh
docker build -t afcat-command-center .
docker run --name afcat-command-center -p 127.0.0.1:5173:5173 \
  -e APP_ORIGIN=https://afcat.example.org \
  -v afcat-data:/app/var afcat-command-center
```

For backups, use SQLite's online backup facility or stop the server and copy the database and remaining sidecars together. Keep backups access-controlled and test restore before promoting changes. The startup script applies the idempotent schema in `migrations/`. Create subsequent migrations explicitly when the schema changes. Register the initial administrator with the password provided through the host secret manager.

SQLite filtering and session writes stay server-side. Bucket indexes, paginated editorial queries, immutable question snapshots and short transactions suit a single-host launch. PostgreSQL, external identity, row-level security, independent security auditing and multi-instance load testing remain deployment milestones. Email verification, account recovery and provider-backed question generation are outside this release. Analytics reflect the actual workload and make no ranking or qualification claims.

### Managed Docker hosting

The service uses `PORT` from the hosting platform and serves `GET /healthz` after the database and question packs initialize. It recognizes `RENDER_EXTERNAL_URL` and `RAILWAY_PUBLIC_DOMAIN` as the public origin. Set `APP_ORIGIN` explicitly when using a custom domain.

- **Render** supports the included `render.yaml` Blueprint. It provisions one Docker web service with a paid persistent disk mounted at `/app/var`.
- **Railway** can build directly from the Dockerfile. Use one replica, mount a persistent volume at `/app/var`, set the health check to `/healthz`, and generate an HTTPS domain.

Ensure the persistent volume is writable by the container's `node` user (UID 1000). A fresh volume initializes the built-in question packs. Restore a consistent SQLite backup to the volume before startup if you intend to transfer existing accounts and attempts.

### ChatGPT Sites

The Sites build uses a Cloudflare Worker and a D1 binding named `DB`. The build embeds the frontend and compressed published seed packs. Dashboard requests install new catalogue chunks in retryable batches. Successive packs retain prior chunk boundaries and question IDs, preserving saved attempts. Each deployed Site has its own accounts and exam progress.

```sh
npm run build:sites
npm run test:sites
```

Ship the checked-in D1 schema in `drizzle/` with the Worker. The local integration test exercises the D1 adapter contract using SQLite, including catalogue setup, concurrent answers, expiry, scoring, and the editorial import. Keep any editor password or optional AI key in the hosting environment. On Sites, an editor can sign in at `admin@afcat.local` after setting `AFCAT_ADMIN_PASSWORD`.


### Release checks for the Sites Worker

`npm run test:sites` exercises the D1 adapter and verifies that the embedded browser entry matches the build and uses one React runtime. Run the browser flow against the final packaged Worker as well. Linked dependency trees can change how a bundler resolves React. Set `AFCAT_BASELINE_SITE_WORKER` to an absolute path to the previous compiled Worker to include the upgrade test. The fixture checks a pre-study schema, preservation of existing catalogue chunks and active attempts, and installation of new notes exactly once. A separate test runs eight learners with overlapping database reads. Publication uses a shared catalogue revision and each learner has a separate revision for saves.

The optional workerd test runs the compiled bundle on a disposable Miniflare database. On Linux, install the extra test packages in a temporary directory and run the following from the project root after building. Omit `--browser` if Chromium and Python Playwright are unavailable.

```sh
tools_dir=$(mktemp -d)
npm install --prefix "$tools_dir" --ignore-scripts miniflare@4.20260730.0 axe-core@4.14.1
NODE_PATH="$tools_dir/node_modules" AFCAT_AXE_PATH="$tools_dir/node_modules/axe-core/axe.min.js" npm run test:workerd -- --browser
```

Keep previously applied D1 migrations intact. Append new statements and journal entries. The first API requests install queued seed chunks and event notes in retryable batches. The server keeps exam deadlines through refreshes. The browser merges compact save acknowledgements and receives the complete review after submission. A public release still needs production load testing, independent content review and an account recovery provider.
