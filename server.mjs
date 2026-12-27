// 地脉 TERRA 本地服务：静态文件 + AI 智能体转发。零依赖，仅监听本机。密钥保存在 data/keys.json，不会返回给网页。
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { spawn } from 'node:child_process';
const ROOT = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(ROOT, 'public'), KEYF = process.env.TERRA_KEYS || path.join(ROOT, 'data', 'keys.json'), PORT = +(process.env.PORT || 8795);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.gz': 'application/octet-stream' };
const P = {
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com', kind: 'openai', model: '' },
  openai: { name: 'OpenAI GPT', base: 'https://api.openai.com/v1', kind: 'openai', model: '' },
  gemini: { name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta', kind: 'gemini', model: '' },
  claude: { name: 'Anthropic Claude', base: 'https://api.anthropic.com/v1', kind: 'claude', model: 'claude-sonnet-5-6' },
  custom: { name: '自定义（兼容 OpenAI 格式）', base: '', kind: 'openai', model: '' } };
let store = {}; try { store = JSON.parse(fs.readFileSync(KEYF, 'utf8')); } catch { }
const save = () => { fs.mkdirSync(path.dirname(KEYF), { recursive: true }); fs.writeFileSync(KEYF, JSON.stringify(store, null, 1), { mode: 0o600 }); };
const conf = id => ({ ...P[id], ...(process.env.TERRA_TEST_BASE ? { base: `${process.env.TERRA_TEST_BASE}/${P[id].kind}` } : {}), ...(store[id] || {}) });
class E extends Error { constructor(m, s = 400) { super(m); this.s = s; } }
async function call(url, o, ms = 120000) {
  let r, t; try { r = await fetch(url, { ...o, signal: AbortSignal.timeout(ms) }); t = await r.text(); } catch (e) { throw new E(e.name === 'TimeoutError' ? 'AI 服务响应超时' : '无法连接 AI 服务，请检查网络或接口地址', 502); }
  let j; try { j = JSON.parse(t); } catch { throw new E(`AI 服务返回了无法识别的内容（${r.status}）`, 502); }
  if (!r.ok) { const m = j.error?.message || j.message || (Array.isArray(j) && j[0]?.error?.message) || '未知错误'; throw new E(`${{ 400: '请求被拒绝', 401: '密钥无效', 402: '余额不足', 403: '没有权限', 404: '模型不存在', 429: '额度或频率超限' }[r.status] || '服务出错'}（${r.status}）：${String(m).slice(0, 220)}`, 502); } return j;
}
const isLocal = b => /^http:\/\/(127\.0\.0\.1|localhost)/.test(b || '');
const need = c => { if (!c.base) throw new E('请先填写接口地址'); if (!c.key && !isLocal(c.base)) throw new E('请先填写密钥'); };
const auth = c => (c.kind === 'claude' ? { 'x-api-key': c.key || '', 'anthropic-version': '2023-06-01' } : c.kind === 'gemini' ? { 'x-goog-api-key': c.key || '' } : c.key ? { authorization: 'Bearer ' + c.key } : {});
const pj = s => { try { return typeof s === 'string' ? JSON.parse(s || '{}') : s || {}; } catch { return {}; } };
// 统一消息格式：user{text} / assistant{text,calls,raw} / tool{results:[{id,name,content}]}；raw 原样回传，保留各家的思考签名
async function agent({ provider, system, messages, tools }) {
  if (!P[provider]) throw new E('未知 AI 服务'); const c = conf(provider); need(c); if (!c.model) throw new E('请先选择模型'); if (!Array.isArray(messages) || !Array.isArray(tools)) throw new E('格式错误');
  const post = (u, b) => call(c.base.replace(/\/$/, '') + u, { method: 'POST', headers: { 'content-type': 'application/json', ...auth(c) }, body: JSON.stringify(b) });
  if (c.kind === 'claude') {
    const j = await post('/messages', { model: c.model, max_tokens: 8000, system, tools: tools.map(t => ({ name: t.name, description: t.description, input_schema: t.parameters })), messages: messages.map(m => m.role === 'user' ? { role: 'user', content: m.text } : m.role === 'tool' ? { role: 'user', content: m.results.map(r => ({ type: 'tool_result', tool_use_id: r.id, content: r.content })) } : { role: 'assistant', content: m.raw || m.text || '（无）' }) });
    const b = j.content || []; return { text: b.filter(x => x.type === 'text').map(x => x.text).join(''), calls: b.filter(x => x.type === 'tool_use').map(x => ({ id: x.id, name: x.name, args: x.input || {} })), raw: b };
  }
  if (c.kind === 'gemini') {
    const j = await post(`/models/${encodeURIComponent(c.model.replace(/^models\//, ''))}:generateContent`, { systemInstruction: { parts: [{ text: system }] }, tools: [{ functionDeclarations: tools.map(t => ({ name: t.name, description: t.description, ...(Object.keys(t.parameters.properties).length ? { parameters: t.parameters } : {}) })) }], contents: messages.map(m => m.role === 'user' ? { role: 'user', parts: [{ text: m.text }] } : m.role === 'tool' ? { role: 'user', parts: m.results.map(r => ({ functionResponse: { ...(r.gid ? { id: r.gid } : {}), name: r.name, response: { result: r.content } } })) } : m.raw || { role: 'model', parts: [{ text: m.text || '（无）' }] }) });
    const ct = j.candidates?.[0]?.content || { role: 'model', parts: [] }, ps = ct.parts || []; return { text: ps.filter(p => !p.thought).map(p => p.text || '').join(''), calls: ps.filter(p => p.functionCall).map((p, i) => ({ id: p.functionCall.id || `g${Date.now()}_${i}`, gid: p.functionCall.id, name: p.functionCall.name, args: p.functionCall.args || {} })), raw: ct };
  }
  const ms = [{ role: 'system', content: system }]; for (const m of messages) { if (m.role === 'user') ms.push({ role: 'user', content: m.text }); else if (m.role === 'tool') m.results.forEach(r => ms.push({ role: 'tool', tool_call_id: r.id, content: r.content })); else ms.push(m.raw || { role: 'assistant', content: m.text }); }
  const j = await post('/chat/completions', { model: c.model, messages: ms, tools: tools.map(t => ({ type: 'function', function: t })) }), a = j.choices?.[0]?.message || {}; return { text: a.content || '', calls: (a.tool_calls || []).map(t => ({ id: t.id, name: t.function?.name, args: pj(t.function?.arguments) })), raw: { ...a, role: 'assistant', content: a.content ?? '' } };
}
async function models(id) { if (!P[id]) throw new E('未知 AI 服务'); const c = conf(id); need(c); const j = await call(c.base.replace(/\/$/, '') + '/models' + (c.kind === 'gemini' ? '?pageSize=200' : ''), { headers: auth(c) }, 20000); return (c.kind === 'gemini' ? (j.models || []).filter(m => !m.supportedGenerationMethods || m.supportedGenerationMethods.includes('generateContent')).map(m => m.name.replace('models/', '')) : (j.data || []).map(m => m.id)).slice(0, 300); }
const pub = () => Object.fromEntries(Object.keys(P).map(id => { const c = conf(id); return [id, { name: P[id].name, model: c.model, base: id === 'custom' ? c.base : undefined, hasKey: !!c.key, ready: !!(c.model && (c.key || (id === 'custom' && isLocal(c.base)))) }]; }));
const body = q => new Promise((ok, no) => { let s = ''; q.setEncoding('utf8'); q.on('data', d => { s += d; if (s.length > 2e6) { no(new E('请求过大', 413)); q.destroy(); } }); q.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch { no(new E('格式错误')); } }); });
const srv = http.createServer(async (q, r) => {
  const send = (s, o) => { r.writeHead(s, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); r.end(JSON.stringify(o)); };
  try {
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(q.headers.host || '')) return send(403, { error: '只允许本机访问' }); const u = new URL(q.url, 'http://x');
    if (u.pathname.startsWith('/api/')) {
      if (q.headers['x-terra'] !== '1') return send(403, { error: '拒绝访问' }); // 自定义请求头可挡住其他网站的跨站请求
      if (u.pathname === '/api/config' && q.method === 'GET') return send(200, pub());
      if (u.pathname === '/api/config' && q.method === 'POST') { const b = await body(q); if (!P[b.provider]) throw new E('未知 AI 服务'); if (b.clear) delete store[b.provider]; else { const s = (store[b.provider] ||= {}); if (typeof b.model === 'string') s.model = b.model.trim().slice(0, 120); if (b.provider === 'custom' && typeof b.base === 'string') { const v = b.base.trim(); if (v && !/^https?:\/\//.test(v)) throw new E('接口地址需以 http:// 或 https:// 开头'); if (v !== s.base) { delete s.key; s.base = v; } } if (typeof b.key === 'string' && b.key.trim()) s.key = b.key.trim(); } save(); return send(200, pub()); }
      if (u.pathname === '/api/models') return send(200, { models: await models(u.searchParams.get('provider')) });
      if (u.pathname === '/api/agent' && q.method === 'POST') return send(200, await agent(await body(q))); return send(404, { error: '没有这个接口' });
    }
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html'; const f = path.join(PUB, p); if (!f.startsWith(PUB + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { r.writeHead(404); return r.end('404'); }
    const st = fs.statSync(f), tag = `"${st.size}-${st.mtimeMs | 0}"`; if (q.headers['if-none-match'] === tag) { r.writeHead(304); return r.end(); }
    r.writeHead(200, { 'content-type': (MIME[path.extname(f)] || 'application/octet-stream') + (/html|js|css|json/.test(path.extname(f)) ? '; charset=utf-8' : ''), 'cache-control': 'no-cache', etag: tag, 'content-length': st.size }); fs.createReadStream(f).pipe(r);
  } catch (e) { send(e.s || 500, { error: e instanceof E ? e.message : '本地服务出错' }); if (!(e instanceof E)) console.error(e); }
});
const open = () => { if (process.argv.includes('--open')) spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}`], { detached: true, stdio: 'ignore' }).unref(); };
srv.on('error', e => { if (e.code === 'EADDRINUSE') { console.log('地脉似乎已在运行，直接打开浏览器。'); open(); } else throw e; });
srv.listen(PORT, '127.0.0.1', () => { console.log(`地脉 TERRA 已启动：http://localhost:${PORT}\n关闭此窗口即可退出。`); open(); });
