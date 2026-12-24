# Contributing to ScopeRelay

Issues and pull requests are welcome in English or Japanese. 日本語でもお気軽にどうぞ。

Use fictional examples. Keep customer names, deal notes, private URLs, credentials and local databases out of public reports, screenshots and commits.

## Try a change

Fork and clone the repository. From the project root, use Node.js 24.14 or later and run

```sh
npm ci
npm run dev
```

Open the local URL printed by the server. Try the workflow from both sides. Can a salesperson ask a clear question and an engineer give a reply the salesperson can share?

## Send a pull request

Keep the change focused on one problem. For a bug fix, add a regression test when practical. Before submitting, run

```sh
npm run format
npm test
npm run build
```

Review the diff for unrelated edits. Briefly explain what changed and how you checked it.
