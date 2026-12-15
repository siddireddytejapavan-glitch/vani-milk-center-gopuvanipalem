import { randomInt } from 'crypto';
import { prisma, isDatabaseConfigured } from './db';

const TOKEN_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Generate an easy-to-read-aloud 7-char token such as "VM-7K2X" using CSPRNG */
export function generateDeliveryBoyToken(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += TOKEN_ALPHABET[randomInt(0, TOKEN_ALPHABET.length)];
  }
  return `VM-${code}`;
}

/** Generate a short human-readable order code such as "VMC-1024" */
export async function generateUniqueOrderCode(retryAttempt = 0): Promise<string> {
  if (!isDatabaseConfigured()) {
    return `VMC-${randomInt(1000, 9999)}`;
  }

  try {
    const count = await prisma.order.count();
    const baseNum = 1001 + count + retryAttempt;

    if (retryAttempt === 0) {
      for (let offset = 0; offset < 5; offset++) {
        const code = `VMC-${baseNum + offset}`;
        const exists = await prisma.order.findUnique({
          where: { orderCode: code },
          select: { id: true },
        });
        if (!exists) return code;
      }
    }
  } catch {
    // Fallback to randomized high-entropy code below
  }

  const randSuffix = randomInt(1000, 9999);
  const timeTail = Date.now().toString().slice(-3);
  return `VMC-${randSuffix}${timeTail}`;
}
