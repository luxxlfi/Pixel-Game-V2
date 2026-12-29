const PARTS = ['code', 'error', 'error_code', 'error_description', 'sb'];

/** Takes what Google and Supabase answered out of the address of a page. It is only good once, so it must not be there any more when the page is loaded again. */
export function takeLoginAnswer(page: Window): { code: string | null; failed: boolean } {
  const address = new URL(page.location.href);
  const answer = { code: address.searchParams.get('code'), failed: address.searchParams.has('error') || address.hash.includes('error=') };
  if (!answer.code && !answer.failed) return answer;
  for (const part of PARTS) address.searchParams.delete(part);
  address.hash = '';
  page.history.replaceState(page.history.state, '', address);
  return answer;
}
