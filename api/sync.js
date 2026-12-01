/* API đồng bộ giữa các thiết bị (Vercel Serverless Function).
   Máy chủ chỉ lưu một chuỗi đã mã hóa: khóa giải mã nằm trong "mã đồng bộ" trên thiết bị của bạn,
   máy chủ không đọc được lịch hay check-in.
   Lưu trữ: Upstash Redis (Vercel Marketplace). Biến môi trường được tự thêm khi kết nối database:
   KV_REST_API_URL + KV_REST_API_TOKEN (hoặc UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN). */

/* Tìm biến môi trường của Upstash, kể cả khi Vercel thêm tiền tố tùy chọn (ví dụ STORAGE_KV_REST_API_URL) */
const ENV = process.env;
const pick = re => { const k = Object.keys(ENV).filter(x => re.test(x) && ENV[x]).sort((a, b) => a.length - b.length)[0]; return k ? ENV[k] : ''; };
const URL_ = pick(/(^|_)KV_REST_API_URL$/) || pick(/(^|_)UPSTASH_REDIS_REST_URL$/);
const TOKEN = pick(/(^|_)KV_REST_API_TOKEN$/) || pick(/(^|_)UPSTASH_REDIS_REST_TOKEN$/);
/* Chỉ trả về TÊN các biến liên quan (không bao giờ trả giá trị) để dễ kiểm tra cấu hình */
const seenEnv = () => Object.keys(ENV).filter(k => /KV|REDIS|UPSTASH/i.test(k)).sort();
const TTL = 180 * 24 * 3600;          /* tự xóa sau 180 ngày không đồng bộ */
const MAX_BLOB = 256 * 1024;
const ID_RE = /^[0-9a-f]{64}$/;
const BLOB_RE = /^[0-9]\.[A-Za-z0-9_-]+$/;

/* Ghi có điều kiện: chỉ ghi khi phiên bản trên máy chủ đúng bằng phiên bản thiết bị đã đọc */
const CAS = "local r = tonumber(redis.call('HGET', KEYS[1], 'rev') or '0') " +
  "if r ~= tonumber(ARGV[1]) then return {0, r} end " +
  "redis.call('HSET', KEYS[1], 'rev', r + 1, 'blob', ARGV[2], 'ts', ARGV[3]) " +
  "redis.call('EXPIRE', KEYS[1], tonumber(ARGV[4])) " +
  "return {1, r + 1}";

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('redis: ' + (j.error || r.status));
  return j.result;
}

const send = (res, status, body) => { res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); };

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  let raw = ''; for await (const ch of req) { raw += ch; if (raw.length > MAX_BLOB + 1024) throw new Error('too_large'); }
  return raw ? JSON.parse(raw) : {};
}

module.exports = async function handler(req, res) {
  if (!URL_ || !TOKEN) return send(res, 503, { error: 'not_configured', env: seenEnv(), vercelEnv: ENV.VERCEL_ENV || '' });
  try {
    const q = new URL(req.url, 'http://x').searchParams;
    if (req.method === 'GET') {
      const id = q.get('id') || '';
      if (!ID_RE.test(id)) return send(res, 400, { error: 'bad_id' });
      const arr = await redis(['HGETALL', 'tkb:' + id]) || [];
      const h = {}; for (let i = 0; i + 1 < arr.length; i += 2) h[arr[i]] = arr[i + 1];
      if (!h.rev) return send(res, 404, { rev: 0 });
      return send(res, 200, { rev: Number(h.rev), blob: h.blob, ts: Number(h.ts) });
    }
    if (req.method === 'POST') {
      const b = await readBody(req);
      const id = String(b.id || ''), blob = String(b.blob || ''), rev = Number(b.rev);
      if (!ID_RE.test(id)) return send(res, 400, { error: 'bad_id' });
      if (!Number.isInteger(rev) || rev < 0) return send(res, 400, { error: 'bad_rev' });
      if (!BLOB_RE.test(blob) || blob.length > MAX_BLOB) return send(res, 400, { error: 'bad_blob' });
      const now = Date.now();
      const out = await redis(['EVAL', CAS, '1', 'tkb:' + id, String(rev), blob, String(now), String(TTL)]);
      if (Number(out[0]) === 1) return send(res, 200, { rev: Number(out[1]), ts: now });
      return send(res, 409, { error: 'conflict', rev: Number(out[1]) });
    }
    if (req.method === 'DELETE') {
      const id = q.get('id') || '';
      if (!ID_RE.test(id)) return send(res, 400, { error: 'bad_id' });
      await redis(['DEL', 'tkb:' + id]);
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return send(res, 405, { error: 'method' });
  } catch (e) {
    return send(res, e.message === 'too_large' ? 413 : 500, { error: e.message === 'too_large' ? 'too_large' : 'server' });
  }
};
