import type {
	ICredentialTestRequest,
	ICredentialType,
	IAuthenticateGeneric,
	INodeProperties,
} from 'n8n-workflow';

export class RootlyApi implements ICredentialType {
	name = 'rootlyApi';

	displayName = 'Rootly API';

	documentationUrl = 'https://docs.rootly.com/api-reference/overview';

	icon = 'file:../nodes/Rootly/rootly.svg' as const;

	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			required: true,
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.apiKey}}',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: 'https://api.rootly.com',
			url: '/v1/users/me',
			method: 'GET',
			headers: { Accept: 'application/vnd.api+json' },
		},
	};
}
