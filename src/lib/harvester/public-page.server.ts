import { hasUrlCredentials } from './public-url';
import { lookup } from 'node:dns';
import { request } from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { Readable } from 'node:stream';
import { readCollectionHtml, type CollectionHtmlResult } from './vogue.server';

const privateAddresses = new BlockList();
for (const [network, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 3],
] as const) privateAddresses.addSubnet(network, bits, 'ipv4');

const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');
for (const [network, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) {
  privateAddresses.addSubnet(network, bits, 'ipv6');
}

function isPublicAddress(address: string, family: number) {
  if (family === 4) return isIP(address) === 4 && !privateAddresses.check(address, 'ipv4');
  return family === 6 && isIP(address) === 6 && globalV6.check(address, 'ipv6') && !privateAddresses.check(address, 'ipv6');
}

const publicLookup: LookupFunction = (hostname, options, done) => {
  lookup(hostname, { all: true }, (error, answers) => {
    if (error) return done(error, '', 0);
    const address = answers[0];
    if (!address || answers.some(item => !isPublicAddress(item.address, item.family))) {
      return done(new Error('The hostname does not resolve exclusively to public addresses.'), '', 0);
    }
    // Pass the checked address directly to the socket. A second DNS lookup
    // between validation and connection could resolve to a different address.
    done(null, options.all ? answers : address.address, address.family);
  });
};

export function requestPublicResource(target: string, init: RequestInit) {
  return new Promise<Response>((resolve, reject) => {
    const connection = request(target, {
      method: 'GET', agent: false, lookup: publicLookup,
      signal: init.signal ?? undefined,
      headers: Object.fromEntries(new Headers(init.headers)),
    }, incoming => {
      const status = incoming.statusCode ?? 502;
      const headers = new Headers();
      for (const [key, value] of Object.entries(incoming.headers)) {
        for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) headers.append(key, item);
      }
      if (status < 200) {
        incoming.destroy();
        reject(new Error('The response did not contain a final HTTP status.'));
        return;
      }
      const hasBody = ![204, 205, 304].includes(status);
      if (!hasBody) incoming.resume();
      const body = hasBody ? Readable.toWeb(incoming) as ReadableStream<Uint8Array> : null;
      resolve(new Response(body, { status, headers }));
    });
    connection.on('error', reject);
    connection.end();
  });
}

export function publicResourceUrl(value: string): URL | null {
  if (!value || value.length > 4096) return null;
  let url: URL;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:' || url.port ||
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(url.hostname) ||
      /\.(?:localhost|local|internal|invalid|test|onion)$/i.test(url.hostname) ||
      hasUrlCredentials(url)) return null;
  url.hash = '';
  return url;
}

export async function fetchPublicCollectionHtml(value: string): Promise<CollectionHtmlResult> {
  const url = publicResourceUrl(value);
  if (!url) return { ok: false, code: 'URL_INVALID', message: 'Enter a public HTTPS page URL without credentials or a custom port.' };
  return readCollectionHtml(url.href, 'The site', (target, init) => requestPublicResource(String(target), init ?? {}));
}
