import { createHash, timingSafeEqual } from 'node:crypto';
const hash = value => createHash('sha256').update(value).digest();
const equal = (a,b) => timingSafeEqual(hash(a),hash(b));

export default function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if(req.method !== 'POST') {
    res.setHeader('Allow','POST');
    return res.status(405).json({authenticated:false});
  }
  const expected = process.env.PORTFOLIO_EDITOR_PASSWORD;
  const user = process.env.PORTFOLIO_EDITOR_USER || 'ana';
  if(typeof expected !== 'string' || expected.length < 16) {
    return res.status(503).json({authenticated:false});
  }
  const {username,password} = req.body || {};
  if(typeof username !== 'string' || typeof password !== 'string' ||
     username.length > 128 || password.length > 1024) {
    return res.status(400).json({authenticated:false});
  }
  const validUser = equal(username.trim().toLowerCase(),user.trim().toLowerCase());
  const validPassword = equal(password,expected);
  return res.status(validUser && validPassword ? 200 : 401).json({authenticated:validUser && validPassword});
}
