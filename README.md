# ApplyRelay

A local-first Chrome / Edge extension for filling application forms with your saved details, resume and photo, and preparing a personalized job or internship search prompt for Claude Code. The extension appears as **FillMyData** in the browser. Autofill and prompt generation run in the browser. Running the search requires access to Claude Code.

**Find opportunities. Review your answers. Keep every next step in view.**

Job seekers often repeat the same details across applications while tracking postings, follow-ups, and résumé changes in separate places. ApplyRelay brings those steps into a browser extension, with a review before details are filled and a local tracker for the search.

[Quick start](#quick-start) · [Features](#features) · [Architecture](#architecture) · [Demo](#hackathon-demo) · [Screenshots](#screenshots) · [Development](#develop-and-verify)

## Features

| Feature | How to use it | What happens |
| --- | --- | --- |
| Profile and documents | Open the popup and select **Edit** | Save personal, education, career, custom answers, and up to six document types in browser storage. |
| Review & Fill | Open a form and select **Review & Fill** | Preview matches and attachment names, choose entries, and fill selected empty fields. |
| Site corrections | Choose a saved answer under **Needs review** and select **Remember** | Future reviews on that origin can reuse the mapping. |
| Automatic filling | Enable a site or all-websites mode and grant access | Fill matching empty fields as forms appear, including dynamically added controls. |
| Claude Code job hunt | Open **Job hunt with Claude Code**, set preferences, and copy the prompt | Claude Code can search accessible sources and return a shortlist for review. |
| Shortlist import | Paste Claude's JSON under **Import shortlist** | Preview postings, review potential duplicates, and save selected roles. |
| Application tracker | Open **Application tracker** | Track Saved, Applied, and Interview stages, notes, dates, and next actions. |
| Job fit | Select **Fit & résumé** and compare a posting | See saved skill phrases found in the description and quoted requirements to check. |
| Résumé review | Copy the tailoring prompt, paste Claude's edits, and approve lines | Copy a résumé containing the selected edits. |
| Reminders | Enable **Browser reminders** in the tracker | Receive browser notifications for dated tasks, subject to browser and system settings. |

## Architecture

```mermaid
flowchart LR
    User["User"] --> Popup["Extension popup"]
    User --> Profile["Profile and documents"]
    User --> Tracker["Application tracker"]
    User --> Hunt["Opportunity hunt"]
    Profile <--> Storage[("Chrome local storage")]
    Tracker <--> Storage
    Hunt <--> Storage
    Popup -->|user starts review| Content["Form matcher and fill scripts"]
    Content <--> Form["Current website form"]
    Storage -->|profile data for review| Popup
    Storage -->|enabled sites only| Worker["Extension service worker"]
    Worker -->|permitted automatic fill| Content
    Tracker -->|dated tasks| Worker
    Worker -->|if reminders enabled| Notice["Browser notification"]
    Hunt -->|copy or download prompt| User
    User -->|paste prompt| Claude["Claude Code session"]
    Claude -->|JSON shortlist for user review| User
    User -->|paste selected results| Tracker
```

The job-search prompt runs when the user pastes it into their Claude Code session. The tracker imports JSON that the user supplies. Fit comparison uses saved skill phrases and the text of a job description.

## Quick start

Use Chrome or Edge 120 or newer. Clone this repository, or use **Code → Download ZIP** on GitHub and extract the source.

```sh
git clone https://github.com/rudrameher4545/ApplyRelay.git
cd ApplyRelay
```

1. Open `chrome://extensions` or `edge://extensions` and turn on **Developer mode**.
2. Choose **Load unpacked** and select the `extension/` folder containing `manifest.json`. If you built the extension ZIP, extract it and select the folder containing that manifest.
3. Pin **FillMyData** in your browser’s extensions menu. Open it, choose **Edit**, enter a few profile fields and click **Save profile**.
4. Open a regular website form and reopen the popup. Choose **Review & Fill**, confirm the selected answers and files, and click **Fill selected**.

Installing the unpacked extension takes no build step. Use a signed-in Claude Code session only when you want to run the generated job search.

## Update an installed copy

Keep the folder Chrome originally loaded so it can reuse your saved profile. If Chrome loaded this project's `extension/` folder, click **Reload** on the FillMyData card. If Chrome loaded an extracted ZIP, replace the files in that folder with the new ZIP contents and click **Reload**.

## Screenshots

Captured in Chromium using sample profiles, postings, and Claude Code response fixtures.

![Application tracker with saved, applied, and interview stages plus dated follow-ups](docs/screenshots/04-tracker-and-reminders.png)

<details>
<summary>Review &amp; Fill and shortlist import</summary>

![Review & Fill popup with a résumé attachment unchecked](docs/screenshots/01-review-and-fill.png)

![Shortlist import preview with duplicate postings flagged](docs/screenshots/02-shortlist-and-duplicates.png)

</details>

<details>
<summary>Job fit, résumé review, and Claude Code hunt</summary>

![Job-fit evidence and side-by-side résumé edits with one edit approved](docs/screenshots/03-job-fit-and-resume-review.png)

![Claude Code job-search plan with prompt copy, download, and shortlist import](docs/screenshots/05-claude-code-hunt.png)

</details>

## Use

Visit an application form, open FillMyData and choose **Review & Fill**. The popup lists fields under **Ready to fill**, **Already answered** and **Needs review**. Each ready entry shows the proposed answer or attachment filename. Uncheck any entry you want to skip, choose **Fill selected**, then review and submit the form yourself.

```mermaid
flowchart TD
    Profile["Saved profile, documents and site mappings"] --> Matcher["Match native fields in the active tab"]
    Form["Application form"] --> Matcher
    Matcher --> Review{"Review & Fill preview"}
    Review --> Ready["Ready to fill"]
    Review --> Answered["Already answered: keep existing values"]
    Review --> Needs["Needs review"]
    Needs --> Correction["Choose a saved answer and remember it for this site"]
    Correction --> Matcher
    Ready --> Approval["Choose entries and click Fill selected"]
    Approval --> Check["Recheck the page and selected fields"]
    Check --> Result["Fill eligible fields and attach selected files"]
    Result --> Submit["Review and submit in the website"]
```

For an unfamiliar field under **Needs review**, choose a saved answer and click **Remember**. The mapping applies to future reviews of that field on the same origin. Create an answer under **Custom fields** first if you need a value such as Student ID. Use **Forget mapping** on a matched entry to remove the correction. Automatic filling uses the standard matcher and your profile's custom aliases.

To fill forms automatically, enable **Autofill on this site** in the popup and grant access to that site. It also handles newly inserted fields and dependent native dropdowns, such as state options loaded after country selection. Disable the switch or remove the site under **Preferences** to stop it. Automatic filling shares matching saved answers with the enabled website when a form appears.

**Autofill on all websites** is available in the popup and **Preferences**. Turn it on and grant the requested website access to fill matching empty fields and file uploads across HTTP/HTTPS websites, including open tabs. Turn it off to return to your individual site choices. This mode shares matching saved details and files with forms on every website you visit. Browser-protected pages and the form limitations below still apply. Turning it off stops global filling but retains browser permissions; revoke access through browser extension settings if desired.

Profile sections:

- Personal details: names, contact information, date of birth, nationality, pronouns and bio.
- Address: street, city, district, state, postal code and country.
- Education: college, university, degree, major, year, semester, grades, grading scale and school history.
- Career: links, skills, experience, projects, certifications, awards, job preferences and cover letter text.
- Documents: resume, photo, cover letter, transcript, certificate and signature. Up to 10 MB each.
- Custom fields: additional labels, aliases and answers, such as student or enrollment numbers.
- Preferences: enabled sites, JSON backup/restore and deletion.

Save profile changes with **Save profile**. Document uploads and removals are saved immediately. Completion measures ten common basic fields; every field is optional.

## Application tracker

Choose **Save this application** in the popup to open the tracker with the current posting link, or open **Application tracker** from the popup, profile or hunt page. Add the role, company, status and optional notes. Edit applications as they move through **Saved**, **Applied** and **Interview**.

The **Next actions** queue puts dated tasks first and flags overdue ones. Changing a stage suggests the next action, and moving to **Applied** proposes a follow-up date one week out when no date is set. Edit the action and due date or mark the task **Done**. **Copy draft** prepares a follow-up or interview reply. **Copy Claude Code prompt** prepares a stage-specific prompt using the role, company and stage. Start a Claude Code session in your terminal and paste the prompt there.

### Import and check a shortlist

The hunt prompt asks Claude Code to finish with a JSON block containing verified postings. Copy that block into **Application tracker → Import shortlist**, choose **Preview shortlist**, then select the postings you want to save.

```json
{
  "jobs": [
    {
      "role": "Frontend intern",
      "company": "Example Company",
      "url": "https://example.com/jobs/123",
      "location": "Pune",
      "description": "Required skills:\nReact\nKubernetes"
    }
  ]
}
```

Matching posting links are flagged, including common tracking variations. When the role and company match across different links, the tracker flags a possible duplicate and lets you keep a distinct opening.

### Compare fit and review résumé edits

Open **Fit & résumé** on a tracked application. Paste the posting description if it is missing, then choose **Compare with my skills**. The comparison checks exact skill phrases from your saved profile and quotes posting text under skills found, required skills to check, and eligibility to verify.

Under **Résumé tailoring review**, paste your résumé text and choose **Copy résumé tailoring prompt**. Paste the prompt into Claude Code, then bring its JSON edits back to **Preview résumé edits**. Select the proposed lines you want and use **Copy approved résumé**. Unselected lines remain as written. The source text and edit preview stay in the open tracker page until you choose to share or copy them.

### Enable follow-up reminders

Turn on **Browser reminders** under **Next actions**. Dated tasks are scheduled for **9 AM browser-local time**. If the browser is closed or sleeping at that time, it can deliver overdue reminders when it resumes. Click a reminder to open the application. Browser and operating-system notification settings control whether alerts appear.

The tracker and remembered site mappings stay in browser storage. The profile JSON backup covers profile data, documents and hunt preferences. **Delete all saved data** clears the tracker and mappings too.

## Job & internship hunts

Open **Job hunt with Claude Code** in the popup or **Opportunity hunt** in the profile sidebar. Choose an internship or job hunt first, then provide:

- Interests, current skills and target roles. Skills and preferred role are prefilled from the saved profile when available.
- Country, using the searchable country selector (249 countries/territories plus **Any country**).
- Company type and remote, on-site, hybrid or any work arrangement.
- Search sources: company career pages, LinkedIn Jobs and/or Indeed.

**Generate Claude Code prompt** saves these preferences locally and generates a five-step plan plus a prompt for Claude Code. The prompt covers discovery, live-listing verification, evidence-based fit ranking, skills to learn, and application preparation. Saved career context is optional and can be previewed before sharing. Contact fields, custom answers and documents are excluded from the generated context; any personal information you type into the hunt fields or career summaries appears in the prompt, so review it before sharing.

Choose **Copy Claude Code prompt** or **Download prompt (.md)**. Open a terminal, run `claude`, and paste the prompt into that session. Claude Code uses the public research tools available in your session. If web tools or sources are unavailable, the prompt asks for targeted search queries or public listing links and text you can provide. The extension prepares the prompt and you run it. See the [Claude Code quickstart](https://code.claude.com/docs/en/quickstart).

```mermaid
flowchart TD
    Preferences["Roles, skills, location, work arrangement and search sources"] --> Prompt["Generate a Claude Code prompt locally"]
    Career["Optional saved career context"] --> Prompt
    Prompt --> Transfer["Copy prompt or download Markdown"]
    Transfer --> Claude["Run claude and paste the prompt into the session"]
    Claude --> Access{"Web tools available?"}
    Access -->|Yes| Research["Search public sources, verify openings and rank matches"]
    Access -->|No| Fallback["Return targeted queries or ask for listing links or text"]
    Research --> Review["Review sources, skill gaps and application talking points"]
    Fallback --> Review
    Review --> Save["Import and approve verified postings or save one manually"]
    Save --> Saved["Saved"]
    Saved --> Applied["Applied"]
    Applied --> Interview["Interview"]
    Applied --> FollowUp["Follow-up task or draft"]
    Interview --> Prep["Interview prep prompt"]
```

Hunt preferences are included in JSON backups. Older backups remain importable. Backups without hunt preferences reset them when restored. **Delete all saved data** also clears hunt preferences.

## Data and permissions

Details, files and hunt preferences are kept in this browser’s extension storage, without cloud sync, analytics or external API calls. Review the text before sending it in Claude Code. Storage is not encrypted by the extension. Backups contain readable personal information and file contents. Uninstalling removes the browser’s stored extension data; export a backup if you need to keep it.

The extension requests `storage` and `unlimitedStorage` for profiles and files. `activeTab` and `scripting` let the popup scan and fill the current tab when you use **Review & Fill**. Persistent access is optional and requested when you turn on automatic filling. The service worker checks site settings and permissions before handing saved data to an automatic-fill script. `alarms` and `notifications` support reminders, which are off until enabled in the tracker. The extension keeps Claude Code prompts local until you copy or download them and send them yourself.

## Supported forms and limits

Works with native text, email, telephone, number, date, textarea, select and file fields, including controls inside open shadow roots. Matching uses labels, ARIA labels, placeholders, names, IDs and standard autocomplete hints. Input/change events are dispatched for framework-controlled forms.

- Existing answers are preserved. Passwords, hidden text inputs, radio buttons and checkboxes are skipped; consent is never checked and forms are never submitted.
- Only the main page is filled. Embedded iframe forms, closed shadow roots, custom dropdowns, CAPTCHA and browser-protected pages require manual interaction.
- Labels must match a known field or custom alias. Native dropdowns need an exact saved label/value or one unambiguous extended label. Save the wording used by the form where possible.
- Uploads work with compatible native file inputs. A site may reject a file or use a custom upload workflow; verify that the site accepted each attachment.
- Repeated education/experience blocks need review: this version stores one value per standard field and a free-text experience summary.
- Enabling a site is origin-specific (scheme, host and port); another subdomain is enabled separately. Browser match permissions may cover ports on the host, but the data gate checks the exact enabled origin.

## Develop and verify

Runtime code is plain JavaScript, HTML and CSS with Manifest V3. Current [TypeSafe guidance](https://docs.typesafe.ai/concepts/how-to-build-with-system-one) was reviewed: deterministic validation, matching and prompt assembly stay local. No TypeSafe integration or credentials are needed.

| Location | Contents |
| --- | --- |
| `extension/` | Loadable source. The manifest, service worker and page entry points live here. |
| `extension/autofill/` | Field matching, form filling and the automatic-fill observer. |
| `extension/pages/` | Popup, profile, application tracker, prompt generation and styles. |
| `extension/shared/` | Profile schema and autofill controls shared by screens. |
| `extension/icons/` | Extension icons. |
| `docs/screenshots/` | Screenshots captured with sample data. |
| `scripts/` and `tests/` | Packaging, unit tests and the Chromium test fixture. |
| `dist/` and `test-results/` | Generated ZIP and browser screenshots. |

Development checks require Node.js 20 or newer. Packaging requires Python 3. Chrome can load the extension directly without either tool.

## Hackathon demo

The demo uses fictional profile details and a local form, so it can run without a live job board.

1. Start the local form server using the command below. Save a sample name, email, skills such as `React, Python`, and a custom **Student ID** in the profile.
2. Open the sample form, select **Review & Fill**, and map **Enrollment No.** to the Student ID. Uncheck an entry, fill the selected fields, and show the preserved existing answer.
3. Save the page as a sample application. Set its status to **Applied** and show the suggested follow-up in **Next actions**.
4. Open **Import shortlist** and paste the example JSON from [Import and check a shortlist](#import-and-check-a-shortlist). Preview and save the sample role. Open **Fit & résumé** to compare the example description with your saved skills.
5. Open **Opportunity hunt**, choose preferences, and generate the Claude Code prompt. Show the copy, download, and import actions. A live search needs a signed-in Claude Code session and available web tools.

### Try the local demo

In the repository folder, start the fixture server:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory tests
```

1. In **Edit**, save example values such as first name `Asha`, email `asha@example.test`, and a custom field labeled `Student ID` with the answer `STU42`.
2. Open [the local sample form](http://127.0.0.1:8000/form.html). Choose **Review & Fill**. Under **Needs review**, map “Enrollment No.” to **Student ID** and click **Remember**.
3. Expand **Ready to fill**, uncheck an answer or attachment, and click **Fill selected**. The enrollment field should show `STU42`. The unchecked entry and the existing email should stay unchanged.
4. Click **Save this application**, enter a sample role and company, and save it. Move it to **Applied** to see the proposed follow-up in **Next actions**. Use **Copy Claude Code prompt** to preview how you would prepare the next step.

### Run the checks and build a ZIP

```sh
npm ci
npm test
npx playwright install chromium
npm run test:browser
npm run package
```

`npm test` checks form matching, dropdown selection, hunt validation and privacy, shortlist parsing, duplicate detection, fit evidence, approved résumé edits, and reminder logic.

The Chromium suite verifies selective filling, document uploads, site corrections, profile persistence, responsive pages, local shortlist import, duplicate warnings, fit and résumé review, reminder scheduling, Claude Code prompt copy, and Markdown download. It uses a disposable browser profile and a local form fixture. Live Claude Code searches, operating-system notification delivery, native permission dialogs, and third-party production forms require separate checks. Test screenshots are written to `test-results/`.

`npm run package` creates `dist/FillMyData.zip`. Extract it before choosing **Load unpacked**. The ZIP contains the extension files only.

### Troubleshooting

| What you see | What to check |
| --- | --- |
| Chrome cannot find the manifest | Load `extension/` from the cloned source, or the folder containing `manifest.json` from the extracted build ZIP. |
| The popup cannot scan the page | Open a regular HTTP/HTTPS page. If you just reloaded the extension, reload the form tab and reopen the popup. |
| An answer is under **Needs review** | Check that the profile answer was saved. For unfamiliar labels, pick a saved answer and remember it for the site. |
| A planned fill was skipped | Rescan if the page navigated, the field changed, or another script already filled the field after preview. |
| `claude` is unavailable in the terminal | Install Claude Code and sign in using the [official quickstart](https://code.claude.com/docs/en/quickstart). |
