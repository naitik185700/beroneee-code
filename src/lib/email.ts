/**
 * Transactional email. No provider is wired until EMAIL_PROVIDER_API_KEY is set.
 * When unconfigured it records the message to the server log in development ONLY
 * and reports { delivered: false } so callers never assume delivery.
 */
export async function sendEmail(to: string, subject: string, text: string): Promise<{ delivered: boolean }> {
  if (!process.env.EMAIL_PROVIDER_API_KEY) {
    if (process.env.NODE_ENV === 'development') console.log(`[email:not-configured] to=${to} subject=${subject}\n${text}`);
    return { delivered: false };
  }
  // Provider integration point (e.g. Resend/SES): implement fetch() to the provider here.
  return { delivered: false };
}
