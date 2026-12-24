# Local HTTP API

The app listens on `http://127.0.0.1:4173` by default. Use it only from a trusted local machine. There is no authentication.

Send JSON objects with `Content-Type: application/json` for writes. The limit is 96 KiB per body. Successful responses use `application/json`. API responses carry `Cache-Control: no-store`. Both GET endpoints also support HEAD.

| Method and path | Success | Purpose |
| --- | --- | --- |
| `GET /api/tickets` | `200` | Read `tickets` and the `ai` availability flag. |
| `GET /api/tickets/{id}` | `200` | Read one request and its current version. |
| `POST /api/tickets` | `201` | Create a request. The `Location` header points to the new resource. |
| `PATCH /api/tickets/{id}` | `200` | Submit one change with the version you last read. |
| `DELETE /api/samples` | `200` | Remove all sample records, including edited samples. No body required. |
| `POST /api/github` | `200` | Search public issues and pull requests by `repository` and `keyword`. |
| `POST /api/draft` | `200` | Generate a customer reply if local drafting is configured. |

## Try a review

Use a disposable database for this walkthrough. On macOS or Linux, run `DATA_DIR=data/tutorial SEED_DEMO=0 npm run dev`. In another terminal, create a request.

```sh
curl -i http://127.0.0.1:4173/api/tickets \
  -H 'Content-Type: application/json' \
  -d '{
    "company": "Maple Goods",
    "title": "Can store managers export a CSV?",
    "notes": "They need one monthly report per store.",
    "requester": "Alex Morgan",
    "assignee": "Sam Rivera",
    "due": "2027-04-30",
    "amount": null,
    "tags": ["CSV"],
    "repository": ""
  }'
```

Use the returned location and version in the next command. This example assumes the first request in a new database.

```sh
curl -i -X PATCH http://127.0.0.1:4173/api/tickets/1 \
  -H 'Content-Type: application/json' \
  -d '{"version":1,"type":"review"}'
```

The response includes the updated request and version. Other changes include `edit`, `ask`, `answer`, `decide` and `reopen`. See [the shared types](../shared/model.ts) for required fields and [the workflow](../server/workflow.ts) for allowed transitions.

## Handle failures

Errors use `application/problem+json`. The `error` field mirrors `detail` for older clients. Repeating the previous PATCH with the original version returns `409 Conflict`.

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Another edit was saved. Refresh the request and try again.",
  "error": "Another edit was saved. Refresh the request and try again."
}
```

- On `409`, fetch the current request and compare the changes before resubmitting. A timeout may also occur after a successful write. Refresh before retrying.
- Check the URL on `404`. For `405`, inspect the `Allow` response header.
- Correct the JSON or fields on `400`, shorten large bodies on `413` and set the correct content type on `415`.
- Wait before retrying a rate-limited GitHub search (`429`). Optional services can also return `502`, `503` or `504`. Check the service and local configuration.
