import { corsHeaders, getClientKey, getQuotaSnapshot, jsonResponse } from "../_shared";

interface EventContext {
  request: Request;
}

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: corsHeaders() });
}

export async function onRequestGet(context: EventContext): Promise<Response> {
  const clientKey = getClientKey(context.request);
  return jsonResponse(getQuotaSnapshot(clientKey), 200);
}
