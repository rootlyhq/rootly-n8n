const assert = require('node:assert/strict');
const test = require('node:test');

const { Rootly } = require('../dist/nodes/Rootly/Rootly.node');
const { RootlyApi } = require('../dist/credentials/RootlyApi.credentials');

const node = {
	id: 'rootly-test',
	name: 'Rootly',
	type: '@rootly/n8n-nodes-rootly.rootly',
	typeVersion: 1,
	position: [0, 0],
	parameters: {},
};

function run(parameters, responses, continueOnFail = false) {
	const requests = [];
	const context = {
		getInputData: () => parameters.map(() => ({ json: {} })),
		getNodeParameter: (name, index) => parameters[index][name],
		getNode: () => node,
		continueOnFail: () => continueOnFail,
		helpers: {
			async httpRequestWithAuthentication(credential, request) {
				assert.equal(this, context);
				assert.equal(credential, 'rootlyApi');
				assert.equal(request.method, 'GET');
				assert.equal(request.disableFollowRedirect, true);
				requests.push(request);
				assert.ok(responses.length, 'Unexpected Rootly request');
				const response = responses.shift();
				if (response instanceof Error) throw response;
				return response;
			},
		},
	};

	return { requests, result: new Rootly().execute.call(context) };
}

test('uses a protected API key field and tests credentials with a read request', () => {
	const credential = new RootlyApi();
	assert.equal(credential.properties[0].typeOptions.password, true);
	assert.equal(
		credential.authenticate.properties.headers.Authorization,
		'=Bearer {{$credentials.apiKey}}',
	);
	assert.deepEqual(credential.test.request, {
		baseURL: 'https://api.rootly.com',
		url: '/v1/users/me',
		method: 'GET',
		headers: { Accept: 'application/vnd.api+json' },
	});
});

test('gets incidents and alerts and pairs each response with its input item', async () => {
	const incident = { id: 'incident-1', type: 'incidents', attributes: { title: 'Fixture' } };
	const alert = { id: 'alert/2', type: 'alerts' };
	const { result, requests } = run(
		[
			{ resource: 'incident', operation: 'get', recordId: ' incident-1 ' },
			{ resource: 'alert', operation: 'get', recordId: 'alert/2' },
		],
		[{ data: incident }, { data: alert }],
	);

	assert.deepEqual(await result, [
		[
			{ json: incident, pairedItem: { item: 0 } },
			{ json: alert, pairedItem: { item: 1 } },
		],
	]);
	assert.deepEqual(
		requests.map(({ url }) => url),
		[
			'https://api.rootly.com/v1/incidents/incident-1',
			'https://api.rootly.com/v1/alerts/alert%2F2',
		],
	);
});

test('follows opaque cursors and stops at the requested result limit', async () => {
	const alerts = ['1', '2', '3'].map((id) => ({ id, type: 'alerts' }));
	const { result, requests } = run(
		[{ resource: 'alert', operation: 'getAll', returnAll: false, limit: 2 }],
		[
			{ data: [alerts[0]], meta: { next_cursor: 'opaque+cursor/=' } },
			{ data: alerts.slice(1), meta: { next_cursor: 'unused' } },
		],
	);

	assert.deepEqual(
		(await result)[0].map(({ json }) => json),
		alerts.slice(0, 2),
	);
	assert.deepEqual(
		requests.map(({ qs }) => qs),
		[{ 'page[size]': 2 }, { 'page[size]': 1, 'page[after]': 'opaque+cursor/=' }],
	);
});

test('returns all incidents through the last cursor and handles an empty collection', async () => {
	const incident = { id: '1', type: 'incidents' };
	const { result, requests } = run(
		[
			{ resource: 'incident', operation: 'getAll', returnAll: true },
			{ resource: 'alert', operation: 'getAll', returnAll: true },
		],
		[
			{ data: [], meta: { next_cursor: 'next' } },
			{ data: [incident], meta: { next_cursor: null } },
			{ data: [] },
		],
	);

	assert.deepEqual(await result, [[{ json: incident, pairedItem: { item: 0 } }]]);
	assert.deepEqual(
		requests.map(({ qs }) => qs),
		[{ 'page[size]': 100 }, { 'page[size]': 100, 'page[after]': 'next' }, { 'page[size]': 100 }],
	);
});

test('reports repeated cursors and continues with the next input when configured', async () => {
	const incident = { id: '1', type: 'incidents' };
	const { result, requests } = run(
		[
			{ resource: 'alert', operation: 'getAll', returnAll: true },
			{ resource: 'incident', operation: 'get', recordId: '1' },
		],
		[
			{ data: [], meta: { next_cursor: 'repeated' } },
			{ data: [], meta: { next_cursor: 'repeated' } },
			{ data: incident },
		],
		true,
	);

	assert.deepEqual(await result, [
		[
			{ json: { error: 'Rootly returned a repeated page cursor' }, pairedItem: { item: 0 } },
			{ json: incident, pairedItem: { item: 1 } },
		],
	]);
	assert.equal(requests.length, 3);
});

test('rejects invalid inputs before sending any requests', async () => {
	for (const [parameters, message] of [
		[{ resource: 'incident', operation: 'get', recordId: ' .. ' }, /valid Rootly record ID/],
		[{ resource: 'alert', operation: 'getAll', returnAll: false, limit: 0 }, /positive integer/],
	]) {
		const { result, requests } = run([parameters], []);
		await assert.rejects(result, message);
		assert.equal(requests.length, 0);
	}
});
