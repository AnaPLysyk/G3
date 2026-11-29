import { createHash, timingSafeEqual } from 'node:crypto';
const hash = value => createHash('sha256').update(value).digest();
const equal = (a,b) => timingSafeEqual(hash(a),hash(b));

export default function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method !== 'POST') {
    res.setHeader('Allow','POST');
    return res.status(405).json({authenticated:false});
  }
  const localDevelopment = process.env.NODE_ENV !== 'production' &&
    process.env.RENDER !== 'true' && process.env.VERCEL !== '1';
  const expected = process.env.ADMIN_PASSWORD ||
    (localDevelopment ? 'dev123' : undefined);
  if(typeof expected !== 'string' || (!localDevelopment && expected.length < 16)) {
    return res.status(503).json({authenticated:false});
  }
  const {password} = req.body || {};
  if(typeof password !== 'string' || password.length > 1024) {
    return res.status(400).json({authenticated:false});
  }
  const validPassword = equal(password,expected);
  return res.status(validPassword ? 200 : 401).json({authenticated:validPassword});
}
