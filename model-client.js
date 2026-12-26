export const DEFAULT_MODEL_TIMEOUT_MS = 120000;

export async function requestModel(base, model, messages, availableTools, options = {}) {
  const timeoutMs = Number.isInteger(options.timeoutMs) && options.timeoutMs > 0
    ? options.timeoutMs
    : DEFAULT_MODEL_TIMEOUT_MS;
  const fetchImpl = options.fetchImpl || fetch;
  const signal = AbortSignal.timeout(timeoutMs);
  let response;
  let payload;
  try {
    response = await fetchImpl(base + '/chat/completions', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model,messages,tools:availableTools,tool_choice:'auto',temperature:0.2}),
      signal
    });
    payload = await response.json().catch(error => {
      if (signal.aborted) throw signal.reason;
      return {};
    });
  } catch (error) {
    if (signal.aborted || (error && (error.name === 'TimeoutError' || error.name === 'AbortError'))) {
      throw new Error('The local model request timed out after ' + Math.max(1,Math.round(timeoutMs / 1000)) + ' seconds. Check that Ollama is running and responsive.');
    }
    throw new Error('Could not reach the local model. Check that Ollama is running at the configured address. ' + (error && error.message ? error.message : ''));
  }
  if (!response.ok) throw new Error((payload.error && payload.error.message) || ('Model provider returned HTTP ' + response.status));
  const message = payload.choices && payload.choices[0] && payload.choices[0].message;
  if (!message) throw new Error('The model provider returned no assistant message.');
  return message;
}
