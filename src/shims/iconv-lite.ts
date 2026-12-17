const utf8 = new TextDecoder('utf-8');

export function encodingExists(encoding: string): boolean {
  try {
    new TextDecoder(String(encoding));
    return true;
  } catch {
    return false;
  }
}

export function getDecoder(encoding: string) {
  let decoder: TextDecoder;
  try {
    decoder = new TextDecoder(String(encoding));
  } catch {
    decoder = utf8;
  }
  return {
    write(chunk: Uint8Array): string {
      return decoder.decode(chunk, { stream: true });
    },
    end(): string {
      return decoder.decode();
    },
  };
}

export function getEncoder(_encoding: string) {
  const encoder = new TextEncoder();
  return {
    write(str: string): Uint8Array {
      return encoder.encode(str);
    },
    end(): Uint8Array {
      return new Uint8Array(0);
    },
  };
}

export default { encodingExists, getDecoder, getEncoder };
