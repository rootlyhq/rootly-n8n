import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeApiError, NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

const ROOTLY_API = 'https://api.rootly.com/v1';
const PAGE_SIZE = 100;

interface RootlyRecord extends IDataObject {
	id: string;
	type: string;
}

interface RootlyCollection {
	data: RootlyRecord[];
	meta?: { next_cursor?: string | null };
}

async function listRecords(
	context: IExecuteFunctions,
	request: IHttpRequestOptions,
	limit: number,
	itemIndex: number,
): Promise<RootlyRecord[]> {
	const records: RootlyRecord[] = [];
	const seenCursors = new Set<string>();
	let cursor: string | undefined;

	do {
		const page: RootlyCollection = await context.helpers.httpRequestWithAuthentication.call(
			context,
			'rootlyApi',
			{
				...request,
				qs: {
					'page[size]': Math.min(PAGE_SIZE, limit - records.length),
					...(cursor ? { 'page[after]': cursor } : {}),
				},
			},
		);

		records.push(...page.data.slice(0, limit - records.length));
		cursor = page.meta?.next_cursor || undefined;
		if (cursor && records.length < limit) {
			if (seenCursors.has(cursor)) {
				throw new NodeOperationError(context.getNode(), 'Rootly returned a repeated page cursor', {
					itemIndex,
				});
			}
			seenCursors.add(cursor);
		}
	} while (cursor && records.length < limit);

	return records;
}

export class Rootly implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Rootly',
		name: 'rootly',
		icon: { light: 'file:rootly.svg', dark: 'file:rootly.svg' },
		group: ['transform'],
		version: 1,
		usableAsTool: true,
		subtitle:
			'={{ ($parameter.operation === "getAll" ? "Get Many" : "Get") + " · " + $parameter.resource }}',
		description: 'Read incidents and alerts from Rootly',
		defaults: { name: 'Rootly' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'rootlyApi', required: true }],
		codex: {
			categories: ['Development'],
			resources: {
				primaryDocumentation: [{ url: 'https://docs.rootly.com/api-reference/overview' }],
			},
		},
		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				noDataExpression: true,
				options: [
					{ name: 'Alert', value: 'alert' },
					{ name: 'Incident', value: 'incident' },
				],
				default: 'incident',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['alert'] } },
				options: [
					{ name: 'Get', value: 'get', action: 'Get an alert' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many alerts' },
				],
				default: 'getAll',
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				displayOptions: { show: { resource: ['incident'] } },
				options: [
					{ name: 'Get', value: 'get', action: 'Get an incident' },
					{ name: 'Get Many', value: 'getAll', action: 'Get many incidents' },
				],
				default: 'getAll',
			},
			{
				displayName: 'Record ID',
				name: 'recordId',
				type: 'string',
				default: '',
				required: true,
				displayOptions: { show: { operation: ['get'] } },
				description: 'The ID of the incident or alert in Rootly',
			},
			{
				displayName: 'Return All',
				name: 'returnAll',
				type: 'boolean',
				default: false,
				displayOptions: { show: { operation: ['getAll'] } },
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: 'limit',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 50,
				displayOptions: { show: { operation: ['getAll'], returnAll: [false] } },
				description: 'Max number of results to return',
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const result: INodeExecutionData[] = [];
		const items = this.getInputData();

		for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
			try {
				const resource = this.getNodeParameter('resource', itemIndex) as string;
				const operation = this.getNodeParameter('operation', itemIndex) as string;
				if (resource !== 'alert' && resource !== 'incident') {
					throw new NodeOperationError(this.getNode(), 'Unsupported Rootly resource', {
						itemIndex,
					});
				}

				const request: IHttpRequestOptions = {
					method: 'GET',
					url: `${ROOTLY_API}/${resource}s`,
					headers: { Accept: 'application/vnd.api+json' },
					json: true,
					disableFollowRedirect: true,
				};

				if (operation === 'get') {
					const id = (this.getNodeParameter('recordId', itemIndex) as string).trim();
					if (!id || id === '.' || id === '..') {
						throw new NodeOperationError(this.getNode(), 'Enter a valid Rootly record ID', {
							itemIndex,
						});
					}

					const response: { data: RootlyRecord } =
						await this.helpers.httpRequestWithAuthentication.call(this, 'rootlyApi', {
							...request,
							url: `${request.url}/${encodeURIComponent(id)}`,
						});

					result.push({ json: response.data, pairedItem: { item: itemIndex } });
				} else if (operation === 'getAll') {
					const returnAll = this.getNodeParameter('returnAll', itemIndex) as boolean;
					const limit = returnAll
						? Infinity
						: (this.getNodeParameter('limit', itemIndex) as number);
					if (!returnAll && (!Number.isInteger(limit) || limit < 1)) {
						throw new NodeOperationError(this.getNode(), 'The limit must be a positive integer', {
							itemIndex,
						});
					}

					const records = await listRecords(this, request, limit, itemIndex);
					for (const record of records) {
						result.push({ json: record, pairedItem: { item: itemIndex } });
					}
				} else {
					throw new NodeOperationError(this.getNode(), 'Unsupported Rootly operation', {
						itemIndex,
					});
				}
			} catch (error) {
				const nodeError =
					error instanceof NodeOperationError
						? error
						: new NodeApiError(this.getNode(), error, { itemIndex });
				if (!this.continueOnFail()) {
					throw nodeError;
				}
				result.push({ json: { error: nodeError.message }, pairedItem: { item: itemIndex } });
			}
		}

		return [result];
	}
}
