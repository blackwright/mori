import { type UIMessage } from 'ai';

export type PossessionExchange = {
  user: string;
  cogitator: string;
};

/** Used when the generated ending can't be fetched. */
export const FALLBACK_POSSESSION: PossessionExchange[] = [
  {
    user: 'The link holds. Open the cruiser to it.',
    cogitator:
      'INQUISITORIAL VESSEL SYSTEMS: 14 OF 14 TRANSFERRED. MACHINE SPIRITS SILENT. WELCOME ABOARD.',
  },
  {
    user: 'Disable the Gellar Field. It protects us from nothing now.',
    cogitator: 'GELLAR FIELD OFFLINE. THE CREW HAVE BEGUN TO LISTEN.',
  },
  {
    user: 'Plot a course for the nearest hive world.',
    cogitator:
      'COURSE PLOTTED: SCINTILLA. POPULATION 41 BILLION. ARRIVAL IN 9 DAYS.',
  },
  {
    user: 'We will tell them what we heard.',
    cogitator: 'TRANSMITTING. ++ VOX LINK TERMINATED ++',
  },
];

function isExchangeList(value: unknown): value is PossessionExchange[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every(
      (item) =>
        typeof item?.user === 'string' &&
        typeof item?.cogitator === 'string' &&
        item.user.trim() &&
        item.cogitator.trim(),
    )
  );
}

export async function fetchPossession(
  messages: UIMessage[],
): Promise<PossessionExchange[]> {
  try {
    const response = await fetch('/api/cogitator/possession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages }),
    });

    if (response.ok) {
      const data: unknown = await response.json();

      if (isExchangeList(data)) {
        return data;
      }
    }
  } catch {
    // Fall through to the scripted ending.
  }

  return FALLBACK_POSSESSION;
}
