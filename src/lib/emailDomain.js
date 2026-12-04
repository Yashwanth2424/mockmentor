import { promises as dns } from "node:dns";

const TIMEOUT_MS = 3000;

function withTimeout(promise) {
  let timer;

  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(Object.assign(new Error("DNS timeout"), { code: "ETIMEOUT" }));
    }, TIMEOUT_MS);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Only a clear "no mail here" answer returns false. A slow or broken DNS lets the signup through.
export async function canReceiveMail(domain, resolver = dns) {
  try {
    const records = await withTimeout(resolver.resolveMx(domain));

    if (records.some((record) => record.exchange && record.exchange !== ".")) {
      return true;
    }

    // One record without a host means the domain says it accepts no mail
    if (records.length > 0) {
      return false;
    }
  } catch (err) {
    if (err.code === "ENOTFOUND") return false;
    if (err.code !== "ENODATA") return true;
  }

  // Without MX records, mail goes to the domain's own address, if it has one
  return hasAddress(domain, resolver);
}

async function hasAddress(domain, resolver) {
  for (const lookup of ["resolve4", "resolve6"]) {
    try {
      const addresses = await withTimeout(resolver[lookup](domain));

      if (addresses.length > 0) return true;
    } catch (err) {
      if (err.code !== "ENOTFOUND" && err.code !== "ENODATA") return true;
    }
  }

  return false;
}
