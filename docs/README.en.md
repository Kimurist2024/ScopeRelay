# ScopeRelay

[日本語](../README.md) · [Contributing](../CONTRIBUTING.md) · [Apache-2.0](../LICENSE)

ScopeRelay helps sales and engineering teams answer technical questions from customer meetings. Check whether a question has already been answered, capture any new constraints, and copy a customer-ready reply. The interface and note parser are in Japanese.

![ScopeRelay showing a fictional SSO request alongside the queue and two previous decisions](board.png)

## Run locally

Use Node.js 24.14 or later with npm. No API keys are required.

```sh
git clone https://github.com/Kimurist2024/ScopeRelay.git
cd ScopeRelay
npm ci
npm run dev
```

Open [the decision board](http://127.0.0.1:4173). A new database includes ten fictional requests by default.

1. Select the SAML request. Expand the Microsoft Entra ID example under **類似の判断** and choose **回答を引用して判断** to reuse the reply.
2. Select **条件付き** for a conditional decision. Enter the internal rationale and tailor the customer reply to the current request. Click **判断を確定** to save.
3. Click **回答をコピー** to copy only the customer reply. The internal rationale and evidence stay on the board. **再検討** reopens a request and preserves the earlier decision in its history.
4. For your own request, choose **新しい依頼**. Paste Japanese notes and choose **メモから補完** to fill empty fields with local rules. Up to three similar decisions appear before submission. Your own requests and demo requests have separate suggestions.

The average decision time is the mean elapsed time from creation to the most recent decision across completed requests. Hide the examples to exclude them from this metric.

## Data and sharing

ScopeRelay runs on a single computer. It listens on `127.0.0.1` and has no sign-in, access controls, notifications or device sync. Keep it off the public internet. For handoffs to another device, review the editable text in **社内で共有**, paste it into a trusted team chat, and record the response on the board. The handoff may include customer names and meeting notes.

SQLite stores data in plaintext at `data/relay.sqlite`. Stop the app before copying the directory for a backup. Edited demo requests are still removed when you delete the sample data. Use `DATA_DIR=data/work SEED_DEMO=0 npm run dev` on macOS or Linux to start with a separate empty database. `SEED_DEMO` only applies when creating a database. `PORT` overrides the default port of `4173`.

### Optional integrations

- Searching GitHub sends the repository name and search term to the public issue and pull request search API. Check the search term for sensitive information, especially if it was filled from a tag.
- Set `OLLAMA_MODEL` to the name of an installed local model to enable **AIで下書き**. Use a local-only Ollama setup with cloud features disabled. Requesting a draft sends the title, verdict, internal rationale and optional reference title to the [Ollama chat endpoint](https://docs.ollama.com/api/chat) at `127.0.0.1:11434`. Review the wording for accuracy and confidential information. ScopeRelay never sends a reply to a customer.

## Development

Use `npm test` to run the tests, `npm run build` to type-check and build, and `npm start` to serve the build. [Bug reports and ideas](https://github.com/Kimurist2024/ScopeRelay/issues/new/choose) are welcome in English or Japanese. Use fictional examples.
