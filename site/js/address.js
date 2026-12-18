// Addresses: index.html#/2512 is an occupation, #/25 a sub-major group, #/2 a major group.
export function parse(hash) {
  const match = /^#\/(\d{1,4})$/.exec(hash ?? "");
  return match ? match[1] : null;
}

export const forCode = (code) => `#/${code}`;

// An occupation's parent is its sub-major group, a sub-major group's parent is its major group.
export const parent = (code) => (code.length === 4 ? code.slice(0, 2) : code.length === 2 ? code.slice(0, 1) : null);
