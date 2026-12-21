// k6 smoke test of the live API. Capped for the shared Workers free plan (100k requests/day across all apps):
// 10 VUs, at most 30 s and at most 1,000 iterations (2 requests each = 2,000 requests).
//   docker run --rm -i grafana/k6 run - < tests/load/k6-smoke.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE || 'https://govreason.nikshith.cv';
const QUESTIONS = ['Karnataka widows pension', 'Am I eligible for PM-KISAN? I have 2 acres', 'housing help for EWS family in Delhi', 'scholarship for SC student in Telangana'];

export const options = {
  scenarios: { smoke: { executor: 'shared-iterations', vus: 10, iterations: 1000, maxDuration: '30s' } },
  thresholds: { http_req_failed: ['rate<0.01'], 'http_req_duration{name:chat}': ['p(95)<1500'] },
};

export default function () {
  const h = http.get(`${BASE}/api/health`, { tags: { name: 'health' } });
  check(h, { 'health 200': r => r.status === 200 });
  const q = QUESTIONS[Math.floor(Math.random() * QUESTIONS.length)];
  const r = http.post(`${BASE}/api/chat`, JSON.stringify({ query: q }), { headers: { 'Content-Type': 'application/json', Origin: BASE }, tags: { name: 'chat' } });
  check(r, { 'chat 200': x => x.status === 200, 'chat has results': x => (x.json('results') || []).length > 0 });
  sleep(0.2);
}
