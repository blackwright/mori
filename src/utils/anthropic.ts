import { createAnthropic } from '@ai-sdk/anthropic';
import { oidcFederationProvider } from '@anthropic-ai/sdk/lib/credentials/oidc-federation';
import { TokenCache } from '@anthropic-ai/sdk/lib/credentials/token-cache';
import { getVercelOidcToken } from '@vercel/oidc';

/**
 * When ANTHROPIC_FEDERATION_RULE_ID and ANTHROPIC_ORGANIZATION_ID are set,
 * authenticates with Workload Identity Federation: the Vercel OIDC token (from
 * the request on Vercel, or VERCEL_OIDC_TOKEN locally via `vercel env pull`)
 * is exchanged for a short-lived Claude API token, which is cached and renewed
 * before it expires. Otherwise, falls back to ANTHROPIC_API_KEY.
 */
function createProvider() {
  const federationRuleId = process.env.ANTHROPIC_FEDERATION_RULE_ID;
  const organizationId = process.env.ANTHROPIC_ORGANIZATION_ID;

  if (!federationRuleId || !organizationId) {
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new Error(
        'No Claude API credentials: set ANTHROPIC_FEDERATION_RULE_ID and ' +
          'ANTHROPIC_ORGANIZATION_ID for Workload Identity Federation, or ' +
          'ANTHROPIC_API_KEY.',
      );
    }

    return createAnthropic();
  }

  const tokenCache = new TokenCache(
    oidcFederationProvider({
      identityTokenProvider: () => getVercelOidcToken(),
      federationRuleId,
      organizationId,
      workspaceId: process.env.ANTHROPIC_WORKSPACE_ID,
      baseURL: 'https://api.anthropic.com',
      fetch: globalThis.fetch,
    }),
  );

  return createAnthropic({
    authToken: () => tokenCache.getToken(),
    headers: { 'anthropic-beta': 'oauth-2025-04-20' },
  });
}

let provider: ReturnType<typeof createAnthropic> | undefined;

/** Created on first use so that missing credentials fail the request, not the build. */
export function getAnthropic() {
  provider ??= createProvider();
  return provider;
}
