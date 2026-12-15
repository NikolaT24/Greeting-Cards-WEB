const fields = ['име', 'имейл', 'пожелание'];

// Screen ordinary mailbox addresses before a batch begins. PHP performs
// the final validation for each submission.
export function validEmail(value) {
  const [local, domain, extra] = value.split('@');
  if (value.length > 254 || !domain || extra !== undefined || local.length > 64) return false;
  const labels = domain.split('.');
  return (
    local.split('.').every((part) => /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+$/i.test(part)) &&
    labels.length > 1 &&
    // Match PHP's FILTER_VALIDATE_EMAIL before sending any row in a batch.
    /^[a-z]/i.test(labels.at(-1)) &&
    labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
  );
}

export function parseRecipients(text, parser) {
  const result = parser.parse(text, { delimiter: ',', skipEmptyLines: 'greedy' });
  const [header, ...rows] = result.data;
  if (
    result.errors.length ||
    header?.length !== fields.length ||
    fields.some((name, i) => header[i].trim() !== name) ||
    !rows.length
  ) {
    throw new Error('Проверете заглавния ред и добавете поне един получател.');
  }

  return rows.map((row, i) => {
    const [name, email, message] = row.map((value) => value.trim());
    if (
      row.length !== fields.length ||
      !name ||
      /[\r\n\0]/.test(name) ||
      !validEmail(email) ||
      !message ||
      Array.from(message).length > 200
    ) {
      throw new Error('Невалидни данни на ред ' + (i + 2) + '.');
    }
    return [name, email, message];
  });
}
