# Rootly for n8n

Read incident and alert data from Rootly in an n8n workflow.

## Installation

On a self-hosted n8n instance, open **Settings → Community Nodes** and install `@rootly/n8n-nodes-rootly`. After verification, the node can also be installed from the n8n nodes panel wherever verified community nodes are enabled.

## Operations

| Resource | Operations |
| --- | --- |
| Incident | Get, Get Many |
| Alert | Get, Get Many |

**Get** accepts a Rootly record ID. **Get Many** returns up to the specified limit, or follows the API cursor until all records are returned when **Return All** is enabled. Each n8n item contains the Rootly JSON:API resource, including its `id`, `type`, and available `attributes` and `relationships`.

## Credentials

Create an API key in Rootly under **Organization Settings → API Keys** with read access to the resources your workflows use. In n8n, create a **Rootly API** credential and paste the key there. n8n verifies the credential with Rootly's current-user endpoint.

See [Rootly's API documentation](https://docs.rootly.com/api-reference/overview) for authentication, permissions, and pagination.

## Development

Use Node.js 24 and npm.

```sh
npm ci
npm run lint
npm run format:check
npm test
npm run dev
```

In the local editor, add the Rootly node after a Manual Trigger, select a resource, and run **Get Many** with a small limit.

## Publishing

Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for `rootlyhq/rootly-n8n` and `publish.yml`, and enable **Allow npm publish**. Push a release tag matching `package.json`, such as `v0.1.0`, to publish with npm provenance. To retry a release, manually dispatch **Validate and publish** from the same tag.

If the package name is new, a signed-in `@rootly` npm maintainer can reserve it with [staged publishing](https://docs.npmjs.com/staged-publishing/). Run `npm ci`, `npm run build`, and `npx --yes npm@12 stage publish --access public --provenance=false` locally to create the registry placeholder. Reject the staged candidate with `npm stage reject <stage-id>` so GitHub Actions can publish that version with provenance. Configure the trusted publisher just before tagging, since a new configuration expires if it goes unused for two days.

Submit the published version for verification in the [n8n Creator Portal](https://creators.n8n.io/nodes).
