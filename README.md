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

Push a release tag matching `package.json`, such as `v0.1.0`, to publish the package with npm provenance. To retry a release, manually dispatch **Validate and publish** from the same tag. Set up [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for `rootlyhq/rootly-n8n` and `publish.yml`, or configure the repository’s `NPM_TOKEN` secret with a granular token authorized to create the package for the first publish.

Submit the published version for verification in the [n8n Creator Portal](https://creators.n8n.io/nodes).
