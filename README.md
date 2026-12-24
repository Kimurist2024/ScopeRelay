# ScopeRelay

Turn a question from a sales call into a technical decision and a reply the customer can use.

ScopeRelay searches past decisions while you type. When a question needs a fresh review, record the engineer, deadline, conditions and evidence in one place. Sales can copy the customer reply without including the internal rationale.

![The ScopeRelay inbox with a SAML request, its owners and two related decisions](docs/board.png)

## Run locally

Use Node.js 24.14 or later with npm. The core workflow needs no API keys.

```sh
git clone https://github.com/Kimurist2024/ScopeRelay.git
cd ScopeRelay
npm ci
npm run dev
```

Open [ScopeRelay on your computer](http://127.0.0.1:4173). For a production build, run `npm run build` and then `npm start`.

## Try a decision

1. Open **Northstar Labs** in the inbox. The customer wants to roll out Microsoft Entra ID to 500 people. Does their plan cover it?
2. Expand **Enable SSO with Microsoft Entra ID** under **Related decisions**. Select **Use reply** to bring the earlier wording into this review.
3. Choose **Conditional**. Record the plan requirement in **Internal rationale and conditions**. Adapt the reply for Northstar and save the decision.
4. Use **Copy reply** to copy just the customer-facing text. Nothing is sent automatically.

When the requirements change, choose **Reopen**. Activity keeps the previous decision. **Insights** shows average elapsed time from creation to the latest decision across completed requests.

## Start from meeting notes

Press `N`, paste notes like these and select **Fill from notes**. Local rules suggest values for empty fields. Check the values before creating the request.

```text
Customer: Maple Goods
Request: Export monthly sales reports as CSV
Store managers need to filter reports by location before downloading.
Deal value: JPY 6,000,000
Due: Tomorrow
Requested by: Alex Morgan
Engineer: Sam Rivera
```

The interface is in English. The parser also understands Japanese notes. Deal values are in whole yen. Foreign currencies require manual review.

- Search the current view with `/`. Use `J` and `K` to move between requests, and `?` for help.
- Use **Share** to prepare a team message. Review the customer name, notes and follow-up answers before pasting it into a trusted chat.
- Choose **Ask a question** when details are missing. Record the response with **Add information**.
- Use **Decisions** to search past answers. Sample requests and your own requests have separate suggestions.

## Data and setup

ScopeRelay runs on one computer at `127.0.0.1`. It has no sign-in, device sync or automatic notifications. Keep the server private. Links work only with the same local database. To work across devices, share the text and record the response locally.

The SQLite database at `data/relay.sqlite` is unencrypted. Stop the app before copying the data directory for a backup. Ten fictional examples are included on first launch. Open **Sample data** to hide or delete them. Deleting samples also removes edits to those examples.

| Environment variable | Purpose |
| --- | --- |
| `PORT` | Change the local port from `4173`. |
| `DATA_DIR` | Choose a different directory for the database. |
| `SEED_DEMO=0` | Start a new database without examples. Existing databases stay unchanged. |
| `OLLAMA_MODEL` | Enable optional drafts with an installed local model. |

To start with a separate empty database on macOS or Linux, stop the server and run `DATA_DIR=data/work SEED_DEMO=0 npm run dev`.

### Optional integrations

**GitHub** searches public issues and pull requests on demand. Only the repository name and search term are included in the query. Review the keyword before searching, especially when it comes from a tag. Select **Use as evidence** to attach a result to a decision.

**Draft with Ollama** sends the question, selected decision, internal rationale and optional reference title to the [local chat endpoint](https://docs.ollama.com/api/chat) at `127.0.0.1:11434`. Use a local model with cloud features disabled. Review drafts for accuracy and confidential information.

## Contribute

Start with the [contributor guide](CONTRIBUTING.md) for a code map, focused test commands and a walkthrough. The [HTTP API guide](docs/api.md) covers responses and errors. [Report a bug or propose a change](https://github.com/Kimurist2024/ScopeRelay/issues/new/choose) using fictional data.

ScopeRelay is licensed under [Apache-2.0](LICENSE). The bundled Inter font uses the [SIL Open Font License](public/inter-license.txt).
