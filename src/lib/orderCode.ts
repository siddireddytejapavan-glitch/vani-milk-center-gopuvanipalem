import { prisma, isDatabaseConfigured } from './db';

const TOKEN_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Generate an easy-to-read-aloud 7-char token such as "VM-7K2X" */
export function generateDeliveryBoyToken(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    const idx = Math.floor(Math.random() * TOKEN_ALPHABET.length);
    code += TOKEN_ALPHABET[idx];
  }
  return `VM-${code}`;
}

/** Generate a short human-readable order code such as "VMC-1024" */
export async function generateUniqueOrderCode(): Promise<string> {
  if (!isDatabaseConfigured()) {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `VMC-${rand}`;
  }

  try {
    const count = await prisma.order.count();
    let candidateNum = 1001 + count;

    for (let attempt = 0; attempt < 15; attempt++) {
      const code = `VMC-${candidateNum + attempt}`;
      const exists = await prisma.order.findUnique({
        where: { orderCode: code },
        select: { id: true },
      });
      if (!exists) return code;
    }
  } catch {
    // Fallback below
  }

  const rand = Math.floor(1000 + Math.random() * 9000);
  return `VMC-${rand}-${Date.now().toString().slice(-2)}`;
}
